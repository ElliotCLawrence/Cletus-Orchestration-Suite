'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const p=require('../.agents/skills/cletus-orchestration-heavy/scripts/preferences.cjs');
const plan=require('../.agents/skills/cletus-orchestration-heavy/scripts/plan.cjs');
const workspace=require('../.agents/skills/cletus-orchestration-heavy/scripts/workspace.cjs');
const profile=changes=>({...structuredClone(p.defaults),...changes});
function temp(t){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'v2-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  return home;
}
test('wizard cancels safely, saves selected clients and supports a rerun',t=>{
  const home=temp(t);
  const run=input=>spawnSync(process.execPath,[path.join(__dirname,'../configure.cjs')],
    {input,encoding:'utf8',env:{...process.env,HOME:home,USERPROFILE:home}});
  const answers='agy\nnoreply\nno\nask\npair\neconomy\nall\nindependent\ntabs\n2\n35\n20\n10\nautomatic\nask\nmilestones\n';
  assert.equal(run(answers+'no\n').status,0);
  assert(!fs.existsSync(p.file(home)));
  const r=run(answers+'yes\n');
  assert.equal(r.status,0,r.stderr);
  const saved=p.read(home);
  assert.deepEqual(saved.platforms,['agy']);
  assert.equal(saved.maxWorkers,2);
  assert.equal(run('claude,agy\n').status,2);
  assert.deepEqual(p.read(home),saved);
  assert.throws(()=>p.validate({...saved,codeReview:'platform'}));
  assert.throws(()=>p.validate({...saved,maxWorkers:0}));
  assert.throws(()=>p.validate({...saved,unknown:true}));
});
test('activation, adaptive sizes and budget exclude lead',()=>{
  const cap=r=>p.capacity(profile(),r);
  assert.equal(cap({}).decision,'ask');
  assert.equal(cap({}).slots,0);
  assert.equal(cap({explicit:true,size:'quick'}).slots,0);
  assert.equal(cap({approved:true,size:'small'}).slots,1);
  assert.equal(cap({explicit:true,size:'feature',active:3}).slots,1);
  assert.equal(cap({approved:true,size:'project',active:4}).slots,0);
  assert.equal(p.capacity(profile({activation:'explicit'}),{approved:true}).slots,0);
  assert.equal(p.capacity(profile({activation:'automatic',maxWorkers:2})).slots,2);
  assert.throws(()=>cap({active:-1}));
});
test('all seven platform sets preserve seats even in serial waves',()=>{
  for(let i=1;i<8;i++){
    const platforms=p.hosts.filter((_,j)=>i&(1<<j));
    const prefs=profile({platforms,codeReview:platforms.length===1?'independent':'platform',designReview:'all'});
    const route=request=>plan(request,undefined,Date.now(),prefs);
    const design=route({role:'design-review',run:{approved:true,mode:'pair'}});
    assert.deepEqual(design.assignments.map(a=>a.host),platforms);
    assert.deepEqual(design.assignments.map(a=>a.wave),platforms.map((_,j)=>j+1));
    const reviewer=route({role:'reviewer',authors:[platforms[0]]}).assignments[0];
    assert.ok(reviewer.freshSession && platforms.includes(reviewer.host));
    if(platforms.length>1) assert.notEqual(reviewer.host,platforms[0]);
    const offline=route({role:'design-review',signals:{observedAt:new Date().toISOString(),hosts:{[platforms[0]]:{available:false}}}});
    assert.equal(offline.blocked[0].host,platforms[0]);
  }
});
test('model independence requires verified base models',()=>{
  const prefs=profile({platforms:['agy'],codeReview:'model',designReview:'independent'});
  const route=authorModels=>plan({role:'reviewer',authors:['agy'],authorModels},undefined,Date.now(),prefs);
  assert.throws(()=>route([]));
  assert.equal(route(['gemini-helium']).assignments[0].model,'gemini-4-neon');
  assert.equal(route(['gemini-helium','gemini-4-neon']).blocked.length,1);
});
test('a recommended design review uses the confirmed number of different platforms',t=>{
  const prefs=profile();
  const route=(request,q=prefs)=>plan({role:'design-review',...request},undefined,Date.now(),q);
  const hosts=r=>r.assignments.map(a=>a.host);
  assert.throws(()=>route({}),/--reviewers from 1 to 3/);
  for(const reviewers of [0,4,1.5,'2']) assert.throws(()=>route({reviewers}));
  assert.equal(hosts(route({reviewers:1,authors:['codex']})).includes('codex'),false);
  assert.deepEqual(hosts(route({reviewers:2,authors:['claude']})).sort(),['agy','codex']);
  assert.deepEqual(hosts(route({reviewers:3,authors:['claude']})).sort(),['agy','claude','codex']);
  const signals={observedAt:new Date().toISOString(),hosts:{codex:{available:false}}};
  assert.deepEqual(hosts(route({reviewers:2,authors:['claude'],signals})).sort(),['agy','claude'],'a fresh session on the designer platform fills in');
  assert.equal(route({reviewers:3,authors:['claude'],signals}).blocked.length,1);
  assert.throws(()=>route({reviewers:2}),/--authors/);
  // The panel chosen while Antigravity was away stays the same once it is back.
  assert.deepEqual(hosts(route({reviewers:2,authors:['claude'],panel:['codex','claude']})).sort(),['claude','codex']);
  assert.equal(route({reviewers:2,panel:['codex','agy'],signals}).blocked[0].host,'codex');
  for(const panel of [['codex'],['codex','codex'],['codex','other'],'codex,agy']) assert.throws(()=>route({reviewers:2,authors:['claude'],panel}),/--panel/);
  assert.throws(()=>route({panel:['codex','claude','agy']},profile({designReview:'all'})),/--panel/);
  const solo=profile({platforms:['codex'],codeReview:'independent'});
  assert.deepEqual(hosts(route({reviewers:1,authors:['codex']},solo)),['codex']);
  assert.throws(()=>route({reviewers:2},profile({designReview:'all'})),/Only a recommended/);
  const state=workspace.init(temp(t),prefs), report=()=>workspace.report(state,prefs).pending;
  const clear=host=>({seat:host,host,session:host,verdict:'clear',revision:'v1',evidence:'checks'});
  state.design={...state.design,revision:'v1',authors:[{host:'claude',session:'author'}]};
  assert.deepEqual(report(),['design needs a confirmed number of reviewers, a panel and a reason']);
  Object.assign(state.design,{reviewers:2,panel:['codex','agy'],panelReason:'new system',reviews:[clear('codex')]});
  assert.deepEqual(report(),['design needs agy review']);
  state.design.reviews.push(clear('agy'));
  assert.deepEqual(report(),[]);
  state.design.reviewers=3; // the risk went up, or an unavailable reviewer was left out
  assert.deepEqual(report(),['design needs 3 reviewers, but its panel has 2']);
  state.design.reviewers=2;
  const waive=seat=>({seat,revision:'v1',verdict:'waived',reason:'offline',userApproval:'confirmed for v1'});
  state.design.reviews=[clear('codex'),waive('agy')];
  assert.deepEqual(report(),[]);
  state.design.reviews=[waive('codex'),waive('agy')];
  assert.match(report()[0],/at least one completed review/);
  Object.assign(state.design,{reviewers:1,panel:['codex'],reviews:[waive('codex')]});
  assert.match(report()[0],/at least one completed review/);
  state.design.panel=['codex','codex'];
  assert.throws(report,/Invalid design panel/);
});
test('resume checks authors, exact revisions, profile drift, waivers and usage',t=>{
  const root=temp(t), prefs=profile({designReview:'all'});
  const state=workspace.init(root,prefs);
  assert.throws(()=>workspace.init(root,prefs));
  assert.equal(fs.readFileSync(path.join(root,'.orchestration/.gitignore'),'utf8').trim(),'*');
  const report=()=>workspace.report(state,prefs);
  const authors=[{host:'codex',session:'author'}];
  const clear=host=>({seat:host,host,session:host,verdict:'clear',revision:'v1',evidence:'checks'});
  state.design={revision:'v1',authors,reviews:p.hosts.map(clear)};
  state.workers=[{host:'agy',tokens:9,status:'closed'},{host:'agy'}];
  assert.deepEqual(report().usage.agy,{reportedTokens:9,unknown:1});
  assert.equal(report().active,1);
  assert.deepEqual(report().pending,[]);
  state.design.reviews[0].session='author';
  assert.equal(report().pending.length,1);
  state.design.reviews[0]={seat:'codex',revision:'v1',verdict:'waived',reason:'offline',userApproval:'confirmed for v1'};
  assert.deepEqual(report().pending,[]);
  state.design.revision='v2';
  assert.equal(report().pending.length,3);
  state.design.revision='v1';
  assert.ok(workspace.report(state,profile({platforms:['codex','agy'],designReview:'all'})).pending.length);
  const r={...clear('codex'),seat:'independent'};
  state.patches.push({revision:'v1',authors,reviews:[r]});
  assert.equal(report().pending.length,1);
  r.host='claude';
  assert.deepEqual(report().pending,[]);
  r.verdict='waived';
  assert.equal(report().pending.length,1);
});

test('team mode permits configured cap of seven while preserving defaults, approval separation and runCap',t=>{
  const raised=profile({maxWorkers:7});
  assert.equal(p.capacity(profile(),{approved:true,size:'feature'}).limit,4);
  assert.deepEqual(
    {mode:p.capacity(raised,{approved:true,size:'feature'}).mode,
     limit:p.capacity(raised,{approved:true,size:'feature'}).limit,
     slots:p.capacity(raised,{approved:true,mode:'team',active:6}).slots},
    {mode:'team',limit:7,slots:1}
  );
  assert.equal(p.capacity(raised,{approved:true,mode:'team',active:7}).slots,0);
  assert.equal(p.capacity(raised,{approved:true,size:'quick'}).limit,0);
  assert.equal(p.capacity(raised,{approved:true,size:'small'}).limit,1);
  assert.equal(p.capacity(raised,{size:'feature'}).slots,0);
  assert.equal(p.capacity(raised,{maxWorkers:3}).limit,3);
  assert.equal(p.capacity(raised,{maxWorkers:3}).slots,0);
  assert.equal(p.capacity(raised,{approved:true,maxWorkers:3,active:1}).slots,2);
  // Team delegation approval alone (approved, explicit, or automatic) never raises cap above profile.
  assert.throws(()=>p.capacity(profile(),{maxWorkers:7}),/Explicit cap approval/);
  assert.throws(()=>p.capacity(profile(),{approved:true,maxWorkers:7}),/Explicit cap approval/);
  assert.throws(()=>p.capacity(profile(),{explicit:true,maxWorkers:50}),/Explicit cap approval/);
  assert.throws(()=>p.capacity(profile({activation:'automatic'}),{maxWorkers:7}),/Explicit cap approval/);
  assert.throws(()=>p.capacity(profile({activation:'explicit'}),{approved:true,maxWorkers:7}),/Explicit cap approval/);
  // Cap approval alone does not bypass team delegation approval.
  assert.equal(p.capacity(profile(),{capApproved:true,maxWorkers:7}).decision,'ask');
  assert.equal(p.capacity(profile(),{capApproved:true,maxWorkers:7}).slots,0);
  assert.equal(p.capacity(profile({activation:'explicit'}),{approved:true,capApproved:true,maxWorkers:7}).slots,0);
  assert.equal(p.capacity(profile({activation:'explicit'}),{explicit:true,capApproved:true,mode:'team',maxWorkers:7,active:5}).slots,2);
  assert.equal(p.capacity(profile(),{approved:true,capApproved:true,mode:'team',maxWorkers:7,active:6}).slots,1);
  for(const bad of [0,-1,1.5,'7']) assert.throws(()=>p.capacity(profile(),{approved:true,capApproved:true,maxWorkers:bad}),/positive worker limit/);
  // Cap excludes the single head manager and counts all task managers, leaf workers and pending reservations.
  const root=temp(t), state=workspace.init(root,raised);
  const authors=[{host:'codex',session:'author'}];
  const clear=host=>({seat:host,host,session:host,verdict:'clear',revision:'v1',evidence:'checks'});
  state.design={revision:'v1',authors,reviewers:3,panel:p.hosts,panelReason:'new system',reviews:p.hosts.map(clear)};
  state.workers=[
    {host:'codex',role:'task-manager',status:'working'},
    {host:'claude',role:'task-manager',status:'working'},
    {host:'agy',role:'builder',status:'working'},
    {host:'agy',role:'builder',status:'working'},
    {host:'codex',role:'builder',status:'working'},
    {host:'claude',role:'reviewer',status:'pending'},
    {host:'agy',role:'tester',status:'working'},
    {host:'agy',role:'builder',status:'closed'}
  ];
  assert.equal(workspace.report(state,raised).active,7);
  assert.equal(workspace.report(state,raised).limit,7);
  assert.deepEqual(workspace.report(state,raised).pending,[]);
  state.workers.push({host:'codex',role:'tester',status:'working'});
  assert.ok(workspace.report(state,raised).pending.includes('Worker limit exceeded'));
  // Run-specific cap stored outside policy works for raises (with approval) and narrower caps.
  const root2=temp(t), base=profile(), runState=workspace.init(root2,base);
  runState.design={revision:'v1',authors,reviewers:3,panel:p.hosts,panelReason:'new system',reviews:p.hosts.map(clear)};
  runState.workers=Array.from({length:5},()=>({host:'agy',role:'builder',status:'working'}));
  runState.runCap={maxWorkers:7};
  const unapproved=workspace.report(runState,base);
  assert.equal(unapproved.limit,4);
  assert.ok(unapproved.pending.includes('Run worker cap raise needs explicit approval'));
  assert.ok(unapproved.pending.includes('Worker limit exceeded'));
  runState.runCap={maxWorkers:7,approval:'User raised run cap to 7 in D2'};
  const approvedRaise=workspace.report(runState,base);
  assert.equal(approvedRaise.limit,7);
  assert.deepEqual(approvedRaise.pending,[]);
  runState.runCap={maxWorkers:3};
  const narrowed=workspace.report(runState,base);
  assert.equal(narrowed.limit,3);
  assert.ok(narrowed.pending.includes('Worker limit exceeded'));
  runState.runCap={maxWorkers:0};
  assert.throws(()=>workspace.report(runState,base),/Invalid runCap/);
});
