'use strict';
// A local view of recorded state. No polling providers, controlling agents or writing files.
const fs=require('node:fs');
const path=require('node:path');
const {isDeepStrictEqual:same}=require('node:util');
const {ownership}=require('./handoff.cjs');
const {report}=require('./workspace.cjs');
const prefs=require('./preferences.cjs');
const plan=require('./plan.cjs');

function snapshot(root){
  const dir=path.join(path.resolve(root),'.orchestration');
  const file=path.join(dir,'run.json');
  if(!fs.lstatSync(dir).isDirectory() || !fs.lstatSync(file).isFile()) throw Error('Expected regular ledger');
  const before=fs.statSync(file);
  const run=JSON.parse(fs.readFileSync(file,'utf8'));
  const first=ownership(dir);
  const second=ownership(dir);
  if(first.locked||second.locked||!same(first,second)||!same(before.mtimeMs,fs.statSync(file).mtimeMs)||
     !same(run,JSON.parse(fs.readFileSync(file,'utf8')))) throw Error('Ledger changing');
  return {run,records:first.records,ignored:first.ignored,updated:before.mtimeMs,name:path.basename(path.resolve(root))};
}
function demo(now){
  const p=prefs.projectPolicy(prefs.defaults);
  const stamp=new Date(now).toISOString();
  const run={policy:p,project:'Recipe Manager',
    design:{revision:'v2',authors:[{host:'claude',session:'d1'}],reviewers:p.platforms.length,panel:p.platforms,panelReason:'demo',
      reviews:p.platforms.map(host=>({host,seat:host,session:host,revision:'v2',verdict:'clear',evidence:'demo'}))},
    patches:[],workers:[
      {host:'claude',role:'Designer',ticket:'D1',status:'closed',task:'Recipe editor'},
      {host:'agy',role:'Builder',ticket:'B1',status:'working',task:'Search by ingredient'},
      {host:'codex',role:'Tester',ticket:'T1',status:'blocked',task:'Import recipes',blocker:'Missing sample data'}],
    tasks:['D1','D2','D3','B1','T1'].map((id,i)=>({id,status:i<3?'done':'open'})),
    approvals:['Approve the import format'],
    signals:{observedAt:stamp,hosts:{codex:{remaining:[18,70]},claude:{remaining:[72]},agy:{remaining:[85]}}}};
  return {run,updated:now,demo:true,records:[{key:'orchestrator',owner:{host:'codex',session:'lead-1'},generation:4}]};
}
function clean(value){
  if(typeof value!=='string') return '-';
  return value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu,' ').trim()||'-';
}
function clip(value,n){
  const s=Array.from(clean(value));
  return s.length>n?s.slice(0,n-1).join('')+'…':s.join('');
}
function bar(percent,n){
  const cells=Math.floor(percent*n/100);
  return '['+'#'.repeat(cells)+'-'.repeat(n-cells)+']';
}
function render(view,now=Date.now(),width=88){
  const {run,records}=view;
  const {tasks=[],approvals=[],workers,policy}=run;
  if(!Array.isArray(tasks)||!Array.isArray(approvals)||!approvals.every(x=>typeof x==='string')||
     tasks.some(t=>!t||typeof t.id!=='string'||!t.id.trim()||typeof t.status!=='string'||!t.status.trim())||
     new Set(tasks.map(t=>t.id.trim())).size!==tasks.length) throw Error('Invalid task or approval');
  const ledger=report(run,policy);
  const lines=[],alerts=[...ledger.pending];
  if(view.ignored?.length) alerts.push('Unrecognized handoff files: '+view.ignored.length);
  const wide=width>=74;
  const cols=Math.max(32,Math.min(110,width-1));
  const out=s=>lines.push(clip(s,cols));
  const title=s=>{lines.push('');out(s+'  '+'─'.repeat(Math.max(1,cols-s.length-2)));};
  const host=h=>({codex:'Codex',agy:'Antigravity',claude:'Claude Code'})[h]||'Unknown';
  out((view.demo?'DEMO  /  ':'')+'HERDR   •   '+clean(run.project||view.name));
  out('Ledger saved '+new Date(view.updated).toISOString().slice(0,19).replace('T',' ')+' UTC');
  const capNote=ledger.limit!==policy.maxWorkers?' (run cap; profile '+policy.maxWorkers+')':'';
  out('Recorded state only  •  '+ledger.active+'/'+ledger.limit+' worker slots used'+capNote);
  const done=tasks.filter(t=>t.status==='done').length;
  const pct=tasks.length?Math.floor(100*done/tasks.length):0;
  out(tasks.length?'Progress  '+bar(pct,wide?20:10)+'  '+pct+'%  '+done+'/'+tasks.length+' tasks':'Progress  unknown (no task list)');
  for(const task of tasks) if(task.status==='blocked') alerts.push(task.id+' blocked: '+clean(task.blocker));
  title('TEAM');
  const lead=records.find(r=>r.key==='orchestrator');
  const owner=r=>host(r.owner.host)+' / '+clean(r.owner.session)+'  #'+r.generation;
  out(lead?'Lead   '+owner(lead):'Lead   unrecorded');
  for(const r of records){
    if(r!==lead) out(r.key+'   '+owner(r));
    if(r.target) alerts.push('FROZEN '+r.key+' -> '+host(r.target.host)+' / '+clean(r.target.session));
  }
  if(!workers.length) out('No workers recorded');
  else if(wide) out('ROLE            PLATFORM      STATUS        TICKET / TASK / TAB');
  for(const w of workers){
    const label=clean(w.role||w.session);
    const task=[w.ticket,w.task,w.tab].filter(Boolean).map(clean).join(' / ');
    if(wide) out(clip(label,15).padEnd(16)+host(w.host).padEnd(14)+clip(w.status,12).padEnd(14)+task);
    else {out(label+' / '+host(w.host)+' / '+clean(w.status));if(task) out('  '+task);}
    if(w.status==='blocked'||(w.blocker&&w.status!=='closed')) alerts.push(label+' blocked: '+clean(w.blocker));
  }
  title('USAGE LEFT');
  let usage={};
  if(run.signals){
    try{
      const planned=plan({role:'orchestrator',signals:run.signals},undefined,now,policy);
      usage=planned.usage;
      if(planned.notes.some(n=>n.includes('ignored'))) alerts.push('Usage observation stale or in the future');
      else {
        out('Observed '+run.signals.observedAt);
        for(const h of policy.platforms){
          if(run.signals.hosts[h]?.available===false) {
            usage[h].unavailable=true;
            alerts.push(host(h)+' unavailable');
          }
        }
      }
    }catch{alerts.push('Invalid usage observation');}
  }
  for(const h of policy.platforms){
    const u=usage[h];
    const value=u?.remaining;
    const action=u?.action||'unknown';
    const remaining=u?.unavailable?'unavailable':u?.quota==='exhausted'?'exhausted':value==null?'unknown':bar(value,wide?16:8)+' '+value+'%';
    out(host(h).padEnd(14)+remaining+(action==='unknown'||action==='normal'?'':'  '+action));
    if(['checkpoint','recover','transfer'].includes(action)) alerts.push(host(h)+' usage: '+action);
  }
  title('NEEDS ATTENTION');
  for(const item of approvals) alerts.push('Approval: '+item);
  if(!alerts.length) out('No recorded blockers or pending checks');
  for(const item of new Set(alerts)) out('! '+item);
  return lines.join('\n');
}
function frame(load,previous,now,width){
  try{
    const view=load(now);
    return {view,text:render(view,now,width)};
  }catch{
    const warning='STALE - ledger missing, invalid or changing. Verify the project root and run.json.';
    return {view:previous,text:warning+(previous?'\n'+render(previous,now,width):''),error:true};
  }
}
function main(args){
  const watch=args.includes('--watch');
  const paths=args.filter(a=>a!=='--watch');
  if(paths.length>1||args.length!==paths.length+Number(watch)||
    (paths[0]?.startsWith('-')&&paths[0]!=='--demo')||(watch&&!process.stdout.isTTY)){
    console.error('Usage: node dashboard.cjs [PROJECT_ROOT | --demo] [--watch in a terminal]');
    process.exitCode=2;return;
  }
  const root=paths[0]||process.cwd();
  const load=root==='--demo'?demo:()=>snapshot(root);
  let last;
  function tick(){
    const current=frame(load,last,Date.now(),process.stdout.columns||88);
    last=current.view;
    if(current.error&&!watch) process.exitCode=2;
    const prefix=watch?'\x1b[2J\x1b[H':'';
    process.stdout.write(prefix+current.text+(watch?'\n\nRefresh 3s   Ctrl+C to exit':'')+'\n');
  }
  tick();
  if(watch) setInterval(tick,3000);
}
if(require.main===module) main(process.argv.slice(2));
module.exports={snapshot,render,demo,frame};
