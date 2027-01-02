'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const dir='../.agents/skills/cletus-orchestration-heavy/scripts/';
const dashboard=require(dir+'dashboard.cjs');
const {init}=require(dir+'workspace.cjs');
const prefs=require(dir+'preferences.cjs');
const handoff=require(dir+'handoff.cjs');
const now=Date.parse('2026-01-02T12:00:00Z');
function fixture(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'team dashboard '));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const run=init(root,prefs.defaults);
  const ledger=path.join(root,'.orchestration','run.json');
  return {root,run,ledger};
}
test('demo is labeled, computes progress, margins and low usage at one instant',()=>{
  const view=dashboard.demo(now);
  const text=dashboard.render(view,now);
  for(const item of ['DEMO','60%','3/5 tasks','2/4','18%','checkpoint','Missing sample data','Approval:']) assert.ok(text.includes(item),item);
  const stale=dashboard.render(view,now+16*60000);
  assert.match(stale,/stale/);
  assert.doesNotMatch(stale,/18%/);
  view.run.signals.hosts.codex.quota='exhausted';
  assert.match(dashboard.render(view,now),/exhausted.*recover/);
  view.run.signals.hosts.claude.available=false;
  assert.match(dashboard.render(view,now),/Claude Code +unavailable/);
  assert.doesNotMatch(dashboard.render(view,now+16*60000),/unavailable/);
  view.run.signals.hosts.azy={};
  assert.match(dashboard.render(view,now),/Invalid usage/);
});
test('legacy ledgers work without a personal profile or writes',t=>{
  const {root,run,ledger}=fixture(t);
  delete run.tasks;delete run.approvals;
  run.workers=[{host:'claude',session:'w1',status:'working'}];
  fs.writeFileSync(ledger,JSON.stringify(run));
  const files=fs.readdirSync(path.dirname(ledger));
  const text=dashboard.render(dashboard.snapshot(root),now);
  assert.match(text,/unknown \(no task list\)/);
  assert.match(text,/1\/4 worker/);
  assert.match(text,/design needs revision/);
  assert.deepEqual(fs.readdirSync(path.dirname(ledger)),files);
  assert.equal(fs.readFileSync(ledger,'utf8'),JSON.stringify(run));
});
test('frozen lead and partial writes retain last good record with a warning',t=>{
  const {root,ledger}=fixture(t);
  const actor={host:'codex',session:'owner'};
  const common={actor,key:'orchestrator'};
  const summary=Object.fromEntries(handoff.fields.map(k=>[k,'test']));
  handoff.apply(root,{...common,action:'checkpoint',generation:0,summary},prefs.defaults);
  handoff.apply(root,{...common,action:'offer',generation:1,target:{host:'agy',session:'next'},
    userApproval:'approved',quiescence:'stopped'},prefs.defaults);
  const load=()=>dashboard.snapshot(root);
  const good=dashboard.frame(load,null,now);
  assert.match(good.text,/FROZEN orchestrator -> Antigravity/);
  const lock=path.join(root,'.orchestration','handoffs','.ownership-lock');
  fs.mkdirSync(lock);
  assert.equal(dashboard.frame(load,good.view,now).error,true);
  fs.rmdirSync(lock);
  const saved=fs.readFileSync(ledger);
  fs.writeFileSync(ledger,'{');
  const stale=dashboard.frame(load,good.view,now);
  assert.match(stale.text,/^STALE/);
  assert.match(stale.text,/FROZEN/);
  fs.writeFileSync(ledger,saved);
  assert.ok(!dashboard.frame(load,stale.view,now).error);
});
test('user text cannot inject terminal controls or fake progress',()=>{
  const view=dashboard.demo(now);
  view.run.project='\x1b[2J\nTitle\u202e';
  view.run.workers[0].role='\u009b[2J';
  view.run.approvals=['\x07urgent'];
  const out=dashboard.render(view,now,55);
  assert.doesNotMatch(out,/[\x07\x1b\u009b\u202e]/);
  assert.ok(out.split('\n').every(l=>l.length<=54));
  view.run.tasks.push(view.run.tasks[0]);
  assert.throws(()=>dashboard.render(view,now),/Invalid task/);
});
test('missing project and piped watch fail safely without initialization',t=>{
  const {root}=fixture(t);
  const empty=path.join(root,'empty');
  fs.mkdirSync(empty);
  for(const args of [[empty],['--watch','--demo'],['--unknown']]){
    const r=spawnSync(process.execPath,[require.resolve(dir+'dashboard.cjs'),...args],{encoding:'utf8'});
    assert.equal(r.status,2);
    assert.ok(!r.stdout.includes('\x1b'));
  }
  assert.deepEqual(fs.readdirSync(empty),[]);
});

test('dashboard displays approved runCap, flags unapproved raises and enforces narrow runCap',t=>{
  const {root,run,ledger}=fixture(t);
  const clear=host=>({seat:host,host,session:host,verdict:'clear',revision:'v1',evidence:'ok'});
  run.design={revision:'v1',authors:[{host:'codex',session:'a1'}],reviewers:3,panel:prefs.hosts,panelReason:'new system',reviews:prefs.hosts.map(clear)};
  run.workers=Array.from({length:5},(_,i)=>({host:'agy',role:i===0?'task-manager':'builder',status:'working'}));
  run.runCap={maxWorkers:7,approval:'User approved cap 7 in D2'};
  fs.writeFileSync(ledger,JSON.stringify(run));
  const okText=dashboard.render(dashboard.snapshot(root),now);
  assert.match(okText,/5\/7 worker slots used \(run cap; profile 4\)/);
  assert.doesNotMatch(okText,/Worker limit exceeded/);
  run.runCap={maxWorkers:7};
  fs.writeFileSync(ledger,JSON.stringify(run));
  const badText=dashboard.render(dashboard.snapshot(root),now);
  assert.match(badText,/5\/4 worker slots used/);
  assert.match(badText,/Run worker cap raise needs explicit approval/);
  assert.match(badText,/Worker limit exceeded/);
  run.runCap={maxWorkers:3};
  fs.writeFileSync(ledger,JSON.stringify(run));
  const narrowText=dashboard.render(dashboard.snapshot(root),now);
  assert.match(narrowText,/5\/3 worker slots used \(run cap; profile 4\)/);
  assert.match(narrowText,/Worker limit exceeded/);
});
