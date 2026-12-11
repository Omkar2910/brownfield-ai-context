const { chromium } = require('playwright');
const fs=require('fs'); const OUT=process.argv[2]; const S='/tmp/vid/src/';
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const MAX=118;
const fmt=(t,kind)=>t.replace(/^\s*\n/,'').replace(/\s+$/,'').split('\n').slice(0,19).map((l,i)=>{
  let x=l.length>MAX?l.slice(0,MAX-1)+'…':l; x=esc(x);
  if(kind==='md'){ if(/^#/.test(l)) x=`<b style="color:#0B5CAD">${x}</b>`; else if(/^---|^[a-z]+:/.test(l)) x=`<span style="color:#7A8BA3">${x}</span>`; else x=x.replace(/`([^`]+)`/g,'<span style="color:#9A3D00">`$1`</span>').replace(/\*\*([^*]+)\*\*/g,'<b>**$1**</b>'); }
  if(kind==='json') x=x.replace(/(&quot;|")([^"]+)(")(\s*:)/g,'<span style="color:#0B5CAD">"$2"</span>$4').replace(/: (".*?")/g,': <span style="color:#1B7F3B">$1</span>');
  if(kind==='term'){ if(/FAILED|Caused by|Error/.test(l)) x=`<span style="color:#FF8A80">${x}</span>`; else if(/PASSED|0 error/.test(l)) x=`<span style="color:#7FD99A">${x}</span>`; else if(/^#|^>|^Context/.test(l)) x=`<span style="color:#5FA8F5">${x}</span>`; }
  return `<div class="ln"><span class="no">${i+1}</span><span>${x||'&nbsp;'}</span></div>`;}).join('');
const css=`*{box-sizing:border-box;margin:0;padding:0}body{width:1920px;height:1080px;background:#fff;font-family:Inter,sans-serif;color:#0B1F3A;position:relative;overflow:hidden}
.bar{position:absolute;left:0;top:0;width:16px;height:1080px;background:#0B5CAD}
.kick{font-size:24px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#0B5CAD}
h2{font-family:'Inter Display',Inter;font-size:50px;font-weight:700;margin:10px 0 8px}
.sub{font-size:26px;color:#3A4A62}
.win{position:absolute;left:120px;right:120px;top:250px;bottom:110px;border:2px solid #D6E4F5;border-radius:16px;overflow:hidden;box-shadow:0 10px 40px rgba(11,92,173,.10)}
.tab{height:56px;background:#F4F8FD;border-bottom:2px solid #D6E4F5;display:flex;align-items:center;padding:0 22px;gap:12px;font-family:'JetBrains Mono',monospace;font-size:22px;color:#0B1F3A}
.dot{width:14px;height:14px;border-radius:50%;background:#C9D6E8}
.tab .name{margin-left:16px;padding:6px 16px;background:#fff;border:2px solid #D6E4F5;border-bottom:3px solid #0B5CAD;border-radius:8px 8px 0 0}
.code{padding:18px 0;font-family:'JetBrains Mono',monospace;font-size:21px;line-height:1.5;white-space:pre}
.dark .code{background:#0E1B2E;color:#E6EEF8;height:100%}
.ln{display:flex}.no{width:70px;text-align:right;padding-right:22px;color:#A9B6C8;flex:none}
.foot{position:absolute;left:120px;right:120px;bottom:40px;display:flex;justify-content:space-between;font-size:20px;color:#6B7A90}`;
const page=(kick,title,sub,file,body,dark,src)=>`<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="bar"></div>
<div style="position:absolute;left:120px;top:70px;right:120px"><div class="kick">${kick}</div><h2>${title}</h2><div class="sub">${sub}</div></div>
<div class="win ${dark?'dark':''}"><div class="tab"><span class="dot"></span><span class="dot"></span><span class="dot"></span><span class="name">${esc(file)}</span></div><div class="code">${body}</div></div>
<div class="foot"><span>ctx kit 3.0 · sample file</span><span>${src}</span></div></body></html>`;
const R=f=>fs.readFileSync(S+f,'utf8');
const FIN='Real excerpt: Apache Fineract test run, Dec 2026';
const items=[
 ['sample-01-agents-md','Created by ctx-context','AGENTS.md','The repo map: what it is, commands, rules for every change','AGENTS.md',fmt(R('agents.txt'),'md'),0,FIN],
 ['sample-02-rule-file','Created by ctx-context','Rule file','Loads only when the agent edits a matching file (paths at the top)','.claude/rules/api-resources.md',fmt(R('rule.txt'),'md'),0,FIN],
 ['sample-03-known-traps','Created by ctx-context','Known traps page','Code that looks wrong but is deliberate, with the reason','docs/context/known-traps.md',fmt(R('traps.txt'),'md'),0,FIN],
 ['sample-04-pattern-page','Created by ctx-context','Pattern page','How this repo does a common change, with a real example to copy','docs/context/patterns/write-endpoint.md',fmt(R('pattern.txt'),'md'),0,FIN],
 ['sample-05-workflow-json','Set by your team','workflow.json','How the agents run stories for this team (explanation lines hidden)','.ai-kit/workflow.json',fmt(R('workflow.txt'),'json'),0,'Kit 3.0 defaults, as installed in the test'],
 ['sample-06-conventions-json','Set by your team','conventions.json','Branch and PR title naming, set here for a Jira project','.ai-kit/conventions.json',fmt(R('conventions.txt'),'json'),0,FIN],
 ['sample-07-check-readiness','Run by hooks, CI and you','check and readiness','The script checks every context line still points at real code','Terminal',fmt(R('checks.txt'),'term'),1,FIN],
 ['sample-08-failing-test','Bug path, step 1','Reproduce first','ctx-dev writes a test that fails for the reported reason before any fix','Terminal · ./gradlew :fineract-loan:test',fmt(R('failing2.txt'),'term'),1,FIN+' (story S1)'],
 ['sample-09-story-plan','Story path','Story pack: plan.md','The plan the person approves, saved so any chat can resume the story','docs/stories/WEB-1598/plan.md',fmt(R('plan.txt'),'md'),0,'Real excerpt: Mifos web-app test run, Dec 2026 (story S5)'],
 ['sample-11-pr-text','Finish','Pull request text','Title from conventions.json, cause, what changed, tests and context updates','PR description',fmt(R('pr.txt'),'md'),0,FIN+' (story S1)'],
];
// review table sample
const rv=JSON.parse(R('review.json'));
const rvBody=`<div style="padding:10px 30px;white-space:normal;font-family:Inter;font-size:21px"><table style="width:100%;border-collapse:collapse">
<tr style="color:#0B5CAD;text-align:left;font-size:19px;text-transform:uppercase;letter-spacing:.06em"><th style="padding:10px 0;width:50px">#</th><th>Finding</th><th style="width:170px">Action</th></tr>
${rv.map(r=>{let t=r[1].replace(/`|\*\*/g,'');t=t.length>118?t.slice(0,117)+'…':t;return `<tr style="border-top:2px solid #E3EAF3"><td style="padding:9px 0;font-weight:700">${r[0]}</td><td style="padding:12px 20px 12px 0">${esc(t)}</td><td><span style="display:inline-block;border:2px solid ${r[3]==='fix'?'#0B5CAD':'#C9D6E8'};color:${r[3]==='fix'?'#0B5CAD':'#6B7A90'};border-radius:999px;padding:3px 14px;font-weight:600;white-space:nowrap">${r[3]}</span></td></tr>`}).join('')}</table></div>`;
items.push(['sample-10-review','Review','Review findings','ctx-reviewer checks the change against the repo\'s own rules. You pick what to fix.','Review · FINERACT-3404',rvBody,0,FIN+' (story S1)']);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
for(const it of items){await p.setContent(page(it[1],it[2],it[3],it[4],it[5],it[6],it[7]));await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`${OUT}/${it[0]}.png`});console.log(it[0]);}
await b.close();})();
