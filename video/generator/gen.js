const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const css = `
*{box-sizing:border-box;margin:0;padding:0}
body{width:1920px;height:1080px;background:#fff;font-family:Inter,sans-serif;color:#0B1F3A;position:relative;overflow:hidden}
.bar{position:absolute;left:0;top:0;width:16px;height:1080px;background:#0B5CAD}
.foot{position:absolute;left:120px;right:120px;bottom:56px;display:flex;justify-content:space-between;font-size:22px;color:#6B7A90;border-top:2px solid #E3EAF3;padding-top:20px}
.wrap{position:absolute;left:120px;right:120px;top:110px;bottom:140px}
.kick{font-size:26px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#0B5CAD;margin-bottom:18px}
h1{font-family:'Inter Display',Inter;font-size:76px;font-weight:700;line-height:1.08;letter-spacing:-.01em}
h2{font-family:'Inter Display',Inter;font-size:60px;font-weight:700;line-height:1.1;margin-bottom:56px}
p.lead{font-size:34px;line-height:1.45;color:#3A4A62;max-width:1400px}
code,.mono{font-family:'JetBrains Mono',monospace}
.card{background:#F4F8FD;border:2px solid #D6E4F5;border-radius:20px;padding:40px}
.card h3{font-size:36px;font-weight:700;margin-bottom:16px}
.card p{font-size:27px;line-height:1.45;color:#3A4A62}
.num{width:64px;height:64px;border-radius:50%;background:#0B5CAD;color:#fff;font-size:32px;font-weight:700;display:flex;align-items:center;justify-content:center;flex:none}
.chip{display:inline-block;background:#fff;border:2px solid #0B5CAD;color:#0B5CAD;border-radius:999px;padding:8px 22px;font-size:24px;font-weight:600;margin:0 10px 10px 0}
.term{background:#0E1B2E;color:#E6EEF8;border-radius:14px;padding:22px 28px;font-family:'JetBrains Mono',monospace;font-size:26px;margin-top:14px}
.term .p{color:#5FA8F5}
.you{background:#0B5CAD;color:#fff;border-color:#0B5CAD}
.you p,.you h3{color:#fff}
`;
const foot = (l) => `<div class="foot"><span>ctx kit 3.0</span><span>${l||''}</span></div>`;
const page = (body, f) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="bar"></div>${body}${foot(f)}</body></html>`;
const slides = {};

slides['01-title'] = page(`<div class="wrap" style="display:flex;flex-direction:column;justify-content:center">
<div class="kick">AI context kit</div>
<h1 style="font-size:150px;color:#0B5CAD;margin-bottom:30px">ctx kit</h1>
<p class="lead" style="font-size:44px;color:#0B1F3A;font-weight:500">Shared context for AI coding agents<br>in large, older codebases</p>
<div style="margin-top:60px"><span class="chip">GitHub Copilot</span><span class="chip">Claude Code</span><span class="chip">Codex</span></div></div>`, 'Segment 1');

slides['02-what-it-does'] = page(`<div class="wrap"><div class="kick">What it does</div><h2>One install, three things</h2>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:40px">
<div class="card"><div class="num">1</div><h3 style="margin-top:28px">Context in git</h3><p><code>AGENTS.md</code>, rule files and short pages under <code>docs/context</code>. Every agent reads the same map.</p></div>
<div class="card"><div class="num">2</div><h3 style="margin-top:28px">Hooks keep it true</h3><p>After edits and at each commit, a script checks the pages still match the code.</p></div>
<div class="card"><div class="num">3</div><h3 style="margin-top:28px">Agents: ticket to PR</h3><p>Agents find the code, plan, build test-first, review and write the PR text. You approve each step.</p></div>
</div></div>`, 'Segment 2');

// architecture
const box=(x,y,w,h,title,sub,cls='')=>`<div class="card ${cls}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;padding:22px 26px"><h3 style="font-size:28px;margin-bottom:8px" class="${title.startsWith('ctx')?'mono':''}">${title}</h3><p style="font-size:21px;line-height:1.35">${sub}</p></div>`;
slides['03-architecture'] = page(`<div class="wrap" style="top:70px"><div class="kick">Architecture</div><h2 style="font-size:50px;margin-bottom:0">Agents share one set of context, kept in git</h2>
<div style="position:absolute;left:0;top:150px;width:1680px;height:720px">
<svg width="1680" height="720" style="position:absolute;left:0;top:0">
<defs><marker id="a" markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto"><path d="M0,0 L12,6 L0,12 z" fill="#0B5CAD"/></marker></defs>
<g stroke="#0B5CAD" stroke-width="3" fill="none" marker-end="url(#a)">
<path d="M840 118 L840 148"/>
<path d="M760 250 L560 250"/>
<path d="M560 420 L760 420"/>
<path d="M1100 440 L1158 440"/>
<path d="M1100 400 L1158 270"/>
<path d="M1420 520 L1420 558"/>
</g>
<g stroke="#9FB8D6" stroke-width="3" fill="none" stroke-dasharray="8 8"><path d="M280 520 L280 588"/></g>
</svg>
${box(560,0,560,118,'You','Pick the mode, approve the plan and branch. You commit and push.','you')}
<div style="position:absolute;left:0;top:150px;width:560px;height:370px;border:3px solid #0B5CAD;border-radius:22px;padding:24px 26px;background:#fff">
<div class="kick" style="font-size:20px;margin-bottom:14px">In the repo, in git</div>
<p style="font-size:24px;line-height:1.7"><code>AGENTS.md</code> repo map<br><code>rule files</code> per file type<br><code>docs/context/</code> pages<br><code>workflow.json</code> team choices<br><code>conventions.json</code> naming<br><code>docs/stories/</code> story packs</p></div>
${box(760,150,340,200,'ctx-context','Creates and maintains the context. Edits context files only.')}
${box(760,370,340,200,'ctx-dev','Runs a story or bug: questions, plan, tests first, build, finish.')}
${box(1160,150,520,150,'Helpers','ctx-researcher (per repo)<br>ctx-ui-mapper (screen designs)')}
${box(1160,330,520,190,'Reviewers','ctx-plan-reviewer: the plan<br>ctx-reviewer: the code<br>ctx-security: security')}
${box(1160,560,520,150,'Pull request','Title, description, tests and review notes, ready to push.')}
${box(0,590,560,130,'context-tools.cjs + hooks','check, readiness, doctor, find. Keeps pages true to the code.')}
</div></div>`, 'Segment 3 · kit 3.0 (3.1 may merge the reviewers)');

slides['04-setup'] = page(`<div class="wrap"><div class="kick">Setup</div><h2>Three steps, about five minutes</h2>
<div style="display:flex;flex-direction:column;gap:34px">
<div style="display:flex;gap:30px;align-items:flex-start"><div class="num">1</div><div style="flex:1"><h3 style="font-size:36px">Install into your repo</h3><div class="term"><span class="p">$</span> node brownfield-ai-context/kit/install.mjs &lt;your-repo&gt;</div></div></div>
<div style="display:flex;gap:30px;align-items:flex-start"><div class="num">2</div><div style="flex:1"><h3 style="font-size:36px">Check it</h3><div class="term"><span class="p">$</span> node .ai-kit/context-tools.cjs doctor</div></div></div>
<div style="display:flex;gap:30px;align-items:flex-start"><div class="num">3</div><div style="flex:1"><h3 style="font-size:36px">Set your team's choices in <code>.ai-kit/workflow.json</code></h3><p class="lead" style="font-size:28px;margin-top:10px">How to ask questions, plan (light, TDD, OpenSpec) and branch. Or leave them on <code>ask</code>.</p></div></div>
</div></div>`, 'Segment 4');

const flow=(steps)=>`<div style="display:flex;align-items:stretch;gap:0">${steps.map((s,i)=>`${i?'<div style="flex:none;width:46px;display:flex;align-items:center;justify-content:center;font-size:40px;color:#0B5CAD">&#8594;</div>':''}<div class="card ${s[2]||''}" style="flex:1;padding:28px 24px"><h3 style="font-size:29px">${s[0]}</h3><p style="font-size:22px">${s[1]}</p></div>`).join('')}</div>`;
slides['05-context-creation'] = page(`<div class="wrap"><div class="kick">Context creation</div><h2>ctx-context writes the map once, then keeps it current</h2>
${flow([['Reads the code','Build files, folders, entry points, tests and history.'],['Asks you','Only what the code can\'t tell it.'],['Writes the pages','AGENTS.md, rule files, architecture, known traps, patterns.'],['Checks','<code>check</code> finds broken links to code. <code>readiness</code> shows what is covered.'],['You review','Read the diff and commit it, like code.','you']])}
<div class="term" style="margin-top:60px;width:1100px">&gt; Use the ctx-context agent to set up context for this repo</div></div>`, 'Segment 5');

slides['06-story-flow'] = page(`<div class="wrap"><div class="kick">Story flow</div><h2>From ticket to pull request with ctx-dev</h2>
${flow([['Find and ask','Finds the code, asks a few questions.'],['Plan or failing test','Story: a plan, checked by a reviewer. Bug: a failing test.'],['You approve','The plan, the mode and the branch.','you'],['Build test-first','Writes the tests, then the code, and runs them.'],['Review','Code and security reviews. You pick what to fix.'],['Finish','PR title and text. You commit and push.','you']])}
<div style="margin-top:56px;display:flex;gap:60px;align-items:center"><div class="term" style="margin:0;width:900px">&gt; Use the ctx-dev agent to fix bug 1562</div><div><span style="font-size:24px;color:#6B7A90;margin-right:14px">Modes:</span><span class="chip">light</span><span class="chip">TDD</span><span class="chip">OpenSpec</span></div></div></div>`, 'Segment 6');

const rows=[['S1','Java · bug','Delinquency range crash','5 / 5'],['S2','Java · bug','Share lock-in rule','4 / 4'],['S3','Java · security story','Bulk import permissions','10 / 10*'],['S4','Angular · bug','Close Center reasons','2 / 2'],['S5','Angular · UI story','Search after 3 characters','3 / 4**']];
slides['07-scorecard'] = page(`<div class="wrap"><div class="kick">Tested on real open-source code</div><h2>5 stories, scored against the merged fix</h2>
<table style="width:100%;border-collapse:collapse;font-size:30px">
<tr style="text-align:left;color:#0B5CAD;font-size:24px;text-transform:uppercase;letter-spacing:.08em"><th style="padding:14px 0">Story</th><th>Type</th><th>Change</th><th>Same files as merged fix</th><th>Merged fix's tests pass</th></tr>
${rows.map(r=>`<tr style="border-top:2px solid #E3EAF3"><td style="padding:22px 0;font-weight:700">${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td style="color:#0B5CAD;font-weight:700">Yes</td><td style="font-weight:700">${r[3]}</td></tr>`).join('')}
</table>
<p style="font-size:21px;color:#6B7A90;margin-top:26px">Apache Fineract and Mifos web-app, kit 3.0, Dec 2026. * after renaming one error code the person chose. ** upstream specs needed later commits; 3 of 4 after aliasing.</p></div>`, 'Segment 7');

slides['08-end'] = page(`<div class="wrap" style="display:flex;flex-direction:column;justify-content:center;align-items:flex-start">
<h1 style="font-size:110px;color:#0B5CAD;margin-bottom:40px">Start with one story<br>this week.</h1>
<p class="lead">Install, create context, then hand ctx-dev a small bug.</p>
<p class="mono" style="font-size:30px;margin-top:50px;color:#0B1F3A">github.com/Omkar2910/brownfield-ai-context</p></div>`, 'Segment 7 · end card');

const cards = [
 ['file','AGENTS.md','The repo map every agent reads first','Build and test commands, how the code is laid out, the rules that matter, and where to look for each kind of change.','Read at the start of every chat, by every tool.'],
 ['folder','.claude/rules/  ·  .github/instructions/','Rules for one kind of file','Short rules that load only when the agent touches matching files, for example resolvers, API resources or translations.','Loaded automatically by file path.'],
 ['folder','docs/context/','Short pages about the code','Architecture, known traps, patterns, and the design system for UI repos. Each line points at real code, so it can be checked.','Read when the work touches that area.'],
 ['file','.ai-kit/workflow.json','Your team\'s choices','How to ask questions, planning mode (light, TDD, OpenSpec), branching, review, and the team\'s own security commands.','Read by ctx-dev before every story.'],
 ['file','.ai-kit/conventions.json','Naming rules','Branch names and PR titles per work type, built from the ticket number and summary.','Used when a branch or PR title is made.'],
 ['script','.ai-kit/context-tools.cjs','The referee script','check, readiness, doctor, status, find, pages-for, conventions. No AI inside: plain checks anyone can run.','Run by hooks, agents, CI and you.'],
 ['hooks','.githooks/  +  agent hooks','Keep the context true','After an edit, the agent is told which context lines name that file. A commit is stopped if a context line points at a file that is gone.','Run automatically.'],
 ['folder','docs/stories/<id>/','The story pack','The questions, answers, context read and plan for one story, so any new chat can resume it.','Written by ctx-dev during a story.'],
 ['agent','ctx-context','Creates and maintains the context','Creates, updates, audits and prunes AGENTS.md, rule files and docs/context. Edits context files only, never app code.','"Use ctx-context to set up context for this repo."'],
 ['agent','ctx-dev','One entry point for stories and bugs','Pulls the work, asks how to deliver it, sizes it, asks questions, plans, builds tests first, runs the reviews and writes the PR text.','"Use ctx-dev to start story 48213" or "fix bug 51002".'],
 ['agent','ctx-researcher','Research for one repo','Read-only. Finds where the story starts, the files it touches, the context for them and the risks. One per repo, in parallel.','Started by ctx-dev for a story.'],
 ['agent','ctx-plan-reviewer','Fresh eyes on the plan','Checks the plan against the code and context before any code is written. In our test it caught the only blocker.','Started by ctx-dev after the plan.'],
 ['agent','ctx-reviewer','Fresh eyes on the code','Reviews the branch against the repo\'s own rules and pages, with a test for each change in behaviour. Read-only.','Started by ctx-dev before finish, or on any PR.'],
 ['agent','ctx-security','Security review','Runs the team\'s own security tools, then checks access, input handling, secrets and data rules on the changed files.','Runs beside ctx-reviewer.'],
 ['agent','ctx-ui-mapper','Design to code','Reads a screen design (a design tool, an HTML export or a screenshot) and maps it to the repo\'s own components, tokens and text keys.','Started by ctx-dev for UI stories.'],
];
cards.forEach((c,i)=>{
 const n=String(i+1).padStart(2,'0');
 const name='card-'+n+'-'+c[1].replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase();
 slides[name]=page(`<div class="wrap" style="display:flex;flex-direction:column;justify-content:center">
<div class="kick">${c[0]}</div>
<h1 class="mono" style="font-family:'JetBrains Mono',monospace;font-size:78px;color:#0B5CAD;font-weight:700;margin-bottom:30px">${c[1].replace(/</g,'&lt;')}</h1>
<p style="font-size:52px;font-weight:700;margin-bottom:34px">${c[2]}</p>
<p class="lead" style="font-size:36px;max-width:1500px">${c[3]}</p>
<div class="card" style="margin-top:50px;padding:26px 34px;display:inline-block;align-self:flex-start"><p style="font-size:28px"><b style="color:#0B5CAD">When: </b>${c[4]}</p></div></div>`, c[0]==='agent' && ['ctx-plan-reviewer','ctx-security','ctx-researcher','ctx-ui-mapper'].includes(c[1]) ? 'kit 3.0 · 3.1 may fold or make optional' : 'File card');
});

(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 for (const [k,h] of Object.entries(slides)){ await p.setContent(h,{waitUntil:'load'}); await p.evaluate(()=>document.fonts.ready); await p.screenshot({path:`${OUT}/${k}.png`}); console.log(k);}
 await b.close();
})();
