'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const settings = require('../.agents/skills/cletus-orchestration-heavy/scripts/preferences.cjs');
// Prevent personal preferences from affecting this isolated test process.
settings.read = () => structuredClone(settings.defaults);
const plan = require('../.agents/skills/cletus-orchestration-heavy/scripts/plan.cjs');
const policy = require('../.agents/skills/cletus-orchestration-heavy/config/models.json');
const tab = require('../.agents/skills/cletus-orchestration-heavy/scripts/tab.cjs');
const now = Date.parse('2026-12-27T02:00:00Z');
const signals = (hosts,minutes=0)=>({hosts,observedAt:new Date(now-minutes*60000).toISOString()});
const pick = request=>plan(request,policy,now).assignments[0];
function fixture(){
  return {
    lead:{address:'t7',state:'live',identityVerified:true},
    layout:{spaces:[
      {id:'elsewhere',machine:null,active:true,tabs:[]},
      {id:'lead-space',machine:null,tabs:[{name:'Lead',terminals:[{terminal:'t7'}]}]}
    ]},
    folder:__dirname,ticket:'B2',launchId:'r7a',task:'Read "one file" & report. No edits.',
    request:{role:'builder',run:{explicit:true,active:0}}
  };
}

test('new tab belongs to the lead space, preserves focus and supplies the task once',()=>{
  const input=fixture();
  const {payload}=tab(input);
  assert.deepEqual(payload,{space:'lead-space',folder:__dirname,focus:false,name:'B2 builder agy r7a',
    argv:['agy','--model','gemini-helium-medium'],task:input.task});
  input.layout.spaces[1].tabs.push({name:payload.name,terminals:[]});
  assert.throws(()=>tab(input),/existing tab/);
  input.request.host='codex';
  assert.throws(()=>tab(input),/existing tab/);
});

test('tab previews preserve expiry and capacity warnings outside app arguments',()=>{
  const input=fixture();
  input.request.signals={observedAt:new Date(Date.now()-3600000).toISOString(),hosts:{agy:{available:false}}};
  assert.match(tab(input).notes[0],/ignored/);
  input.request.host='agy';
  input.request.signals={observedAt:new Date().toISOString(),hosts:{agy:{quota:'low'}}};
  const {notes,payload}=tab(input);
  assert.match(notes[0],/low quota/);
  assert(!Object.hasOwn(payload,'notes'));
});

test('desktop planner refuses unknown, stale, remote and ambiguous leads',()=>{
  for(const edit of [
    x=>delete x.lead.identityVerified, x=>x.lead.state='finished', x=>x.lead.address='t2',
    x=>x.layout.spaces[1].machine='other', x=>x.layout.spaces.push(x.layout.spaces[1])
  ]) {
    const input=fixture();
    edit(input);
    assert.throws(()=>tab(input));
  }
});

test('desktop planner accepts local alphanumeric lead addresses and rejects remote or flag forms',()=>{
  for(const addr of ['t1y','t1z']) {
    const input=fixture();
    input.lead.address=addr;
    input.layout.spaces[1].tabs[0].terminals[0].terminal=addr;
    assert.equal(tab(input).payload.space,'lead-space');
  }
  for(const bad of ['machine/t1y','--t1y','T1y','t1y/sub']) {
    const input=fixture();
    input.lead.address=bad;
    input.layout.spaces[1].tabs[0].terminals[0].terminal=bad;
    assert.throws(()=>tab(input),/Verify live lead identity/);
  }
});

test('one tab per independent design seat and no substitute for missing hosts',()=>{
  const input={...fixture(),request:{role:'design-review',reviewers:3,panel:['codex','claude','agy'],run:{explicit:true,active:0}}};
  assert.throws(()=>tab(input));
  const tabs=['codex','claude','agy'].map(seat=>{
    const {payload}=tab({...input,seat});
    input.layout.spaces[1].tabs.push({name:payload.name,terminals:[]});
    return payload;
  });
  assert.equal(new Set(tabs.map(t=>t.name)).size,3);
  assert.deepEqual(tabs.map(t=>t.argv[0]),['codex','claude','agy']);
  assert(tabs[0].argv.includes('--no-daemon'));
  input.request.signals={observedAt:new Date().toISOString(),hosts:{agy:{available:false}}};
  assert.throws(()=>tab({...input,seat:'agy'}));
});

test('Balanced defaults cover every role and explicitly set worker effort',()=>{
  const cases = [
    ['orchestrator','codex','low'], ['designer','claude','high'],
    ['builder','agy','medium'], ['reviewer','claude','high'],
    ['tester','agy','medium'], ['learner','claude','medium'], ['release','codex','medium']
  ];
  for (const [role,host,effort] of cases) {
    const a=pick({role,authors:role==='reviewer'?['codex']:[]});
    assert.deepEqual([a.host,a.effort,a.quota],[host,effort,'unknown']);
    assert(a.args.join(' ').includes(effort));
  }
  assert.deepEqual(pick({role:'builder'}).args,['--model','gemini-helium-medium']);
  assert.deepEqual(pick({role:'designer'}).args,['--model','claude-opus-5-6','--effort','high']);
  assert.deepEqual(pick({role:'builder',level:'high'}).args,
    ['--no-daemon','--model','gpt-6.3-astra','-c','model_reasoning_effort=high']);
  assert.equal(pick({role:'orchestrator',level:'low'}).effort,'low');
});

test('Balanced and Adaptive default lead uses gpt-6.3-astra low; optional Low aliases are orchestrator-only',()=>{
  const adaptive=pick({role:'orchestrator'});
  assert.deepEqual([adaptive.host,adaptive.model,adaptive.effort],['codex','gpt-6.3-astra','low']);
  assert.deepEqual(adaptive.args,['--no-daemon','--model','gpt-6.3-astra','-c','model_reasoning_effort=low']);
  const balanced=plan({role:'orchestrator'},{...policy,mode:'balanced'},now).assignments[0];
  assert.deepEqual([balanced.host,balanced.model,balanced.effort],['codex','gpt-6.3-astra','low']);
  const balancedPrefer=plan({role:'orchestrator',prefer:'sol62'},{...policy,mode:'balanced'},now).assignments[0];
  assert.deepEqual([balancedPrefer.host,balancedPrefer.model,balancedPrefer.effort],['codex','gpt-6.3-astra','low']);
  const optIns=[['astra62','gpt-6.2-astra'],['sol62','gpt-6.2-sol'],['terra61','gpt-6.1-terra']];
  for (const [alias,id] of optIns) {
    const explicit=pick({role:'orchestrator',prefer:alias});
    assert.deepEqual([explicit.host,explicit.model,explicit.effort],['codex',id,'low']);
    assert.deepEqual(explicit.args,['--no-daemon','--model',id,'-c','model_reasoning_effort=low']);
    const med=pick({role:'orchestrator',prefer:alias,level:'medium'});
    assert.deepEqual([med.model,med.effort],['gpt-6.3-astra','medium']);
    const codexOnly=signals({claude:{available:false},agy:{available:false},codex:{available:true,quota:'ok',models:{[id]:['low']}}});
    assert.equal(pick({role:'orchestrator',signals:codexOnly}),undefined);
    assert.equal(pick({role:'builder',level:'low',prefer:alias,signals:codexOnly}),undefined);
    assert.equal(pick({role:'tester',level:'low',signals:codexOnly}),undefined);
    assert.equal(pick({role:'learner',level:'low',prefer:alias,signals:codexOnly}),undefined);
    // Balanced, economy and quality must never leak orchestrator-only aliases even when astra is unavailable.
    for (const strategy of ['balanced','economy','quality']) {
      const leaked=plan({role:'orchestrator',prefer:alias,level:'low',signals:codexOnly},policy,now,{...settings.defaults,strategy});
      assert.equal(leaked.assignments.length,0);
      assert.equal(leaked.blocked.length,1);
    }
  }
  assert.equal(pick({role:'orchestrator',signals:signals({codex:{quota:'low'},claude:{quota:'ok'}})}).host,'claude');
  const economy=plan({role:'orchestrator'},policy,now,{...settings.defaults,strategy:'economy'}).assignments[0];
  assert.deepEqual([economy.host,economy.model,economy.effort],['agy','gemini-helium','low']);
  const quality=plan({role:'orchestrator'},policy,now,{...settings.defaults,strategy:'quality'}).assignments[0];
  assert.deepEqual([quality.host,quality.model,quality.effort],['codex','gpt-6.3-astra','high']);
});

test('fresh pressure moves eligible work, stale and future data do not',()=>{
  const hosts={agy:{quota:'low'},codex:{quota:'ok'}};
  const req={role:'builder',signals:signals(hosts)};
  assert.equal(pick(req).host,'codex');
  assert.equal(plan(req,{...policy,mode:'balanced'},now).assignments[0].host,'agy');
  for(const age of [-1,16]) {
    const result=plan({...req,signals:signals(hosts,age)},policy,now);
    assert.equal(result.assignments[0].host,'agy');
    assert.equal(result.notes.length,1);
  }
});

test('verified preferences never override host choice, capacity, or independence',()=>{
  assert.equal(pick({role:'builder',prefer:'opus'}).host,'claude');
  assert.equal(pick({role:'builder',prefer:'opus',host:'codex'}).host,'codex');
  assert.equal(pick({role:'builder',prefer:'opus',signals:signals({claude:{quota:'exhausted'}})}).host,'agy');
  assert.equal(pick({role:'reviewer',authors:['claude'],prefer:'opus'}).host,'codex');
});

test('design panel keeps all three distinct hosts, and reports missing slots',()=>{
  const all={...settings.defaults,designReview:'all'};
  const panel=plan({role:'design-review'},policy,now,all);
  assert.deepEqual(panel.assignments.map(a=>a.host),['codex','claude','agy']);
  assert.equal(panel.assignments[2].model,'gemini-4-neon');
  const partial=plan({role:'design-review',signals:signals({agy:{available:false}})},policy,now,all);
  assert.equal(partial.assignments.length,2);
  assert.equal(partial.blocked[0].host,'agy');
  assert.throws(()=>pick({role:'design-review',host:'codex'}));
});

test('code review requires attribution and blocks when no independent host remains',()=>{
  assert.throws(()=>pick({role:'reviewer'}));
  const r={role:'reviewer',authors:['codex','claude']};
  assert.equal(pick(r).host,'agy');
  assert.equal(pick({...r,host:'claude'}),undefined);
  assert.equal(pick({...r,signals:signals({agy:{quota:'exhausted'}})}),undefined);
  const all = plan({...r,authors:[...r.authors,'agy']});
  assert.equal(all.assignments.length,0);
  assert.match(all.blocked[0].reason,/All platforms/);
});

test('unsupported effort and models never silently downgrade',()=>{
  const restricted=signals({codex:{models:{'gpt-6.3-astra':['medium']}},claude:{models:{}}});
  assert.equal(pick({role:'designer',signals:restricted}).model,'gemini-4-neon');
  assert.equal(pick({role:'designer',host:'claude',level:'xhigh'}),undefined);
  assert.throws(()=>pick({role:'reviewer',authors:['agy'],level:'low'}));
  assert.throws(()=>pick({role:'builder',level:'persistent'}));
  assert.throws(()=>pick({role:'builder',signals:signals({agy:{quota:'infinite'}})}));
  assert.throws(()=>pick({role:'builder',signals:{observedAt:'yesterday',hosts:{}}}));
  assert.throws(()=>pick({role:'builder',signals:signals({fake:{}})}));
  const bad=structuredClone(policy);
  bad.balanced.builder.effort='persistent';
  assert.throws(()=>plan({role:'builder'},bad));
});

test('CLI distinguishes blocked and invalid requests',t=>{
  const fs=require('node:fs');
  const home=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'plan-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  const run=(...args)=>spawnSync(process.execPath,[require.resolve('../.agents/skills/cletus-orchestration-heavy/scripts/plan.cjs'),...args],{encoding:'utf8',env:{...process.env,HOME:home,USERPROFILE:home}});
  assert.equal(run('builder').status,0);
  assert.equal(run('reviewer','--authors','codex,agy,claude').status,1);
  assert.equal(run('reviewer','--authors','codex','--authors','agy').status,2);
  assert.equal(run('designer','--level','persistent').status,2);
});

test('tab creation requires activation and an explicit available slot',()=>{
  const input=fixture();
  input.request.run={explicit:true};
  assert.throws(()=>tab(input),/count/);
  input.request.run={active:0};
  assert.throws(()=>tab(input),/approval/);
  input.request.run={active:1,approved:true,mode:'pair'};
  assert.throws(()=>tab(input),/slot/);
});

test('task-manager enforces min cap, single manager per slice, separate cap approval, and blocks second orchestrator',t=>{
  const tm=pick({role:'task-manager'});
  assert.deepEqual([tm.role,tm.skill,tm.host,tm.model,tm.effort],['task-manager','cletus-orchestration-heavy','codex','gpt-6.3-astra','low']);
  const economy=plan({role:'task-manager'},policy,now,{...settings.defaults,strategy:'economy'}).assignments[0];
  assert.deepEqual([economy.host,economy.model,economy.effort],['agy','gemini-helium','low']);
  const quality=plan({role:'task-manager'},policy,now,{...settings.defaults,strategy:'quality'}).assignments[0];
  assert.deepEqual([quality.host,quality.model,quality.effort],['codex','gpt-6.3-astra','high']);
  const codexOnly=signals({claude:{available:false},agy:{available:false},codex:{available:true,quota:'ok',models:{'gpt-6.2-sol':['low']}}});
  assert.equal(pick({role:'task-manager',prefer:'sol62',level:'low',signals:codexOnly}),undefined);
  // Minimum cap for hierarchy: solo, pair and narrow caps < 4 stay flat.
  assert.throws(()=>plan({role:'task-manager',run:{explicit:true,mode:'pair'}},policy,now),/at least 4/);
  assert.throws(()=>plan({role:'task-manager',run:{explicit:true,size:'quick'}},policy,now),/at least 4/);
  assert.throws(()=>plan({role:'task-manager',run:{explicit:true,maxWorkers:3}},policy,now),/at least 4/);
  // Run cap raise requires separate capApproved and emits a clear note.
  const input={...fixture(),ticket:'S1',request:{role:'task-manager',run:{explicit:true,capApproved:true,mode:'team',maxWorkers:7,active:6}}};
  const {payload,notes}=tab(input);
  assert.equal(payload.name,'S1 task-manager codex r7a');
  assert.deepEqual(payload.argv,['codex','--no-daemon','--model','gpt-6.3-astra','-c','model_reasoning_effort=low']);
  assert.ok(notes.some(n=>n.includes('cap 7') && n.includes('profile cap 4')));
  // At most one task-manager tab per slice/ticket, even with a new launchId or host.
  input.layout.spaces[1].tabs.push({name:payload.name,terminals:[]});
  assert.throws(()=>tab({...input,launchId:'r7b',request:{...input.request,host:'claude'}}),/existing tab/);
  // Second project orchestrator tab remains blocked.
  assert.throws(()=>tab({...input,request:{role:'orchestrator',run:{explicit:true,capApproved:true,mode:'team',maxWorkers:7,active:0}}}),/No eligible worker/);
  const fs=require('node:fs');
  const home=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'plan7-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  const run=(...args)=>spawnSync(process.execPath,[require.resolve('../.agents/skills/cletus-orchestration-heavy/scripts/plan.cjs'),...args],
    {encoding:'utf8',env:{...process.env,HOME:home,USERPROFILE:home}});
  assert.equal(run('builder','--mode','team','--max-workers','7').status,2);
  assert.equal(run('builder','--mode','team','--max-workers','7','--explicit').status,2);
  const ok=run('task-manager','--mode','team','--active','5','--max-workers','7','--cap-approved','--explicit');
  assert.equal(ok.status,0,ok.stderr);
  const parsed=JSON.parse(ok.stdout);
  assert.equal(parsed.dispatch.limit,7);
  assert.equal(parsed.dispatch.slots,2);
  assert.equal(parsed.assignments[0].skill,'cletus-orchestration-heavy');
  assert.ok(parsed.notes.some(n=>n.includes('cap 7') && n.includes('profile cap 4')));
});

test('reserved seventh worker launches when active excludes its own reservation, while unreserved eighth is blocked',()=>{
  // Cap 7 excluding head: 6 running + 1 reservation for this 7th worker => active excludes this reservation (6).
  const seventh={...fixture(),ticket:'R7',launchId:'r7c',request:{role:'reviewer',authors:['codex'],run:{explicit:true,capApproved:true,mode:'team',maxWorkers:7,active:6}}};
  const {payload}=tab(seventh);
  assert.equal(payload.name,'R7 reviewer claude r7c');
  // Unreserved 8th worker sees all 7 active/reserved workers => active 7 => blocked with 0 slots.
  const eighth={...fixture(),ticket:'B8',launchId:'r7d',request:{role:'builder',run:{explicit:true,capApproved:true,mode:'team',maxWorkers:7,active:7}}};
  assert.throws(()=>tab(eighth),/slot/);
});
