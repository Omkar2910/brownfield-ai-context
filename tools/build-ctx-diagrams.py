#!/usr/bin/env python3
"""Builds the ctx kit diagrams: one idea per diagram, minimal text.

Each diagram is one model that renders two ways, so they always match:
  presentation/4-diagrams/<v>/NN-name.png             an image (via Playwright), 1600x900 at 2x
  presentation/4-diagrams/<v>/ctx-kit-diagrams-<v>.drawio  one draw.io page per diagram, editable
v1: five diagrams, minimal. v2: nine diagrams, more detail.

Run: python3 tools/build-ctx-diagrams.py
"""
import html, json, os, subprocess, sys, tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
W, H = 1600, 900
INK, MUTED, EDGE = '#1F2937', '#6B7280', '#94A3B8'
KIND = {  # border, fill, title colour
    'person': ('#7C3AED', '#F5F3FF', '#5B21B6'),
    'agent': ('#2563EB', '#EFF6FF', '#1E40AF'),
    'kit': ('#0F766E', '#F0FDFA', '#115E59'),
    'know': ('#15803D', '#F0FDF4', '#166534'),
    'source': ('#B45309', '#FFFBEB', '#92400E'),
    'check': ('#B91C1C', '#FEF2F2', '#991B1B'),
    'plain': ('#CBD5E1', '#FFFFFF', INK),
    'note': ('#1F2937', '#1F2937', '#FFFFFF'),
}

class D:
    def __init__(self, slug, title, subtitle):
        self.slug, self.title, self.subtitle = slug, title, subtitle
        self.groups, self.nodes, self.edges, self.texts = [], {}, [], []
    def group(self, id, x, y, w, h, label, kind='plain', dashed=False):
        self.groups.append(dict(id=id, x=x, y=y, w=w, h=h, label=label, kind=kind, dashed=dashed))
        self.nodes[id] = dict(id=id, x=x, y=y, w=w, h=h)
    def node(self, id, x, y, w, h, title, sub='', kind='plain', mono=False, align='center'):
        self.nodes[id] = dict(id=id, x=x, y=y, w=w, h=h, title=title, sub=sub, kind=kind, mono=mono, align=align, is_node=True)
    def text(self, x, y, w, h, t, size=14, color=MUTED, bold=False, align='left'):
        self.texts.append(dict(x=x, y=y, w=w, h=h, t=t, size=size, color=color, bold=bold, align=align))
    def edge(self, a, b, label='', pts=None, dashed=False, color=EDGE, above=None):
        A, B = self.nodes[a], self.nodes[b]
        if pts is None:  # orthogonal: right side of a -> left side of b
            ax, ay, bx, by = A['x'] + A['w'], A['y'] + A['h'] / 2, B['x'], B['y'] + B['h'] / 2
            if abs(ay - by) < 1: pts = [(ax, ay), (bx, by)]
            else:
                gx = (ax + bx) / 2
                pts = [(ax, ay), (gx, ay), (gx, by), (bx, by)]
        if above is None:  # a label on a short horizontal arrow sits above the line, so the arrow stays visible
            above = len(pts) == 2 and pts[0][1] == pts[1][1] and abs(pts[1][0] - pts[0][0]) < 9 * len(label) + 40
        self.edges.append(dict(a=a, b=b, label=label, pts=pts, dashed=dashed, color=color, above=above))

# ---------------------------------------------------------------- 1. overview
d1 = D('01-overview', 'How the kit works', 'Agents read only the pages for the change they make; checks without an agent keep those pages true.')
d1.node('dev', 70, 390, 210, 96, 'Developer', 'asks · reviews · approves', 'person')
d1.node('agent', 350, 390, 250, 96, 'Coding agent', 'Copilot · Claude Code · Codex', 'agent')
d1.group('kit', 680, 190, 390, 430, 'ctx kit · in the home repo', 'kit')
d1.node('skills', 705, 240, 340, 96, '14 skills', '/ctx-story-start · /ctx-pr-review …', 'kit')
d1.node('hooks', 705, 362, 340, 96, '4 hooks', 'run automatically in every chat', 'kit')
d1.node('tools', 705, 484, 340, 96, 'context-tools', 'one Node script: pages-for · check', 'kit')
d1.group('know', 1150, 190, 380, 430, 'Knowledge · Markdown in git', 'know')
d1.node('home', 1175, 240, 330, 150, 'Home repo', 'catalogue · product flows · shared and outside context', 'know')
d1.node('repos', 1175, 430, 330, 150, 'Each service or UI repo', 'AGENTS.md · context pages · schema exports', 'know')
d1.node('checks', 680, 700, 390, 96, 'Checks without an agent', 'commit hook · pull request check', 'check')
d1.node('src', 1150, 700, 380, 96, 'Sources', 'code · work items · schema exports · outside files', 'source')
d1.node('rule', 70, 700, 530, 96, 'People commit, push and approve. The kit never connects to a database.', '', 'note')
d1.edge('dev', 'agent', 'asks')
d1.edge('agent', 'kit', 'runs', pts=[(600, 438), (680, 438)])
d1.edge('kit', 'know', 'reads', pts=[(1070, 405), (1150, 405)])
d1.edge('src', 'know', 'drafted from', pts=[(1340, 700), (1340, 620)])
d1.edge('checks', 'know', 'keep pages true', pts=[(1070, 748), (1110, 748), (1110, 560), (1150, 560)], color='#B91C1C')

# ---------------------------------------------------------------- 2. where things live
d2 = D('02-where-things-live', 'Where things live', 'One home repo per product; each repo keeps the knowledge about its own code.')
d2.group('home', 70, 150, 700, 690, '<product>-context  ·  home repo, one per product', 'know')
rows = [('catalog.json', 'repos, who calls whom, schema owners, outside services'),
        ('context/flows/', 'the contract between repos for each feature'),
        ('context/data/<schema>/', 'exports of schemas several repos share'),
        ('context/external/<name>/', 'context packs for services we don\'t own'),
        ('context/platform/', 'rules every repo follows'),
        ('.github/ · .claude/ · .agents/', 'skills, agents and hooks, for each tool'),
        ('.ai-kit/ · .githooks/', 'the engine and the commit check'),
        ('product.code-workspace', 'open this file, not the folder')]
for i, (p, t) in enumerate(rows):
    d2.node(f'h{i}', 95, 205 + i * 78, 650, 64, p, t, 'plain', mono=True, align='left')
d2.group('repo', 850, 150, 680, 690, 'Each service or UI repo · uses the kit from the home repo', 'know')
rows = [('AGENTS.md · CLAUDE.md', 'always read: commands, rules, where to look'),
        ('.github/instructions/ · .claude/rules/', 'rules for files by path'),
        ('docs/context/', 'architecture, known traps, area pages'),
        ('docs/context/data/<schema>/', 'one schema export per schema this repo owns'),
        ('openspec/', 'specs and change plans'),
        ('docs/stories/', 'story packs'),
        ('.ai-kit/kit.json', 'links the repo to its home repo')]
for i, (p, t) in enumerate(rows):
    d2.node(f'r{i}', 875, 205 + i * 78, 630, 64, p, t, 'plain', mono=True, align='left')

# ---------------------------------------------------------------- 3. story lifecycle
d3 = D('03-story-lifecycle', 'A story, start to merge', 'Agents do the work in between; people decide at every gate.')
lanes = [('Person', 'person', 170), ('Agent', 'agent', 380), ('Automatic', 'check', 590)]
for name, kind, y in lanes:
    d3.group('lane-' + kind, 70, y, 1460, 190, name, kind)
cols = [('agent', 'Start story', '/ctx-story-start'), ('agent', 'Plan', 'OpenSpec, per repo'), ('agent', 'Design review', 'fresh-eyes agent'),
        ('person', 'Approve plan', ''), ('agent', 'Build', 'test first'), ('agent', 'Finish story', '/ctx-story-finish'),
        ('agent', 'Review PR', '/ctx-pr-review'), ('person', 'Commit, raise PR', ''), ('check', 'Commit and PR checks', ''), ('person', 'Approve merge', '')]
ly = {k: y for _, k, y in lanes}
for i, (k, t, s) in enumerate(cols):
    d3.node(f's{i}', 215 + i * 131, ly[k] + 52, 115, 96, t, s, k)
for i in range(1, len(cols)):
    d3.edge(f's{i - 1}', f's{i}')
d3.node('hook', 215 + 4 * 131, ly['check'] + 52, 115, 96, 'Hooks', 'flag affected pages', 'check')
d3.edge('s4', 'hook', '', pts=[(215 + 4 * 131 + 57.5, ly['agent'] + 148), (215 + 4 * 131 + 57.5, ly['check'] + 52)], dashed=True, color='#B91C1C')
d3.text(70, 800, 1460, 40, 'A bug starts with /ctx-bug-start instead: reproduce it with a failing test, find the root cause, fix after approval.', size=15)

# ---------------------------------------------------------------- 4. keeping context true
d4 = D('04-keeping-context-true', 'How the context stays true', 'Two checks while the agent works, two that need no agent, and people confirm the meaning.')
d4.group('g-chat', 70, 170, 600, 270, 'During the chat', 'agent')
d4.group('g-noagent', 710, 170, 600, 270, 'Without an agent', 'check')
d4.group('g-people', 1350, 170, 180, 270, 'People', 'person')
st = [('e1', 95, 'After each edit', 'names the pages that describe the changed code', 'agent'),
      ('e2', 385, 'Before finishing', 'one check of every file edited in the chat', 'agent'),
      ('e3', 735, 'On commit', 'git hook: pages vs code, schema owners, exports', 'check'),
      ('e4', 1025, 'On pull request', 'the same check in CI, in every repo', 'check')]
for id, x, t, s, k in st:
    d4.node(id, x, 225, 260, 180, t, s, k)
d4.node('e5', 1370, 225, 140, 180, 'Owner review', 'confirms what pages mean', 'person')
for a, b in [('e1', 'e2'), ('e2', 'e3'), ('e3', 'e4'), ('e4', 'e5')]:
    d4.edge(a, b)
d4.text(70, 500, 1460, 30, 'How one name is checked', size=18, color=INK, bold=True)
d4.node('n1', 70, 550, 330, 110, 'A page names the code', '`OrderService.cancel` · `orders.status`', 'know')
d4.node('n2', 450, 550, 330, 110, 'Each name is looked up', 'in the code and the schema exports', 'kit')
d4.node('n3', 830, 550, 330, 110, 'A change removes one', 'e.g. a column is dropped', 'plain')
d4.node('n4', 1210, 550, 320, 110, 'The check flags the page', 'fix the page in the same change', 'check')
for a, b in [('n1', 'n2'), ('n2', 'n3'), ('n3', 'n4')]:
    d4.edge(a, b)
d4.text(70, 720, 1460, 60, 'Checks catch names that no longer exist; they cannot judge meaning. A page counts as verified only after the engineer who owns the area confirms it.', size=15)

# ---------------------------------------------------------------- 5. pull requests
d5 = D('05-pull-requests', 'Every pull request follows one structure', 'The work item decides the branch and title; the review and the checks run before a person approves.')
flow = [('w', 'Work item', 'Story, Bug or Task', 'source'), ('t', 'Type', 'feature · hotfix · bugfix · maint', 'kit'),
        ('b', 'Branch and title', 'feature/5021-cancel-reason', 'kit'), ('r', '/ctx-pr-review', 'in a fresh chat', 'agent'),
        ('c', 'Pull request check', 'CI, no agent', 'check'), ('p', 'Person approves', 'then merge', 'person')]
for i, (id, t, s, k) in enumerate(flow):
    d5.node(id, 70 + i * 250, 180, 210, 110, t, s, k)
for i in range(1, len(flow)):
    d5.edge(flow[i - 1][0], flow[i][0])
d5.group('g-conv', 70, 370, 860, 430, 'Naming, from the work item', 'kit')
conv = [('Story or Feature', 'feature/{id}-{slug}', 'feat: {id} {summary}'),
        ('Bug found in production', 'hotfix/{id}-{slug}', 'hotfix: {id} {summary}'),
        ('Bug found in QA or UAT', 'bugfix/{id}-{slug}', 'fix: {id} {summary}'),
        ('Tagged Maintenance', 'maint/{id}-{slug}', 'maint: {id} {summary}')]
for i, (w, br, ti) in enumerate(conv):
    y = 425 + i * 84
    d5.node(f'cw{i}', 95, y, 250, 64, w, '', 'source')
    d5.node(f'cb{i}', 365, y, 260, 64, br, '', 'plain', mono=True)
    d5.node(f'ct{i}', 645, y, 260, 64, ti, '', 'plain', mono=True)
d5.text(95, 760, 810, 30, 'Every pull request links its work item (AB#id). Promotion between sprint and release branches is exempt.', size=13)
d5.group('g-rev', 980, 370, 550, 430, '/ctx-pr-review checks', 'agent')
revs = ['The rules and pages for the changed files', 'Names and schema ownership (check --base)', 'A test for each change in behaviour',
        'Contracts with other repos and outside services', 'The branch and title convention']
for i, t in enumerate(revs):
    d5.node(f'rv{i}', 1005, 425 + i * 64, 500, 52, t, '', 'plain', align='left')
d5.text(1005, 752, 500, 40, 'Findings with severity and the rule each comes from. It never approves or posts.', size=13)

DIAGRAMS = [d1, d2, d3, d4, d5]

# ================================================================ v2: more detail, more topics
v = []
# 01 components
a = D('01-components', 'The kit, component by component', 'Who uses it, what the agents run, the knowledge they read, and what keeps it true.')
a.group('g-people', 70, 170, 240, 480, 'People', 'person')
for i, (t, s_) in enumerate([('Developer', 'asks · reviews\ncommits · raises PRs'), ('Page owners', 'confirm what\npages mean'), ('Tech lead', 'approves plans\nand merges')]):
    a.node(f'pp{i}', 90, 220 + i * 140, 200, 110, t, s_, 'person')
a.group('g-tools', 350, 170, 240, 480, 'Agent tools', 'agent')
for i, (t, s_) in enumerate([('GitHub Copilot', 'VS Code · reads .github/'), ('Claude Code', 'reads .claude/'), ('Codex', 'reads .agents/ · AGENTS.md')]):
    a.node(f'tt{i}', 370, 220 + i * 140, 200, 110, t, s_, 'agent')
a.group('g-kit', 630, 170, 480, 480, 'ctx kit · in the home repo', 'kit')
a.node('k1', 650, 215, 440, 130, '14 skills  (/ctx-…)', 'setup · create · deep · update · learn · assess · external\nstory-start · story-finish · bug-start · pr-review · onboard\nproduct · cross-repo-story', 'kit')
a.node('k2', 650, 357, 440, 80, '2 agents', 'design-reviewer (read-only) · steward (context files only)', 'kit')
a.node('k3', 650, 449, 440, 80, '4 hooks', 'chat start · after each edit · before finishing · guard', 'kit')
a.node('k4', 650, 541, 440, 90, 'context-tools  (one Node script)', 'pages-for · check · names · schemas · external · next · mcp', 'kit')
a.group('g-know', 1150, 170, 380, 480, 'Knowledge · Markdown in git', 'know')
a.node('n1', 1170, 220, 340, 190, 'Home repo', 'catalogue: repos, calls, schema owners\nproduct flows: contracts between repos\nshared schemas · platform rules\noutside context packs', 'know')
a.node('n2', 1170, 430, 340, 200, 'Each repo', 'AGENTS.md · rule files by path\narchitecture · known traps\nin-depth and area pages\nschema exports · OpenSpec specs', 'know')
a.node('chk', 630, 720, 480, 100, 'Checks without an agent', 'git commit hook · pull request check in CI', 'check')
a.node('src', 1150, 720, 380, 100, 'Sources', 'code · work items · schema exports · outside files', 'source')
a.node('rl', 70, 720, 520, 100, 'People commit, push and approve.\nThe kit never connects to a database.', '', 'note')
a.edge('g-people', 'g-tools', 'ask', pts=[(310, 410), (350, 410)])
a.edge('g-tools', 'g-kit', 'run', pts=[(590, 410), (630, 410)])
a.edge('g-kit', 'g-know', 'read', pts=[(1110, 410), (1150, 410)])
a.edge('src', 'g-know', 'drafted from', pts=[(1340, 720), (1340, 650)])
a.edge('chk', 'g-know', 'keep true', pts=[(1110, 770), (1130, 770), (1130, 600), (1150, 600)], color='#B91C1C')
v.append(a)

# 02 setup
b = D('02-setup', 'Setting up a product', 'Once per product, guided: ask "what\'s next?" at any point and the kit names the next step.')
steps = [('Install', 'setup.mjs or /ctx-setup\nhome repo + every repo', 'agent'), ('/ctx-create', 'per repo: AGENTS.md, rules,\narchitecture, known traps', 'agent'),
         ('Schemas', 'owners worked out; a person\nruns read-only exports', 'person'), ('/ctx-deep', 'the pages the first\nstories need', 'agent'),
         ('/ctx-product', 'product flows, glossary,\nplatform rules', 'agent'), ('/ctx-external', 'packs for services and\ndocuments we don\'t own', 'agent'),
         ('Owners review', 'drafts become\nverified pages', 'person'), ('Ready', 'start the first story:\n/ctx-story-start', 'know')]
for i, (t, s_, k) in enumerate(steps):
    row, col = i // 4, i % 4
    b.node(f'b{i}', 70 + col * 370, 200 + row * 260, 320, 150, t, s_, k)
for i in range(1, 8):
    if i == 4: b.edge('b3', 'b4', '', pts=[(1340, 350), (1340, 405), (230, 405), (230, 460)])
    else: b.edge(f'b{i - 1}', f'b{i}')
b.node('nx', 70, 730, 1460, 80, 'Lost?  node .ai-kit/context-tools.cjs next', 'names the one next step and the exact words to say to the agent; the chat-start note shows it too', 'note')
v.append(b)

# 03 where things live (same as v1)
import copy
def same(d, slug):
    c = copy.copy(d); c.slug = slug; return c
v.append(same(d2, '03-where-things-live'))

# 04 multi-repo
m = D('04-multi-repo', 'One product, many repos', 'Each repo keeps the detail of its own code; the home repo keeps only what no single repo owns.')
reps = [('ui', 'orders-ui', 'its own pages · AGENTS.md', 'plain'), ('os', 'orders-service', 'owns the orders schema', 'plain'),
        ('bs', 'billing-service', 'reads the orders schema', 'plain'), ('id', 'identity service', 'another team\'s service', 'source')]
for i, (id_, t, s_, k) in enumerate(reps):
    m.node(id_, 100 + i * 380, 210, 260, 110, t, s_, k)
m.edge('ui', 'os', 'POST /api/orders')
m.edge('os', 'bs', 'OrderCancelled event')
m.edge('os', 'id', 'checks permission', pts=[(610, 210), (610, 175), (1270, 175), (1270, 210)])
m.group('g-home', 100, 420, 1420, 300, 'Home repo', 'know')
hs = [('h1', 'Catalogue', 'repos · who calls whom\nschema owners'), ('h2', 'Product flow', 'Cancel an order: endpoint,\nevent, fields (< 60 lines)'),
      ('h3', 'Shared schema rules', 'one owner per schema;\nothers read'), ('h4', 'Outside context pack', 'identity service: their rules,\nkept with their files')]
for i, (id_, t, s_) in enumerate(hs):
    m.node(id_, 130 + i * 345, 480, 315, 140, t, s_, 'know')
m.edge('h2', 'os', 'describes the calls', pts=[(610, 480), (610, 320)], dashed=True, color='#15803D')
m.edge('h4', 'id', 'how to call it', pts=[(1270, 480), (1270, 320)], dashed=True, color='#15803D')
m.text(130, 645, 1360, 50, 'Checks: a migration from a repo that does not own the schema is flagged. hub.mjs impact <repo> lists every repo that depends on another, open or not.', size=15)
v.append(m)

# 05 story with outputs
st = D('05-story', 'A story, start to merge', 'Agents plan, review and build; people approve at every gate; each step leaves something to review.')
lanes2 = [('Person', 'person', 160), ('Agent', 'agent', 315), ('Automatic', 'check', 470)]
for name, kind, y in lanes2:
    st.group('l-' + kind, 70, y, 1460, 145, name, kind)
ly2 = {k: y for _, k, y in lanes2}
outs = ['story pack', 'change plan\nper repo', 'review\nfindings', 'approved\nplan', 'code and\ntests', 'PR text,\npages updated', 'findings\nwith sources', 'pull request', 'pass or\nwarnings', 'merged']
for i, (k, t, s_) in enumerate(cols):
    st.node(f's{i}', 215 + i * 131, ly2[k] + 40, 115, 90, t, s_, k)
    st.node(f'o{i}', 215 + i * 131, 660, 115, 80, outs[i], '', 'plain')
for i in range(1, len(cols)):
    st.edge(f's{i - 1}', f's{i}')
st.node('hk', 215 + 4 * 131, ly2['check'] + 40, 115, 90, 'Hooks', 'flag pages', 'check')
st.edge('s4', 'hk', '', pts=[(215 + 4 * 131 + 57.5, ly2['agent'] + 130), (215 + 4 * 131 + 57.5, ly2['check'] + 40)], dashed=True, color='#B91C1C')
st.text(70, 640, 140, 30, 'WHAT IT LEAVES', size=13, color=MUTED, bold=True)
st.text(70, 775, 1460, 60, 'Related stories are offered, never taken on their own; each keeps its own branch and pull request. Work that comes up mid-story is parked, planned in, or noted, never mixed in.', size=15)
v.append(st)

# 06 bug fix
bg = D('06-bug-fix', 'A bug, reproduce first', '/ctx-bug-start fixes the cause, not the symptom, with a test that proves it.')
bsteps = [('Bug work item', 'steps, expected, actual,\nFound In', 'source'), ('Type and branch', 'production: hotfix\nQA or UAT: bugfix', 'kit'),
          ('Reproduce', 'a failing test first,\nfor the reported reason', 'agent'), ('Root cause', 'missing knowledge\nor a code mistake', 'agent'),
          ('Approve', 'root cause and fix;\na hotfix always waits', 'person'), ('Fix', 'the smallest change;\nall tests pass', 'agent'),
          ('Learn', 'missing knowledge becomes\na rule for next time', 'agent'), ('Finish', '/ctx-story-finish: PR with\nroot cause and the test', 'agent')]
for i, (t, s_, k) in enumerate(bsteps):
    row, col = i // 4, i % 4
    bg.node(f'g{i}', 70 + col * 370, 200 + row * 260, 320, 150, t, s_, k)
for i in range(1, 8):
    if i == 4: bg.edge('g3', 'g4', '', pts=[(1340, 350), (1340, 405), (230, 405), (230, 460)])
    else: bg.edge(f'g{i - 1}', f'g{i}')
bg.node('cant', 70, 730, 1460, 80, 'Cannot reproduce it?', 'it stops, lists what it tried and asks for data, logs or the environment. It never fixes what it could not reproduce.', 'note')
v.append(bg)

# 07, 08 same as v1
v.append(same(d4, '07-context-stays-true')); v.append(same(d5, '08-pull-requests'))

# 09 guardrails
gr = D('09-guardrails', 'Guardrails', 'Two hard lines, and checks on everything the agents produce.')
gr.group('g-hard', 70, 170, 460, 640, 'Hard lines', 'check')
gr.node('x1', 95, 225, 410, 270, 'No push, no pull request,\nno approval', 'every skill hands over to a person;\nteam permissions should agree', 'check')
gr.node('x2', 95, 515, 410, 270, 'No database connections', 'the kit prints read-only export commands;\na person runs them on dev or QA', 'check')
gr.group('g-trust', 570, 170, 960, 640, 'Checks on the agents\' work', 'kit')
trust = [('Owner-verified pages', 'drafts until the owner reviews\n(review --by records who)'), ('Pages checked against code', 'commit and PR checks;\nno agent needed'),
         ('Fresh-eyes reviews', 'design and PR reviews start\nwith no memory of the chat'), ('Limited agent rights', 'the steward edits context files\nonly; a hook enforces it'),
         ('Secrets kept out', 'outside files checked for keys\nand passwords before commit'), ('Everything in git', 'every page change is a reviewed\npull request with history')]
for i, (t, s_) in enumerate(trust):
    row, col = i // 2, i % 2
    gr.node(f'y{i}', 595 + col * 465, 225 + row * 195, 445, 175, t, s_, 'plain')
v.append(gr)
DIAGRAMS_V2 = v

# ---------------------------------------------------------------- render: HTML for the PNG
def esc(t):
    return html.escape(t)

def label_html(n):
    k = KIND[n['kind']]
    tfam = "'DejaVu Sans Mono', monospace" if n.get('mono') else 'Inter, sans-serif'
    tsize = 15 if n.get('mono') else (17 if n['h'] >= 90 else 16)
    sub = f'<div style="font-size:13.5px;line-height:1.45;color:{MUTED if n["kind"] != "note" else "#E5E7EB"};margin-top:5px">{esc(n["sub"]).replace(chr(10), "<br>")}</div>' if n['sub'] else ''
    return f'<div style="font-family:{tfam};font-size:{tsize}px;font-weight:{600 if n.get("mono") else 700};color:{k[2]}">{esc(n["title"]).replace(chr(10), "<br>")}</div>{sub}'

def page_html(d):
    parts = [f'<div style="position:absolute;left:70px;top:46px;font:800 34px Inter,sans-serif;color:{INK};letter-spacing:-0.01em">{esc(d.title)}</div>',
             f'<div style="position:absolute;left:70px;top:96px;font:400 18px Inter,sans-serif;color:{MUTED}">{esc(d.subtitle)}</div>',
             f'<div style="position:absolute;right:70px;top:56px;font:600 13px Inter,sans-serif;color:{MUTED}">ctx kit · 2.9.1</div>']
    for g in d.groups:
        k = KIND[g['kind']]
        parts.append(f'<div style="position:absolute;left:{g["x"]}px;top:{g["y"]}px;width:{g["w"]}px;height:{g["h"]}px;box-sizing:border-box;'
                     f'border:1.5px {"dashed" if g["dashed"] else "solid"} {k[0]}55;background:{k[1]}99;border-radius:14px">'
                     f'<div style="position:absolute;left:18px;top:12px;font:700 13px Inter,sans-serif;letter-spacing:0.06em;text-transform:uppercase;color:{k[2]}">{esc(g["label"])}</div></div>')
    svg = [f'<svg width="{W}" height="{H}" style="position:absolute;left:0;top:0" xmlns="http://www.w3.org/2000/svg"><defs>']
    cols = sorted({e['color'] for e in d.edges})
    for i, c in enumerate(cols):
        svg.append(f'<marker id="m{i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{c}"/></marker>')
    svg.append('</defs>')
    for e in d.edges:
        pts = ' '.join(f'{x},{y}' for x, y in e['pts'])
        svg.append(f'<polyline points="{pts}" fill="none" stroke="{e["color"]}" stroke-width="2" {"stroke-dasharray=\"6 5\"" if e["dashed"] else ""} marker-end="url(#m{cols.index(e["color"])})"/>')
    svg.append('</svg>')
    parts.append(''.join(svg))
    for n in d.nodes.values():
        if not n.get('is_node'): continue
        k = KIND[n['kind']]
        jc = 'flex-start' if n['align'] == 'left' else 'center'
        parts.append(f'<div style="position:absolute;left:{n["x"]}px;top:{n["y"]}px;width:{n["w"]}px;height:{n["h"]}px;box-sizing:border-box;'
                     f'border:1.5px solid {k[0]};background:{k[1]};border-radius:12px;display:flex;flex-direction:column;justify-content:center;align-items:{jc};'
                     f'text-align:{n["align"]};padding:10px 16px;font-family:Inter,sans-serif;box-shadow:0 1px 2px rgba(15,23,42,0.06)">{label_html(n)}</div>')
    for e in d.edges:
        if not e['label']: continue
        segs = list(zip(e['pts'], e['pts'][1:]))
        (x1, y1), (x2, y2) = max(segs, key=lambda s: abs(s[0][0] - s[1][0]) + abs(s[0][1] - s[1][1]))
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        parts.append(f'<div style="position:absolute;left:{mx}px;top:{my}px;transform:translate(-50%,{"-140%" if e["above"] else "-50%"});background:{"transparent" if e["above"] else "#fff"};padding:2px 8px;border-radius:6px;'
                     f'font:600 13px Inter,sans-serif;color:{e["color"] if e["color"] != EDGE else MUTED};white-space:nowrap">{esc(e["label"])}</div>')
    for t in d.texts:
        parts.append(f'<div style="position:absolute;left:{t["x"]}px;top:{t["y"]}px;width:{t["w"]}px;height:{t["h"]}px;font:{700 if t["bold"] else 400} {t["size"]}px Inter,sans-serif;color:{t["color"]};text-align:{t["align"]}">{esc(t["t"])}</div>')
    return f'<!doctype html><html><body style="margin:0;width:{W}px;height:{H}px;position:relative;background:#fff;overflow:hidden">{"".join(parts)}</body></html>'

# ---------------------------------------------------------------- render: draw.io
def drawio_page(d, idx):
    cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
    def v(id, x, y, w, h, value, style):
        cells.append(f'<mxCell id="{id}" value="{html.escape(value, quote=True)}" style="{style}" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
    v('title', 70, 40, 1200, 48, f'<b>{esc(d.title)}</b>', f'text;html=1;fontSize=34;fontColor={INK};fontFamily=Helvetica;align=left;verticalAlign=middle;')
    v('subtitle', 70, 90, 1300, 30, esc(d.subtitle), f'text;html=1;fontSize=18;fontColor={MUTED};fontFamily=Helvetica;align=left;verticalAlign=middle;')
    for g in d.groups:
        k = KIND[g['kind']]
        v(g['id'], g['x'], g['y'], g['w'], g['h'], f'<b>{esc(g["label"]).upper()}</b>',
          f'rounded=1;arcSize=4;whiteSpace=wrap;html=1;fillColor={k[1]};strokeColor={k[0]};opacity=60;fontColor={k[2]};fontSize=13;fontFamily=Helvetica;align=left;verticalAlign=top;spacingLeft=16;spacingTop=6;' + ('dashed=1;' if g['dashed'] else ''))
    for n in d.nodes.values():
        if not n.get('is_node'): continue
        k = KIND[n['kind']]
        sub = f'<br><span style="font-size:13px;color:{MUTED if n["kind"] != "note" else "#E5E7EB"}">{esc(n["sub"]).replace(chr(10), "<br>")}</span>' if n['sub'] else ''
        fam = 'Courier New' if n.get('mono') else 'Helvetica'
        v(n['id'], n['x'], n['y'], n['w'], n['h'], f'<b style="color:{k[2]}">{esc(n["title"]).replace(chr(10), "<br>")}</b>{sub}',
          f'rounded=1;arcSize=10;whiteSpace=wrap;html=1;fillColor={k[1]};strokeColor={k[0]};strokeWidth=1.5;fontColor={k[2]};fontSize=16;fontFamily={fam};align={n["align"]};verticalAlign=middle;spacing=12;')
    for t in d.texts:
        v(f't{len(cells)}', t['x'], t['y'], t['w'], t['h'], ('<b>' + esc(t['t']) + '</b>') if t['bold'] else esc(t['t']),
          f'text;html=1;whiteSpace=wrap;fontSize={t["size"]};fontColor={t["color"]};fontFamily=Helvetica;align={t["align"]};verticalAlign=top;')
    for i, e in enumerate(d.edges):
        A, B = d.nodes[e['a']], d.nodes[e['b']]
        (sx, sy), (tx, ty) = e['pts'][0], e['pts'][-1]
        ex, ey = (sx - A['x']) / A['w'], (sy - A['y']) / A['h']
        nx, ny = (tx - B['x']) / B['w'], (ty - B['y']) / B['h']
        style = (f'edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;endArrow=block;endFill=1;strokeColor={e["color"]};strokeWidth=2;fontSize=13;fontColor={MUTED};'
                 f'labelBackgroundColor=#FFFFFF;exitX={ex:.3f};exitY={ey:.3f};exitDx=0;exitDy=0;entryX={nx:.3f};entryY={ny:.3f};entryDx=0;entryDy=0;' + ('dashed=1;' if e['dashed'] else ''))
        way = ''.join(f'<mxPoint x="{x}" y="{y}"/>' for x, y in e['pts'][1:-1])
        cells.append(f'<mxCell id="e{i}" value="{html.escape(e["label"], quote=True)}" style="{style}" edge="1" parent="1" source="{e["a"]}" target="{e["b"]}">'
                     f'<mxGeometry relative="1" as="geometry">{"<Array as=\"points\">" + way + "</Array>" if way else ""}</mxGeometry></mxCell>')
    return (f'<diagram id="{d.slug}" name="{idx}. {html.escape(d.title, quote=True)}"><mxGraphModel dx="{W}" dy="{H}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" '
            f'page="1" pageScale="1" pageWidth="{W}" pageHeight="{H}" math="0" shadow="0"><root>{"".join(cells)}</root></mxGraphModel></diagram>')

def main():
    for version, diagrams in (('v1', DIAGRAMS), ('v2', DIAGRAMS_V2)):
        build(version, diagrams)

def build(version, DIAGRAMS):
    out_dir = os.path.join(ROOT, 'presentation', '4-diagrams', version)
    os.makedirs(out_dir, exist_ok=True)
    tmp = tempfile.mkdtemp()
    jobs = []
    for d in DIAGRAMS:
        p = os.path.join(tmp, d.slug + '.html'); open(p, 'w').write(page_html(d))
        jobs.append([p, os.path.join(out_dir, d.slug + '.png')])
    js = ("const { chromium } = require('playwright');(async()=>{const b=await chromium.launch();for(const [src,out] of " + json.dumps(jobs) +
          "){const p=await b.newPage({viewport:{width:%d,height:%d},deviceScaleFactor:2});await p.goto('file://'+src);await p.waitForTimeout(150);"
          "const bad=await p.evaluate(()=>[...document.querySelectorAll('div')].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).filter(e=>e.style.position==='absolute'&&e.style.height).map(e=>e.innerText.slice(0,50)));"
          "if(bad.length)console.log('OVERFLOW',out,JSON.stringify(bad));await p.screenshot({path:out});await p.close();}await b.close();})();") % (W, H)
    subprocess.run(['node', '-e', js], check=True)
    xml = '<mxfile host="app.diagrams.net" agent="ctx kit tools/build-ctx-diagrams.py">' + ''.join(drawio_page(d, i + 1) for i, d in enumerate(DIAGRAMS)) + '</mxfile>\n'
    open(os.path.join(out_dir, f'ctx-kit-diagrams-{version}.drawio'), 'w').write(xml)
    print('wrote', len(DIAGRAMS), 'diagrams and a draw.io file to', os.path.relpath(out_dir, ROOT))

if __name__ == '__main__':
    main()
