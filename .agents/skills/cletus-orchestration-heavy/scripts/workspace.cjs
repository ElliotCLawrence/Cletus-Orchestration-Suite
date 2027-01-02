'use strict';
// Explicit opt-in only. No remote operations or automatic decisions.
const fs=require('node:fs');
const path=require('node:path');
const prefs=require('./preferences.cjs');
const assert=(value,message)=>{if(!value) throw Error(message);};
const text=v=>typeof v==='string' && !!v.trim();
const knownModel=a=>Object.values(require('../config/models.json').models).some(m=>m.host===a.host && m.id===a.model);
// Under recommended, the lead records which platforms review this design and why.
const seatsFor=(p,design)=>p.designReview==='all'?p.platforms:p.designReview==='independent'?['independent']:design?.panel??[];
function init(root,p=prefs.read()){
  prefs.validate(p);
  const dir=path.join(root,'.orchestration');
  fs.mkdirSync(dir,{mode:0o700}); // refuse an existing directory or symlink
  fs.writeFileSync(path.join(dir,'.gitignore'),'*'+String.fromCharCode(10));
  for(const item of ['tasks','reviews','testing','lessons','handoffs']) fs.mkdirSync(path.join(dir,item));
  for(const item of ['project','technical-design','decisions'])
    fs.writeFileSync(path.join(dir,item+'.md'),'# '+item+'\n');
  const panel=p.designReview==='recommended'?{reviewers:0,panel:[],panelReason:''}:{};
  const state={policy:prefs.projectPolicy(p),design:{revision:'',authors:[],...panel,reviews:seatsFor(p).map(seat=>({seat}))},patches:[],workers:[],tasks:[],approvals:[]};
  fs.writeFileSync(path.join(dir,'run.json'),JSON.stringify(state,null,2)+'\n',{flag:'wx'});
  return state;
}
function report(state,profile=prefs.read()){
  const p=prefs.validate(state.policy);
  const pending=[];
  const effective=prefs.projectPolicy;
  if (!require('node:util').isDeepStrictEqual(effective(p),effective(profile))) pending.push('Profile changed. Reconcile with the approved project policy before continuing.');
  const seats=seatsFor(p,state.design);
  if(p.designReview==='recommended'){
    assert(Array.isArray(seats)&&seats.every(s=>p.platforms.includes(s))&&new Set(seats).size===seats.length,'Invalid design panel');
    const count=state.design.reviewers;
    if(text(state.design.revision)){
      if(!Number.isSafeInteger(count)||count<1||!seats.length||!text(state.design.panelReason)) pending.push('design needs a confirmed number of reviewers, a panel and a reason');
      // A reviewer that is unavailable must stay on the panel instead of disappearing from it.
      else if(seats.length!==count) pending.push('design needs '+count+' reviewers, but its panel has '+seats.length);
    }
  }
  function inspect(item,required,label,isCode){
    const seen=new Set();
    let waived=0;
    const authors=item.authors;
    if(!text(item.revision)||!Array.isArray(authors)||!authors.length||
      !authors.every(a=>text(a.session)&&prefs.hosts.includes(a.host))) {
      pending.push(label+' needs revision and authors'); return;
    }
    for(const seat of required){
      const matches=item.reviews.filter(r=>r.seat===seat);
      const r=matches[0];
      if(!isCode && seat!=='independent' && matches.length===1 && r.verdict==='waived' &&
         r.revision===item.revision && text(r.userApproval) && text(r.reason)) {waived++; continue;}
      const eligible=matches.length===1 && text(r.session) && p.platforms.includes(r.host) &&
        (seat==='independent'||seat===r.host) && !seen.has(r.session) &&
        !authors.some(a=>a.session===r.session) &&
        (!isCode || p.codeReview!=='platform' || !authors.some(a=>a.host===r.host)) &&
        (!isCode || p.codeReview!=='model' || (knownModel(r)&&authors.every(a=>knownModel(a)&&a.model!==r.model)));
      if(!eligible || r.verdict!=='clear' || r.revision!==item.revision || !text(r.evidence))
        pending.push(label+' needs '+seat+' review');
      else seen.add(r.session);
    }
    if(waived&&waived===required.length) pending.push(label+' needs at least one completed review. Not every seat can be waived');
    if(item.reviews.some(r=>!required.includes(r.seat))) pending.push(label+' has unexpected seats');
  }
  inspect(state.design,seats,'design',false);
  for(const item of state.patches) inspect(item,['independent'],item.ticket||'patch',true);
  let limit=p.maxWorkers;
  if(state.runCap!==undefined){
    const rc=state.runCap;
    assert(rc && typeof rc==='object' && !Array.isArray(rc) &&
      Object.keys(rc).every(k=>['maxWorkers','approval'].includes(k)) &&
      Number.isSafeInteger(rc.maxWorkers) && rc.maxWorkers>=1,'Invalid runCap');
    if(rc.maxWorkers>p.maxWorkers){
      if(text(rc.approval)) limit=rc.maxWorkers;
      else pending.push('Run worker cap raise needs explicit approval');
    }else limit=rc.maxWorkers;
  }
  const active=state.workers.filter(w=>w.status!=='closed').length;
  if(active>limit) pending.push('Worker limit exceeded');
  const usage={};
  for(const w of state.workers){
    assert(prefs.hosts.includes(w.host),'Unknown worker platform');
    const entry=usage[w.host]??={reportedTokens:0,unknown:0};
    if(w.tokens==null) entry.unknown++;
    else {assert(Number.isSafeInteger(w.tokens)&&w.tokens>=0,'Invalid token count');entry.reportedTokens+=w.tokens;}
  }
  return {pending,active,limit,usage,reminder:'Check the actual diff, review evidence, live workers, acceptance tests and approvals. No release authority.'};
}
if(require.main===module){
  try{
    const [action,root,...args]=process.argv.slice(2);
    assert(['init','status'].includes(action)&&root&&!args.length,'Usage: node workspace.cjs init|status PROJECT_ROOT');
    if(action==='init') init(root);
    const result=report(JSON.parse(fs.readFileSync(path.join(root,'.orchestration','run.json'),'utf8')));
    console.log(JSON.stringify(result,null,2));
    if(action==='status' && result.pending.length) process.exitCode=1;
  }catch(e){console.error(e.message);process.exitCode=2;}
}
module.exports={init,report};
