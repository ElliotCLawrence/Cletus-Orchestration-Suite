'use strict';
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const defaults=require('../config/defaults.json');
const hosts=['codex','claude','agy'];
const options={
  activation:['ask','explicit','automatic'],
  execution:['adaptive','solo','pair','team','full'],
  strategy:['adaptive','balanced','economy','quality'],
  designReview:['recommended','all','independent'],
  codeReview:['platform','model','independent'],
  visibility:['tabs','split','background']
};
const file=(home=os.homedir())=>path.join(home,'.config','herdr-orchestration','preferences.json');
function validate(p){
  if (!p || p.version!==2 || Object.keys(p).some(k=>!Object.hasOwn(defaults,k)))
    throw Error('Unsupported preferences. Inspect your version and keys.');
  if(!Array.isArray(p.platforms)||!p.platforms.length||p.platforms.some(h=>!hosts.includes(h))||
     new Set(p.platforms).size!==p.platforms.length) throw Error('Select distinct platforms: '+hosts.join(', '));
  for(const [k,values] of Object.entries(options)) if(!values.includes(p[k])) throw Error('Invalid '+k);
  if(!Number.isSafeInteger(p.maxWorkers)||p.maxWorkers<1) throw Error('Choose a positive worker limit');
  if(p.platforms.length===1 && p.codeReview==='platform')
    throw Error('Cross-platform review requires two platforms. Choose independent or model explicitly.');
  if(p.gitPrivacy!==undefined&&!['noreply','existing','ask'].includes(p.gitPrivacy)) throw Error('Invalid Git email policy');
  const h=p.handoff===undefined?defaults.handoff:p.handoff;
  if(!h || Object.keys(h).some(k=>!Object.hasOwn(defaults.handoff,k)) ||
     ![h.prefer,h.prepare,h.transfer].every(Number.isFinite) ||
     !(100>=h.prefer && h.prefer>h.prepare && h.prepare>h.transfer && h.transfer>0) ||
     !['automatic','ask','manual'].includes(h.workers) || !['ask','manual'].includes(h.lead) ||
     !['milestones','manual'].includes(h.frequency)) throw Error('Invalid handoff settings');
  return p;
}
function read(home){
  const f=file(home);
  const entry=fs.lstatSync(f,{throwIfNoEntry:false});
  if(!entry) return validate(structuredClone(defaults));
  if(!entry.isFile()) throw Error('Expected a personal preferences file');
  return validate(JSON.parse(fs.readFileSync(f,'utf8')));
}
function save(p,home){
  validate(p);
  const f=file(home);
  fs.mkdirSync(path.dirname(f),{recursive:true,mode:0o700});
  if(fs.existsSync(f)) read(home);
  const tmp=f+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(p,null,2)+'\n',{flag:'wx',mode:0o600});
  fs.renameSync(tmp,f);
}
function capacity(p,{size='feature',mode=p.execution,approved=false,explicit=false,active=0,maxWorkers,capApproved=false}={}){
  validate(p);
  const sizes={quick:'solo',small:'pair',feature:'team',project:'full'};
  if(!Object.hasOwn(sizes,size)||!options.execution.includes(mode)||!Number.isSafeInteger(active)||active<0)
    throw Error('Invalid work size, mode or active count');
  if(maxWorkers!==undefined && (!Number.isSafeInteger(maxWorkers)||maxWorkers<1))
    throw Error('Choose a positive worker limit');
  if(maxWorkers!==undefined && maxWorkers>p.maxWorkers && capApproved!==true)
    throw Error('Explicit cap approval required to raise worker cap above profile');
  if(mode==='adaptive') mode=sizes[size];
  const cap=maxWorkers===undefined?p.maxWorkers:maxWorkers;
  const limit=Math.min(cap,{solo:0,pair:1,team:cap,full:cap}[mode]);
  const decision=!limit?'solo':explicit===true?'authorized':p.activation==='explicit'?'explicit-only':
    approved===true||p.activation==='automatic'?'authorized':'ask';
  return {mode,decision,limit,slots:decision==='authorized'?Math.max(0,limit-active):0,visibility:p.visibility};
}
// A personal email policy must never be frozen in a shared project ledger.
function projectPolicy(p){
  const {gitPrivacy,...policy}=validate(p);
  return {handoff:defaults.handoff,...policy};
}
module.exports={projectPolicy,read,save,file,options,hosts,validate,capacity,defaults};
