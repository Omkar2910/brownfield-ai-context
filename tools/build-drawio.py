#!/usr/bin/env python3
"""Builds presentation/3-one-page/v1-cards.drawio: the one-page architecture as an editable draw.io diagram.

Run: python3 tools/build-drawio.py [--preview out.html]
--preview also writes an HTML page that draws the same boxes, for a quick visual check without draw.io.
"""
import html, os, sys
from xml.sax.saxutils import escape

ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(ROOT, 'presentation', '3-one-page', 'v1-cards.drawio')

INK, MUTED, LINE = '#14213D', '#5B6478', '#D9DEE8'
COL = {  # band: (strong, tint, border)
    'people': ('#6D28D9', '#F3EFFE', '#DDD3FB'),
    'run': ('#0B6BCB', '#FFFFFF', '#C6DDF6'),
    'know': ('#0F8A5F', '#FFFFFF', '#C4E7D6'),
    'src': ('#B45309', '#FFFFFF', '#F1D9B8'),
    'guard': ('#B42318', '#FDECEB', '#F4C7C3'),
}

cells, edges = [], []
def box(id, x, y, w, h, label, fill='#FFFFFF', stroke=LINE, font=INK, size=14, align='left', valign='top', bold=False, dashed=False, arc=8, spacing=12):
    style = (f'rounded=1;whiteSpace=wrap;html=1;arcSize={arc};fillColor={fill};strokeColor={stroke};fontColor={font};fontSize={size};'
             f'fontFamily=Helvetica;align={align};verticalAlign={valign};spacing={spacing};' + ('fontStyle=1;' if bold else '') + ('dashed=1;' if dashed else ''))
    cells.append(dict(id=id, x=x, y=y, w=w, h=h, label=label, style=style, fill=fill, stroke=stroke, font=font, size=size, align=align, valign=valign, dashed=dashed))
def text(id, x, y, w, h, label, size=14, font=INK, align='left'):
    style = f'text;html=1;whiteSpace=wrap;fontSize={size};fontColor={font};fontFamily=Helvetica;align={align};verticalAlign=middle;'
    cells.append(dict(id=id, x=x, y=y, w=w, h=h, label=label, style=style, fill=None, stroke=None, font=font, size=size, align=align, valign='middle', dashed=False))
def edge(id, src, dst, label=''):
    edges.append(dict(id=id, src=src, dst=dst, label=label))
def card(title, body, color):
    return f'<b style="color:{color};font-size:15px">{escape(title)}</b><br><span style="color:#2B3550">{body}</span>'
def label_box(id, y, h, kicker, title, note, color):
    box(id, 40, y, 210, h, f'<span style="font-size:11px;opacity:0.85">{kicker.upper()}</span><br><b style="font-size:20px">{title}</b><br><span style="font-size:12px">{note}</span>',
        fill=color, stroke=color, font='#FFFFFF', valign='middle', arc=6)

# ---------------------------------------------------------------- title
text('title', 40, 24, 1300, 44, '<b style="font-size:32px"><span style="color:#0B6BCB">ctx kit</span> · AI context for our existing codebases</b>', size=32)
text('subtitle', 40, 68, 1300, 26, 'Gives coding agents verified knowledge of how our system works, keeps it in step with the code, and keeps people in charge.', size=16, font=MUTED)
text('badge', 1380, 30, 500, 60, '<b>Architecture · what exists today · kit 2.9.1</b><br>Plain files in git · one Node script · no server, no database, no vector store', size=13, font=MUTED, align='right')

# ---------------------------------------------------------------- people
y, h = 110, 120
label_box('people', y, h, 'People', 'Who uses it', 'People decide; agents do the reading and writing.', COL['people'][0])
c = COL['people']
for i, (t, b) in enumerate([
    ('Coding agents in the IDE', '<b>GitHub Copilot</b> (VS Code) · <b>Claude Code</b> · <b>Codex</b>. The same skills, agents and hooks are installed for each tool, in the folder that tool reads.'),
    ('Developer', 'Asks in plain language ("start story 5021", "what\'s next?"), reviews plans and changes, then commits, pushes and raises the pull request.'),
    ('Page owners', 'The engineers who know an area review the pages agents draft. A page counts as verified only after its owner confirms it.'),
    ('Tech lead / reviewer', 'Approves plans and pull requests. The kit reports findings with their source; it never approves anything.')]):
    box(f'p{i}', 266 + i * 405, y, 390, h, card(t, b, INK), fill=c[1], stroke=c[2])
text('a1', 266, y + h + 4, 900, 22, '▼ Agents run the skills; hooks fire automatically in every chat', size=13, font=MUTED)

# ---------------------------------------------------------------- runtime
y, h = 256, 240
label_box('run', y, h, 'Runtime', 'What the agents run', 'Lives in the home repo; installed once per tool.', COL['run'][0])
c = COL['run']
chip = lambda names: ' '.join(f'<code style="background:#F5F7FB;border:1px solid #D9DEE8;border-radius:4px;padding:1px 4px;white-space:nowrap">{n}</code>' for n in names)
box('skills', 266, y, 500, h, card('14 skills (commands, all named /ctx-…)',
    '<br><b style="font-size:11px;color:#5B6478">SET UP AND BUILD CONTEXT</b><br>' + chip(['ctx-setup', 'ctx-create', 'ctx-deep', 'ctx-update', 'ctx-learn', 'ctx-assess', 'ctx-external']) +
    '<br><b style="font-size:11px;color:#5B6478">DAILY WORK</b><br>' + chip(['ctx-story-start', 'ctx-story-finish', 'ctx-bug-start', 'ctx-pr-review', 'ctx-onboard']) +
    '<br><b style="font-size:11px;color:#5B6478">ACROSS REPOS</b><br>' + chip(['ctx-product', 'ctx-cross-repo-story']), c[0]), stroke=c[2])
box('agents', 781, y, 330, h, card('2 agents', '<br>• <b>ctx-design-reviewer:</b> reviews a plan with fresh eyes, with no memory of the chat that wrote it.<br><br>• <b>ctx-steward:</b> keeps context pages current; may edit context files only.', c[0]), stroke=c[2])
box('hooks', 1126, y, 360, h, card('4 hooks (automatic)', '<br>• <b>Chat start:</b> context health, the next setup step, files waiting.<br>• <b>After each edit:</b> flags pages that describe the changed code.<br>• <b>Before finishing:</b> one context check of the edited files.<br>• <b>Guard:</b> stops the steward editing code or organisation rules.', c[0]), stroke=c[2])
box('tools', 1501, y, 379, h, card('context-tools (one Node file, no dependencies)', 'The deterministic engine every skill, hook and check calls.<br><br>' + chip(['pages-for', 'check', 'names', 'schemas', 'external', 'conventions', 'next', 'doctor', 'readiness', 'mcp']) +
    '<br><br><span style="font-size:12px;color:#5B6478">pages-for returns exactly the pages for the files being changed; mcp serves it to agents as a local MCP server.</span>', c[0]), stroke=c[2])
text('a2', 266, y + h + 4, 900, 22, '▼ Agents read only the pages for the files they change, never whole folders', size=13, font=MUTED)

# ---------------------------------------------------------------- knowledge
y, h = 522, 230
label_box('know', y, h, 'Knowledge', 'The knowledge', 'Markdown in git: reviewed in pull requests, versioned with the code.', COL['know'][0])
c = COL['know']
box('home', 266, y, 802, h, '<b style="color:#0F8A5F">Home repo: &lt;product&gt;-context</b> <span style="color:#5B6478;font-size:12px">· one per product · knowledge across repos</span>', fill='#FFFFFF', stroke='#7CC4A3', dashed=True, arc=4)
for i, (t, b) in enumerate([
    ('Catalogue and system map', '<code>catalog.json</code>: the repos, who calls whom, which repo owns which database schema, the outside services we use.'),
    ('Product flows', 'The contract between repos for each feature: endpoints, events, fields, under 60 lines. The detail lives in each repo.'),
    ('Shared rules and outside context', 'Platform rules, shared schemas, and context packs for services we call but don\'t own, kept with the original files they came from.')]):
    box(f'h{i}', 278 + i * 262, y + 40, 252, h - 52, card(t, b, c[0]), stroke=c[2])
box('repo', 1078, y, 802, h, '<b style="color:#0F8A5F">Each service or UI repo</b> <span style="color:#5B6478;font-size:12px">· knowledge about that code</span>', fill='#FFFFFF', stroke='#7CC4A3', dashed=True, arc=4)
for i, (t, b) in enumerate([
    ('Always read', '<code>AGENTS.md</code> and rule files: the build and test commands, the rules, and an index of where to look. Kept small.'),
    ('Read when relevant', 'Architecture, known traps, area pages, API and data pages. Each page names the code it describes, in backticks.'),
    ('Specs and history', 'One schema export per database schema, OpenSpec specs and change plans, story packs. Optional: a Graphify code map.')]):
    box(f'r{i}', 1090 + i * 262, y + 40, 252, h - 52, card(t, b, c[0]), stroke=c[2])
text('a3', 266, y + h + 4, 900, 22, '▲ Built from these sources, and kept true by these checks', size=13, font=MUTED)

# ---------------------------------------------------------------- inputs and checks
y, h = 778, 200
label_box('src', y, h, 'Inputs and checks', 'Sources and guards', 'What feeds the pages, and the checks that run with no agent at all.', COL['src'][0])
c = COL['src']
for i, (t, b) in enumerate([
    ('Code and git history', 'Agents read the code to draft pages; the checks compare every page with the code.'),
    ('Work items', 'Stories and bugs from Azure DevOps through a connector, or pasted in. Branch and pull request names follow the team\'s convention.'),
    ('Database schemas', 'A person runs a read-only export on dev or QA. <b>Agents never connect to a database.</b>'),
    ('Outside context files', 'Any file, any format, dropped into <code>external/&lt;name&gt;/sources/</code>. Kept as it came; checked for secrets.')]):
    box(f's{i}', 266 + i * 324, y, 312, h, card(t, b, c[0]), stroke=c[2])
g = COL['guard']
box('checks', 1562, y, 318, h, card('Checks without an agent', '• <b>Commit check</b> (git hook): a page names code that no longer exists, a migration without a new schema export, a schema changed by a repo that doesn\'t own it.<br>• <b>Pull request check</b> (CI) and naming check.', g[0]), fill=g[1], stroke=g[2])

# ---------------------------------------------------------------- story flow
y = 1004
box('flow', 40, y, 1840, 196, '<b style="font-size:16px">A story through the kit</b>', fill='#F5F7FB', stroke=LINE, arc=4)
text('legend', 1380, y + 6, 490, 24, 'purple = a person · blue = an agent · red = automatic checks', size=12, font=MUTED, align='right')
steps = [('a', '/ctx-story-start', 'Reads the work item, offers related stories, finds the code in every repo, reads only the relevant pages.'),
         ('a', 'Plan', 'One OpenSpec change per repo that changes, ordered producers first.'),
         ('a', 'Design review', 'ctx-design-reviewer checks the plan with fresh eyes before any code.'),
         ('p', 'Approve, then build', 'The developer approves; the agent builds. Hooks flag pages the edits affect.'),
         ('a', '/ctx-story-finish', 'Tests per acceptance check, pages updated, pull request text written.'),
         ('a', '/ctx-pr-review', 'In a fresh chat: findings with severity and the rule each comes from.'),
         ('p', 'Commit and PR', 'The developer commits, pushes and raises the pull request.'),
         ('c', 'Checks, then approval', 'Commit and pull request checks run; a person approves the merge.')]
sc = {'a': '#0B6BCB', 'p': '#6D28D9', 'c': '#B42318'}
for i, (k, t, b) in enumerate(steps):
    box(f'st{i}', 56 + i * 228, y + 40, 200, 140, f'<b style="color:{sc[k]}">{i + 1}.</b> <b>{escape(t)}</b><br><span style="font-size:12px;color:#3A4560">{b}</span>', size=13)
    if i: edge(f'e{i}', f'st{i - 1}', f'st{i}')

# ---------------------------------------------------------------- rules
for i, (t, b) in enumerate([('People in charge:', 'agents never push, raise pull requests or approve. Every page and every merge is reviewed by a person.'),
                            ('No production access:', 'agents never connect to a database; schemas come from read-only exports on dev or QA.'),
                            ('Stays true:', 'a change that breaks what a page says fails the commit and pull request checks.')]):
    box(f'rule{i}', 40 + i * 620, 1216, 600, 56, f'<b style="color:#FFD479">{t}</b> {b}', fill=INK, stroke=INK, font='#FFFFFF', size=13, valign='middle')

# ---------------------------------------------------------------- write
def cell_xml(c):
    return (f'<mxCell id="{c["id"]}" value="{html.escape(c["label"], quote=True)}" style="{c["style"]}" vertex="1" parent="1">'
            f'<mxGeometry x="{c["x"]}" y="{c["y"]}" width="{c["w"]}" height="{c["h"]}" as="geometry"/></mxCell>')
def edge_xml(e):
    return (f'<mxCell id="{e["id"]}" value="" style="endArrow=block;endFill=1;html=1;strokeColor=#9AA3B5;strokeWidth=2;" edge="1" parent="1" source="{e["src"]}" target="{e["dst"]}">'
            f'<mxGeometry relative="1" as="geometry"/></mxCell>')
xml = ('<mxfile host="app.diagrams.net" agent="ctx kit build-drawio.py">'
       '<diagram id="ctx-kit-architecture" name="ctx kit architecture">'
       '<mxGraphModel dx="1920" dy="1300" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1920" pageHeight="1300" math="0" shadow="0">'
       '<root><mxCell id="0"/><mxCell id="1" parent="0"/>' + ''.join(cell_xml(c) for c in cells) + ''.join(edge_xml(e) for e in edges) +
       '</root></mxGraphModel></diagram></mxfile>\n')
open(OUT, 'w').write(xml)
print('wrote', os.path.relpath(OUT, ROOT), len(cells), 'shapes,', len(edges), 'arrows')

if '--preview' in sys.argv:
    p = sys.argv[sys.argv.index('--preview') + 1]
    divs = []
    for c in cells:
        border = 'none' if not c['stroke'] else f'1.5px {"dashed" if c["dashed"] else "solid"} {c["stroke"]}'
        divs.append(f'<div style="position:absolute;left:{c["x"]}px;top:{c["y"]}px;width:{c["w"]}px;height:{c["h"]}px;box-sizing:border-box;'
                    f'background:{c["fill"] or "transparent"};border:{border};border-radius:10px;color:{c["font"]};font-size:{c["size"]}px;'
                    f'padding:{0 if c["fill"] is None else 12}px;text-align:{c["align"]};display:flex;flex-direction:column;justify-content:{ {"top": "flex-start", "middle": "center"}[c["valign"]] };'
                    f'font-family:Helvetica,Arial,sans-serif;line-height:1.3;overflow:hidden"><div>{c["label"]}</div></div>')
    open(p, 'w').write('<!doctype html><html><body style="margin:0;width:1920px;height:1300px;position:relative;background:#fff">' + ''.join(divs) + '</body></html>')
    print('preview', p)
