'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const dir='../.agents/skills/cletus-orchestration-heavy/scripts/';
const p=require(dir+'preferences.cjs'),plan=require(dir+'plan.cjs');
const {init}=require(dir+'workspace.cjs');
const {apply,status,fields}=require(dir+'handoff.cjs');
const now=Date.now();
function route(remaining,age=0,profile=p.defaults,extra={}){
  return plan({role:'builder',signals:{observedAt:new Date(now-age*60000).toISOString(),
    hosts:{agy:{remaining,...extra}}}},undefined,now,profile);
}
test('subscription thresholds use the lowest applicable fresh window',()=>{
  for(const [v,action] of [[78,'normal'],[30,'prefer-other'],[20,'checkpoint'],[10,'checkpoint'],[9.9,'transfer'],[0,'recover']]){
    const result=route([91,v]);
    assert.equal(result.usage.agy.action,action);
    assert.equal(result.assignments[0].host==='agy',v>30);
  }
  for(const age of [16,-1]) assert.equal(route([0],age).usage.agy.action,'unknown');
  assert.equal(route([90],0,p.defaults,{quota:'exhausted'}).usage.agy.action,'recover');
  for(const v of [[],[-1],[101],['10'],null]) assert.throws(()=>route(v));
  assert.throws(()=>route([20],0,p.defaults,{context:3}));
  const custom=structuredClone(p.defaults);
  custom.handoff.transfer=5;
  assert.equal(route([9],0,custom).usage.agy.action,'checkpoint');
  custom.handoff.transfer=20;
  assert.throws(()=>route([9],0,custom));
});
const a={host:'codex',session:'lead-1'},b={host:'claude',session:'lead-2'},c={host:'agy',session:'lead-3'};
const summary=Object.fromEntries(fields.map(k=>[k,'Verified '+k]));
const proof={userApproval:'user message 9',quiescence:'terminal ended, jobs drained',verified:'diff checked'};
function setup(t,key='orchestrator',profile=p.defaults){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'handoff-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  init(root,profile);
  const doIt=(action,generation,actor,more={})=>apply(root,{action,generation,key,actor,...more},profile);
  doIt('checkpoint',0,a,{summary});
  return {root,doIt,read:()=>status(root,profile).records[0],folder:path.join(root,'.orchestration')};
}
test('lead freezes, requires consent, accepts exactly once and retains run ledger',t=>{
  const {doIt,folder,read}=setup(t);
  const ledger=path.join(folder,'run.json'),before=fs.readFileSync(ledger,'utf8');
  assert.throws(()=>doIt('offer',1,a,{target:b,quiescence:'drained'}),/approval/);
  doIt('offer',1,a,{target:b,...proof});
  assert.throws(()=>doIt('checkpoint',2,a,{summary}),/active owner/);
  assert.throws(()=>doIt('accept',2,c,proof),/nominated/);
  assert.throws(()=>doIt('accept',2,b,{}),/stopped/);
  doIt('accept',2,b,proof);
  assert.throws(()=>doIt('accept',2,b,proof),/Stale/);
  assert.throws(()=>doIt('checkpoint',3,a,{summary}),/active owner/);
  assert.deepEqual(read().owner,b);
  assert.match(fs.readFileSync(path.join(folder,'CURRENT.md'),'utf8'),/lead-2[\s\S]*Verified plan/);
  assert.equal(fs.readFileSync(ledger,'utf8'),before);
});
test('worker offers can be canceled and do not grant the target ownership',t=>{
  const {doIt,read}=setup(t,'builder-b1');
  doIt('offer',1,a,{target:b,quiescence:'writes stopped'});
  doIt('cancel',2,a);
  assert.throws(()=>doIt('accept',2,b,proof),/Stale/);
  assert.deepEqual(read().owner,a);
  assert.throws(()=>doIt('recover',3,b,{...proof,userApproval:''}),/approval/);
  doIt('recover',3,b,proof);
  assert.deepEqual(read().owner,b);
});
test('interrupted transfers leave one authority and require reconciliation',t=>{
  const {folder,doIt,read}=setup(t);
  const lock=path.join(folder,'handoffs','.ownership-lock');
  fs.mkdirSync(lock);
  assert.throws(()=>doIt('recover',1,b,proof),/Ownership locked/);
  assert.equal(status(path.dirname(folder),p.defaults).locked,true);
  fs.rmdirSync(lock);
  doIt('offer',1,a,{target:b,...proof});
  assert.throws(()=>doIt('recover',2,c,proof),/previous target/);
  const brief=path.join(folder,'CURRENT.md');
  fs.unlinkSync(brief);
  fs.mkdirSync(brief);
  assert.throws(()=>doIt('recover',2,c,{...proof,targetStopped:'verified'}),/JSON committed/);
  assert.deepEqual(read().owner,c);
  assert.throws(()=>doIt('recover',2,b,proof),/Stale/);
});
test('old profiles and workspaces keep defaults, wizard updates thresholds',t=>{
  const old=structuredClone(p.defaults);
  delete old.handoff;
  const {root,folder}=setup(t,'orchestrator',old);
  assert.equal(status(root,p.defaults).ledger.pending.length,1);
  p.save(old,root);
  const out=spawnSync(process.execPath,[path.join(__dirname,'../configure.cjs'),'--handoffs'],
    {input:'40\n25\n12\nask\nmanual\nmanual\nyes\n',env:{...process.env,HOME:root,USERPROFILE:root},encoding:'utf8'});
  assert.equal(out.status,0,out.stderr);
  assert.equal(p.read(root).handoff.transfer,12);
  assert.throws(()=>status(root,p.read(root)),/Reconcile/);
  assert.ok(fs.existsSync(path.join(folder,'CURRENT.md')));
});

test('two simultaneous recovery requests cannot both commit',async t=>{
  const {root,read}=setup(t);
  const compete=actor=>new Promise(resolve=>{
    const file=path.join(root,actor.host+'.json');
    fs.writeFileSync(file,JSON.stringify({key:'orchestrator',action:'recover',generation:1,actor,...proof}));
    require('node:child_process').execFile(process.execPath,[require.resolve(dir+'handoff.cjs'),'apply',root,file],
      {env:{...process.env,HOME:root,USERPROFILE:root}},(err)=>resolve(!err));
  });
  const outcomes=await Promise.all([compete(b),compete(c)]);
  assert.equal(outcomes.filter(Boolean).length,1);
  assert.equal(read().generation,2);
});

test('legacy workspace and unrelated files do not prevent status',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'legacy-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  init(root,p.defaults);
  const dir=path.join(root,'.orchestration','handoffs');
  fs.rmdirSync(dir);
  assert.deepEqual(status(root,p.defaults).records,[]);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir,'notes.json'),'{}');
  assert.deepEqual(status(root,p.defaults).ignored,['notes.json']);
});

test('bounded task-manager handoff stays slice-scoped, preserves CURRENT.md, and reconciles runCap without profile drift',t=>{
  const {root,folder}=setup(t,'orchestrator');
  const currentBefore=fs.readFileSync(path.join(folder,'CURRENT.md'),'utf8');
  assert.throws(()=>apply(root,{key:'task-manager',action:'checkpoint',generation:0,actor:b,summary},p.defaults),/role-ticket/);
  assert.throws(()=>apply(root,{key:'manager-s1',action:'checkpoint',generation:0,actor:b,summary},p.defaults),/role-ticket/);
  apply(root,{key:'task-manager-s1',action:'checkpoint',generation:0,actor:b,summary},p.defaults);
  assert.equal(fs.readFileSync(path.join(folder,'CURRENT.md'),'utf8'),currentBefore);
  assert.ok(fs.existsSync(path.join(folder,'handoffs','task-manager-s1.md')));
  apply(root,{key:'task-manager-s1',action:'offer',generation:1,actor:b,target:c,quiescence:'slice paused'},p.defaults);
  apply(root,{key:'task-manager-s1',action:'accept',generation:2,actor:c,quiescence:'verified',verified:'slice diff checked'},p.defaults);
  const all=status(root,p.defaults).records;
  assert.deepEqual(all.find(r=>r.key==='orchestrator').owner,a);
  assert.deepEqual(all.find(r=>r.key==='task-manager-s1').owner,c);
  // Storing runCap outside policy keeps handoff.status clean against the personal profile.
  const ledgerPath=path.join(folder,'run.json');
  const run=JSON.parse(fs.readFileSync(ledgerPath,'utf8'));
  const clear=host=>({seat:host,host,session:host,verdict:'clear',revision:'v1',evidence:'checks'});
  run.design={revision:'v1',authors:[{host:'codex',session:'author'}],reviewers:3,panel:p.hosts,panelReason:'new system',reviews:p.hosts.map(clear)};
  run.workers=Array.from({length:6},(_,i)=>({host:'agy',role:i===0?'task-manager':'builder',status:'working'}));
  run.runCap={maxWorkers:7,approval:'User raised run cap to 7 in D2'};
  fs.writeFileSync(ledgerPath,JSON.stringify(run,null,2)+'\n');
  const raisedStatus=status(root,p.defaults);
  assert.equal(raisedStatus.ledger.limit,7);
  assert.deepEqual(raisedStatus.ledger.pending,[]);
  run.runCap={maxWorkers:3};
  fs.writeFileSync(ledgerPath,JSON.stringify(run,null,2)+'\n');
  const narrowStatus=status(root,p.defaults);
  assert.equal(narrowStatus.ledger.limit,3);
  assert.ok(narrowStatus.ledger.pending.includes('Worker limit exceeded'));
});
