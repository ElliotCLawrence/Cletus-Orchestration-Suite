'use strict';

// Offline recommendations only. No providers are contacted and no commands are run.
const fs = require('node:fs');
const settings = require('./preferences.cjs');
const policy = require('../config/models.json');
const hosts = ['codex', 'claude', 'agy'];
const efforts = ['low', 'medium', 'high', 'xhigh'];
const roles = ['orchestrator','task-manager','designer','builder','reviewer','tester','learner','release','design-review'];
const valid = (ok, message) => { if (!ok) throw new Error(message); };
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const keys = (obj, allowed) => valid(record(obj) && Object.keys(obj).every(k => allowed.includes(k)), 'Invalid or unknown field');
const levelList = levels => Array.isArray(levels) && levels.every(l => efforts.includes(l));

function validatePolicy(p) {
  valid(['balanced','adaptive'].includes(p.mode), 'Invalid mode');
  valid(Number.isFinite(p.maxAgeMinutes) && p.maxAgeMinutes > 0, 'Invalid maxAgeMinutes');
  for (const model of Object.values(p.models)) {
    valid(hosts.includes(model.host) && /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(model.id)
      && typeof model.id === 'string' && levelList(model.efforts), 'Invalid model or effort');
  }
  for (const rule of Object.values(p.balanced)) {
    valid(efforts.includes(rule.effort) && Array.isArray(rule.order)
      && rule.order.every(key => typeof key === 'string' && Object.hasOwn(p.models,key)), 'Invalid role settings');
  }
}

function signals(snapshot, p, now, notes) {
  if (snapshot === undefined) return {};
  keys(snapshot,['observedAt','hosts']);
  keys(snapshot.hosts,hosts);
  for (const item of Object.values(snapshot.hosts)) {
    keys(item,['available','quota','models','remaining']);
    if ('remaining' in item) valid(Array.isArray(item.remaining) && item.remaining.length>0 &&
      item.remaining.every(v=>Number.isFinite(v)&&v>=0&&v<=100),'Expected remaining subscription percentages');
    if ('available' in item) valid(typeof item.available === 'boolean','Invalid availability');
    if ('quota' in item) valid(['ok','low','exhausted','unknown'].includes(item.quota),'Invalid quota');
    if ('models' in item) valid(record(item.models) && Object.values(item.models).every(levelList),'Invalid capabilities');
  }
  const stamp = snapshot.observedAt;
  valid(typeof stamp === 'string' && /^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(stamp)
    && Number.isFinite(Date.parse(stamp)), 'Expected a timestamp with timezone');
  const age = now - Date.parse(stamp);
  if (age < 0 || age > p.maxAgeMinutes * 60000) {
    notes.push('Expired or future observations ignored. Recheck availability before launch.');
    return {};
  }
  return snapshot.hosts;
}

function pressure(live,h){
  const remaining=live.remaining ? Math.min(...live.remaining) : null;
  const action=live.quota==='exhausted'||remaining===0 ? 'recover' :
    remaining!==null && remaining<h.transfer ? 'transfer' :
    remaining!==null && remaining<=h.prepare ? 'checkpoint' :
    live.quota==='low'||(remaining!==null && remaining<=h.prefer) ? 'prefer-other' :
    remaining!==null || live.quota==='ok' ? 'normal' : 'unknown';
  const quota=action==='recover'?'exhausted':['transfer','checkpoint','prefer-other'].includes(action)?'low':
    action==='normal'?'ok':'unknown';
  return {remaining,action,quota};
}

function argsFor(host,id,effort) {
  if (host === 'codex') return ['--no-daemon','--model',id,'-c','model_reasoning_effort='+effort];
  if (host === 'agy') return ['--model',id+'-'+effort];
  return ['--model',id,'--effort',effort];
}

function plan(request, p = policy, now = Date.now(), prefs = settings.read()) {
  settings.validate(prefs);
  validatePolicy(p);
  keys(request,['role','authors','host','level','signals','prefer','authorModels','run','reviewers','panel']);
  const {role,authors = [],host,level,prefer} = request;
  valid(roles.includes(role),'Unknown role');
  valid(Array.isArray(authors) && authors.every(h => hosts.includes(h)), 'Unknown author host');
  const sized = role === 'design-review' && prefs.designReview === 'recommended';
  valid(role === 'reviewer' ? authors.length > 0 : sized || !authors.length, 'Specify all author hosts for code review, or the designer host for a recommended design review');
  valid(sized ? Number.isSafeInteger(request.reviewers) && request.reviewers >= 1 && request.reviewers <= prefs.platforms.length : request.reviewers === undefined,
    sized ? `Supply --reviewers from 1 to ${prefs.platforms.length}, as the lead confirmed` : 'Only a recommended design review takes a reviewer count');
  // A panel that was already chosen stays the same, even if availability changes between two launches.
  const chosen = request.panel;
  valid(chosen === undefined || (sized && Array.isArray(chosen) && chosen.length === request.reviewers && new Set(chosen).size === chosen.length && chosen.every(h => prefs.platforms.includes(h))),
    'Use --panel only for a recommended design review, with as many different selected platforms as --reviewers');
  valid(!sized || chosen || authors.length, 'Supply --authors with the designer platform, so that other platforms go first');
  valid(host === undefined || (hosts.includes(host) && role !== 'design-review'), 'Invalid host or incomplete design panel');
  valid(prefer === undefined || (typeof prefer === 'string' && Object.hasOwn(p.models,prefer)), 'Unknown preference');
  valid(level === undefined || efforts.includes(level), 'Invalid effort. Persistent is never automatic.');
  const review = role === 'reviewer';
  const authorModels = request.authorModels || [];
  valid(Array.isArray(authorModels) && authorModels.every(id=>typeof id==='string' && Object.values(p.models).some(m=>m.id===id)), 'Provide known author model IDs');
  if (review && prefs.codeReview === 'model') {
    valid(authorModels.length > 0 && authors.every(h=>Object.values(p.models).some(m=>m.host===h && authorModels.includes(m.id))), 'List actual base model IDs for all authors');
  }
  const run = request.run ?? {};
  keys(run,['active','approved','explicit','size','mode','maxWorkers','capApproved']);
  const dispatch = settings.capacity(prefs,run);
  valid(role !== 'task-manager' || dispatch.limit >= 4, 'Task managers require team or full mode with a worker cap of at least 4; keep smaller runs flat');
  const notes = [];
  if (run.maxWorkers !== undefined && run.maxWorkers !== prefs.maxWorkers) {
    notes.push(run.maxWorkers > prefs.maxWorkers
      ? `Run worker cap ${run.maxWorkers} raised above profile cap ${prefs.maxWorkers} with explicit cap approval (excluding head manager).`
      : `Run worker cap ${run.maxWorkers} narrowed below profile cap ${prefs.maxWorkers} (excluding head manager).`);
  }
  if (prefs.codeReview !== 'platform') notes.push('Independent review requires a fresh, non-author session. Verify session identities before acceptance.');
  const evidence = signals(request.signals,p,now,notes);
  const usage={};
  for(const h of prefs.platforms) usage[h]=pressure(evidence[h]||{},prefs.handoff||settings.defaults.handoff);
  const panel = role === 'design-review';
  const complex = role === 'builder' && ['high','xhigh'].includes(level);
  const rule = p.balanced[panel ? 'reviewer' : role === 'task-manager' ? 'orchestrator' : complex ? 'complexBuilder' : role];
  valid(rule,'Missing role settings');
  const strategy = prefs.strategy==='adaptive' ? p.mode : prefs.strategy;
  const effort = level ?? (strategy==='quality' ? 'high' :
    strategy==='economy' && ['orchestrator','task-manager','learner'].includes(role) ? 'low' : rule.effort);
  if (['reviewer','designer','design-review'].includes(role)) {
    valid(efforts.indexOf(effort) >= efforts.indexOf('high'),'Design and review require at least high effort');
  }
  const adaptive = strategy === 'adaptive';
  const blocked = [];
  const assignments = [];
  const taken = new Set(); // a recommended panel uses a different platform for each reviewer
  for (const target of sized ? chosen ?? Array(request.reviewers).fill(undefined) : panel && prefs.designReview==='all' ? prefs.platforms : [host]) {
    const choices = [];
    const order = [...new Set([...rule.order,...Object.keys(p.models)])];
    if (strategy==='economy') order.sort((a,b)=>Number(b==='helium')-Number(a==='helium'));
    for (const key of order) {
      const {host:h,id,efforts:levels} = p.models[key];
      if (['astra62','sol62','terra61'].includes(key) && (!adaptive || role !== 'orchestrator' || prefer !== key)) continue;
      if (!prefs.platforms.includes(h) || (target && h !== target) || taken.has(h)) continue;
      if (review && prefs.codeReview==='platform' && authors.includes(h)) continue;
      if (review && prefs.codeReview==='model' && authorModels.includes(id)) continue;
      const live = {...evidence[h],...usage[h]};
      if (live.available === false || ['recover','transfer','checkpoint'].includes(live.action)) continue;
      if (!levels.includes(effort) || (live.models && !live.models[id]?.includes(effort))) continue;
      // Stable ties preserve Balanced order. Unknown quota is never treated as measured capacity.
      const rank = (live.quota === 'low' && (adaptive || live.remaining!==null) ? 2 : 0) + (adaptive && key === prefer ? 0 : 1) + (sized && authors.includes(h) ? 4 : 0);
      choices.push({rank,key,h,id,live});
    }
    choices.sort((a,b)=>a.rank-b.rank);
    const best = choices[0];
    if (!best) {
      blocked.push({host:target || 'any',reason:review && prefs.codeReview==='platform' && prefs.platforms.every(h => authors.includes(h))
        ? 'All platforms authored this patch. Independent review blocked.'
        : 'No eligible configured candidate. Check availability, author exclusions and effort.'});
      continue;
    }
    const {key,h,id,live} = best;
    if (sized) taken.add(h);
    assignments.push({role,skill:['orchestrator','task-manager'].includes(role)?'cletus-orchestration-heavy':'agent-'+(panel?'reviewer':role),freshSession:review || panel,
      wave:dispatch.slots ? 1+Math.floor(assignments.length/dispatch.slots) : null,host:h,model:id,effort,quota:live.quota || 'unknown',
      basis:adaptive && key === prefer ? 'verified preference' : 'role order after constraints',
      args:argsFor(h,id,effort)});
    if (live.quota === 'low') notes.push(h+' has low quota. Confirm capacity or defer.');
  }
  return {mode:strategy, usage, dispatch, assignments, blocked, notes,
    verify:'Check availability, permissions, CLI flags and actual model/effort before accepting a handoff.'};
}

if (require.main === module) {
  const [role,...args] = process.argv.slice(2);
  if (role === '--help') {
    console.log('node plan.cjs ROLE [--authors codex,claude] [--host agy] [--level low|medium|high|xhigh] [--signals file.json] [--prefer alias] [--reviewers count] [--panel codex,agy] [--author-models id,id] [--size quick|small|feature|project] [--mode solo|pair|team|full] [--active count] [--max-workers count] [--cap-approved] [--approved | --explicit]\nRoles: '+roles.join(', '));
  } else {
    try {
      const request = {role,run:{}};
      for (let i=0;i<args.length;i++) {
        const flag=args[i];
        if (['--approved','--explicit','--cap-approved'].includes(flag)) {
          const key=flag==='--cap-approved'?'capApproved':flag.slice(2);
          valid(!Object.hasOwn(request.run,key),'Repeated run option');
          request.run[key]=true;
          continue;
        }
        const value=args[++i];
        if (['--mode','--size','--active','--max-workers'].includes(flag)) {
          const key=flag==='--max-workers'?'maxWorkers':flag.slice(2);
          valid(value && !value.startsWith('--') && !Object.hasOwn(request.run,key),'Missing or repeated run option');
          request.run[key]=['--active','--max-workers'].includes(flag)?Number(value):value;
          continue;
        }
        if (flag==='--reviewers') {
          valid(value && request.reviewers === undefined,'Missing or repeated reviewer count');
          request.reviewers=Number(value);
          continue;
        }
        if (flag==='--panel') {
          valid(value && !request.panel,'Missing or repeated panel');
          request.panel=value.split(',');
          continue;
        }
        if (flag==='--author-models') {
          valid(value && !request.authorModels,'Missing or repeated author models');
          request.authorModels=value.split(',');
          continue;
        }
        valid(['--authors','--host','--level','--signals','--prefer'].includes(flag)
          && value && !value.startsWith('--') && !Object.hasOwn(request,flag.slice(2)), 'Invalid or repeated option. See --help.');
        request[flag.slice(2)] = flag === '--authors' ? value.split(',') :
          flag === '--signals' ? JSON.parse(fs.readFileSync(value,'utf8')) : value;
      }
      const result=plan(request);
      console.log(JSON.stringify(result,null,2));
      if (result.blocked.length) process.exitCode=1;
    } catch (e) {
      console.error(e instanceof SyntaxError ? 'Malformed JSON input.' : e.message);
      process.exitCode=2;
    }
  }
}
module.exports = plan;
