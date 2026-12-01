// Builds presentation/2-for-management/v1-overview-12-slides.pptx: a short deck about the kit as it is today, for engineering leadership.
// Run: node tools/build-deck.js   (needs pptxgenjs, react, react-dom, react-icons, sharp)
const path = require('path');
const pptxgen = require('pptxgenjs');
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const sharp = require('sharp');
const fi = require('react-icons/fi');
const { applyTheme } = require(process.env.PPTX_SKILL_DIR + '/scripts/apply_theme.js');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'presentation', '2-for-management', 'v1-overview-12-slides.pptx');

const THEME = {
  name: 'ctx kit',
  headFontFace: 'Arial',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '14213D', lt1: 'FFFFFF', dk2: '3A4560', lt2: 'F3F5F9',
    accent1: '0F8A5F', accent2: '0B6BCB', accent3: '6D28D9', accent4: 'B42318', accent5: 'B45309', accent6: 'F2A541',
    hlink: '0B6BCB', folHlink: '6D28D9',
  },
};
const HEX = { ink: '14213D', muted: '5B6478', line: 'D9DEE8', soft: 'F3F5F9', green: '0F8A5F', blue: '0B6BCB', purple: '6D28D9', red: 'B42318', amber: 'B45309', gold: 'F2A541' };

async function icon(Comp, color, size = 256) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { color: '#' + color, size: String(size) }));
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return 'image/png;base64,' + png.toString('base64');
}

(async () => {
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5
  pres.title = 'ctx kit: AI context for our existing codebases';
  pres.subject = 'Architecture and current state';
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;
  const W = 13.333;

  // ---------------------------------------------------------------- layouts
  pres.defineSlideMaster({
    title: 'Dark title', background: { color: HEX.ink },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 2.0, w: 11.7, h: 1.5, fontSize: 44, bold: true, color: C.background1, valign: 'bottom', align: 'left', margin: 0 }, text: 'Title' } },
      { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 3.7, w: 11.7, h: 1.0, fontSize: 22, color: 'CADCFC', valign: 'top', align: 'left', margin: 0 }, text: 'Subtitle' } },
    ],
  });
  pres.defineSlideMaster({
    title: 'Content', background: { color: 'FFFFFF' },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.35, w: 12.1, h: 0.85, fontSize: 30, bold: true, color: C.text1, valign: 'middle', align: 'left', margin: 0 }, text: 'Title' } },
      { text: { text: 'ctx kit · AI context for our existing codebases', options: { x: 0.6, y: 7.0, w: 8, h: 0.3, fontSize: 10, color: HEX.muted, margin: 0 } } },
    ],
    slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: HEX.muted, align: 'right' },
  });

  const I = {
    users: await icon(fi.FiUsers, 'FFFFFF'), cpu: await icon(fi.FiCpu, 'FFFFFF'), book: await icon(fi.FiBookOpen, 'FFFFFF'),
    shield: await icon(fi.FiShield, 'FFFFFF'), alert: await icon(fi.FiAlertTriangle, 'FFFFFF'), clock: await icon(fi.FiClock, 'FFFFFF'),
    check: await icon(fi.FiCheckCircle, 'FFFFFF'), git: await icon(fi.FiGitPullRequest, 'FFFFFF'), db: await icon(fi.FiDatabase, 'FFFFFF'),
    lock: await icon(fi.FiLock, 'FFFFFF'), eye: await icon(fi.FiEye, 'FFFFFF'), file: await icon(fi.FiFileText, 'FFFFFF'),
    layers: await icon(fi.FiLayers, 'FFFFFF'), search: await icon(fi.FiSearch, 'FFFFFF'), commit: await icon(fi.FiGitCommit, 'FFFFFF'),
    edit: await icon(fi.FiZap, 'FFFFFF'), user: await icon(fi.FiUserCheck, 'FFFFFF'),
  };
  const iconCircle = (slide, img, x, y, color, d = 0.6, name = 'icon') => {
    slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color }, line: { type: 'none' }, objectName: name + ' circle' });
    const p = d * 0.25;
    slide.addImage({ data: img, x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, objectName: name });
  };
  const card = (slide, x, y, w, h, opts = {}) => slide.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.12, fill: { color: opts.fill || 'FFFFFF' }, line: { color: opts.line || HEX.line, width: 1.25 }, objectName: opts.name || 'card',
  });
  const text = (slide, t, o) => slide.addText(t, { isTextBox: true, margin: 0, valign: 'top', fontSize: 15, color: HEX.ink, ...o });

  // ---------------------------------------------------------------- 1. title
  pres.addSection({ title: 'Introduction' });
  let s = pres.addSlide({ masterName: 'Dark title', sectionTitle: 'Introduction' });
  s.addText('ctx kit: AI context for our existing codebases', { placeholder: 'title' });
  s.addText('How coding agents learn our system, and stay correct as it changes', { placeholder: 'body' });
  [[I.users, HEX.purple], [I.cpu, HEX.blue], [I.book, HEX.green], [I.shield, HEX.red]].forEach(([img, c], i) => iconCircle(s, img, 0.8 + i * 0.85, 5.3, c, 0.62, 'motif ' + i));
  text(s, 'Architecture and current state · kit 2.9.1 · December 2026', { x: 4.4, y: 5.38, w: 8, h: 0.45, fontSize: 15, color: 'CADCFC', valign: 'middle' });
  s.addNotes('One kit, installed into our repos, that gives GitHub Copilot, Claude Code and Codex verified knowledge of how our system works. Everything in this deck is what exists today.');

  // ---------------------------------------------------------------- 2. problem
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Introduction' });
  s.addText('Coding agents are fast, but they don\'t know our system', { placeholder: 'title' });
  const probs = [
    [I.eye, 'Unwritten rules', 'Which service owns a table, which event another team listens for, what a status value means: little of this is visible in the code an agent reads.'],
    [I.users, 'Knowledge in people\'s heads', 'Older documents are scattered and often out of date. New joiners and agents end up asking the same few people.'],
    [I.clock, 'Context goes stale silently', 'A context file written once is wrong a few releases later, and nothing tells anyone.'],
  ];
  probs.forEach(([img, h, b], i) => {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.6, 3.8, 3.6, { fill: HEX.soft, name: 'problem card ' + (i + 1) });
    iconCircle(s, img, x + 0.35, 1.95, HEX.red, 0.7, 'problem icon ' + (i + 1));
    text(s, h, { x: x + 0.35, y: 2.8, w: 3.1, h: 0.8, fontSize: 19, bold: true, fontFace: 'Arial', valign: 'middle' });
    text(s, b, { x: x + 0.35, y: 3.7, w: 3.1, h: 1.4, fontSize: 15, color: HEX.muted });
  });
  card(s, 0.6, 5.55, 12.1, 0.95, { fill: HEX.ink, line: HEX.ink, name: 'result banner' });
  text(s, [{ text: 'The result: ', options: { bold: true, color: HEX.gold } }, { text: 'plausible code that quietly breaks a contract between services, a data rule, or another team\'s service.', options: { color: 'FFFFFF' } }],
    { x: 0.95, y: 5.55, w: 11.4, h: 0.95, fontSize: 17, valign: 'middle' });
  s.addNotes('Agents are good at writing code. What they lack is the knowledge that is not in the code: ownership, contracts, meanings. And written context decays unless something checks it.');

  // ---------------------------------------------------------------- 3. what it is
  pres.addSection({ title: 'What the kit is' });
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'What the kit is' });
  s.addText('Verified knowledge next to the code, kept true by checks', { placeholder: 'title' });
  const pillars = [
    [I.book, HEX.green, 'Verified knowledge', 'Short pages in each repo, drafted by agents from the code and confirmed by the engineers who own the area. Agents read only the pages for the files they change.'],
    [I.check, HEX.blue, 'Kept true by checks', 'Hooks flag affected pages while the agent works. Commit and pull request checks, which need no agent, fail when a page names code that no longer exists.'],
    [I.user, HEX.purple, 'People in charge', 'Agents plan, build and review. People approve plans, commit, raise pull requests and approve merges. Pages count as verified only after their owner confirms them.'],
  ];
  pillars.forEach(([img, c, h, b], i) => {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.55, 3.8, 3.85, { name: 'pillar ' + (i + 1) });
    iconCircle(s, img, x + 0.35, 1.9, c, 0.75, 'pillar icon ' + (i + 1));
    text(s, h, { x: x + 0.35, y: 2.8, w: 3.15, h: 0.5, fontSize: 20, bold: true, fontFace: 'Arial', color: c });
    text(s, b, { x: x + 0.35, y: 3.4, w: 3.15, h: 1.9, fontSize: 15, color: '3A4560' });
  });
  const facts = ['Plain files in git', 'One Node script, no dependencies', 'No server, no database, no vector store', 'GitHub Copilot · Claude Code · Codex'];
  facts.forEach((f, i) => {
    const x = 0.6 + i * 3.075;
    card(s, x, 5.75, 2.875, 0.75, { fill: HEX.soft, name: 'fact ' + (i + 1) });
    text(s, f, { x: x + 0.15, y: 5.75, w: 2.575, h: 0.75, fontSize: 14, bold: true, align: 'center', valign: 'middle' });
  });
  s.addNotes('Three ideas: knowledge lives next to the code as short reviewed pages; checks keep it true without relying on anyone remembering; people make every decision.');

  // ---------------------------------------------------------------- 4. architecture at a glance
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'What the kit is' });
  s.addText('Architecture at a glance', { placeholder: 'title' });
  const bands = [
    [HEX.purple, I.users, 'Who uses it', [['GitHub Copilot', 'Claude Code', 'Codex'], ['Developer', 'Page owners', 'Tech lead']]],
    [HEX.blue, I.cpu, 'What agents run', [['14 /ctx skills', '2 agents', '4 automatic hooks'], ['context-tools: one Node file']]],
    [HEX.green, I.book, 'The knowledge', [['Home repo: catalogue · product flows · shared rules · outside context'], ['Each repo: AGENTS.md · context pages · schema exports · specs']]],
    [HEX.red, I.shield, 'Inputs and checks', [['Code and git', 'Work items', 'Schema exports', 'Outside files'], ['Commit check', 'Pull request check']]],
  ];
  bands.forEach(([c, img, label, rows], i) => {
    const y = 1.45 + i * 1.33;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y, w: 2.7, h: 1.13, rectRadius: 0.12, fill: { color: c }, line: { type: 'none' }, objectName: 'band label ' + (i + 1) });
    s.addImage({ data: img, x: 0.85, y: y + 0.36, w: 0.4, h: 0.4, objectName: 'band icon ' + (i + 1) });
    text(s, label, { x: 1.4, y, w: 1.85, h: 1.13, fontSize: 17, bold: true, color: 'FFFFFF', valign: 'middle', fontFace: 'Arial' });
    rows.forEach((chips, r) => {
      const total = 9.2, gap = 0.15, cw = (total - gap * (chips.length - 1)) / chips.length;
      chips.forEach((t, k) => {
        const x = 3.5 + k * (cw + gap), yy = y + r * 0.6;
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: yy, w: cw, h: 0.5, rectRadius: 0.08, fill: { color: HEX.soft }, line: { color: HEX.line, width: 1 }, objectName: `chip ${i + 1}.${r + 1}.${k + 1}` });
        text(s, t, { x: x + 0.1, y: yy, w: cw - 0.2, h: 0.5, fontSize: 14, align: 'center', valign: 'middle' });
      });
    });
  });
  text(s, 'Arrows run top to bottom: people ask, agents run skills and hooks, they read only the relevant knowledge, and the checks keep it true. Full one-page diagram in the appendix.',
    { x: 0.6, y: 6.75 - 0.1, w: 12.1, h: 0.3, fontSize: 11, color: HEX.muted, italic: true });
  s.addNotes('Four parts. People and the three agent tools; what the agents run, all installed from the product home repo; the knowledge, split into product-wide and per-repo; and the inputs plus the checks that run with no agent.');

  // ---------------------------------------------------------------- 5. story flow
  pres.addSection({ title: 'How it works' });
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'How it works' });
  s.addText('A story through the kit: people decide at every gate', { placeholder: 'title' });
  const steps = [
    ['a', '/ctx-story-start', 'Reads the work item, offers related stories, finds the code in every repo, reads only the relevant pages'],
    ['a', 'Plan', 'One OpenSpec change per repo that changes, producers first'],
    ['a', 'Design review', 'A reviewer agent with no memory of the chat checks the plan'],
    ['p', 'Approve, then build', 'The developer approves; the agent builds; hooks flag affected pages'],
    ['a', '/ctx-story-finish', 'Tests per acceptance check, pages updated, pull request text written'],
    ['a', '/ctx-pr-review', 'In a fresh chat: findings with severity and the rule each comes from'],
    ['p', 'Commit and PR', 'The developer commits, pushes and raises the pull request'],
    ['c', 'Checks, then merge', 'Commit and pull request checks run; a person approves the merge'],
  ];
  const sc = { a: HEX.blue, p: HEX.purple, c: HEX.red };
  steps.forEach(([k, h, b], i) => {
    const row = Math.floor(i / 4), col = i % 4;
    const x = 0.6 + col * 3.1, y = 1.55 + row * 2.45, w = 2.75, hh = 2.1;
    card(s, x, y, w, hh, { name: 'step ' + (i + 1) });
    s.addShape(pres.shapes.OVAL, { x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, fill: { color: sc[k] }, line: { type: 'none' }, objectName: 'step number ' + (i + 1) });
    text(s, String(i + 1), { x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, fontSize: 16, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
    text(s, h, { x: x + 0.9, y: y + 0.25, w: w - 1.05, h: 0.5, fontSize: 16, bold: true, valign: 'middle', fontFace: 'Arial' });
    text(s, b, { x: x + 0.25, y: y + 0.9, w: w - 0.45, h: 1.1, fontSize: 14, color: HEX.muted });
    if (col < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + w + 0.06, y: y + hh / 2 - 0.12, w: 0.24, h: 0.24, fill: { color: 'B8C0CF' }, line: { type: 'none' }, objectName: 'arrow ' + (i + 1) });
  });
  [[HEX.blue, 'An agent'], [HEX.purple, 'A person'], [HEX.red, 'Automatic checks']].forEach(([c, t], i) => {
    s.addShape(pres.shapes.OVAL, { x: 0.6 + i * 2.2, y: 6.6, w: 0.22, h: 0.22, fill: { color: c }, line: { type: 'none' }, objectName: 'legend ' + (i + 1) });
    text(s, t, { x: 0.9 + i * 2.2, y: 6.55, w: 1.8, h: 0.32, fontSize: 12, color: HEX.muted, valign: 'middle' });
  });
  s.addNotes('Eight steps for a normal story. A bug uses /ctx-bug-start instead of step 1: reproduce with a failing test, root cause, smallest fix after approval.');

  // ---------------------------------------------------------------- 6. stays true
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'How it works' });
  s.addText('How the knowledge stays true to the code', { placeholder: 'title' });
  const stages = [
    [I.edit, HEX.blue, 'While the agent edits', 'A hook names the pages that describe the code just changed.'],
    [I.check, HEX.blue, 'Before it finishes', 'One context check of every file edited in the chat.'],
    [I.commit, HEX.red, 'On every commit', 'A git hook, no agent: pages that name removed code, schema ownership, migrations without a schema export.'],
    [I.git, HEX.red, 'On every pull request', 'The same check in CI, for every repo, on Azure DevOps or GitHub.'],
  ];
  stages.forEach(([img, c, h, b], i) => {
    const x = 0.6 + i * 3.1, y = 1.6;
    card(s, x, y, 2.75, 3.15, { name: 'stage ' + (i + 1) });
    iconCircle(s, img, x + 0.3, y + 0.3, c, 0.65, 'stage icon ' + (i + 1));
    text(s, h, { x: x + 0.3, y: y + 1.05, w: 2.25, h: 0.7, fontSize: 17, bold: true, fontFace: 'Arial', color: c, valign: 'middle' });
    text(s, b, { x: x + 0.3, y: y + 1.8, w: 2.25, h: 1.25, fontSize: 14, color: HEX.muted });
    if (i < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.81, y: y + 1.45, w: 0.24, h: 0.24, fill: { color: 'B8C0CF' }, line: { type: 'none' }, objectName: 'stage arrow ' + (i + 1) });
  });
  card(s, 0.6, 5.0, 5.95, 1.65, { fill: HEX.soft, name: 'names callout' });
  text(s, 'How a page is checked', { x: 0.9, y: 5.12, w: 5.4, h: 0.4, fontSize: 16, bold: true, fontFace: 'Arial' });
  text(s, 'Pages put the code they describe in backticks (`OrderService.cancel`, `orders.status`, `POST /api/orders`). Each name is looked up in the code and the schema exports; a change that removes one is flagged.',
    { x: 0.9, y: 5.52, w: 5.4, h: 1.05, fontSize: 14, color: HEX.muted });
  card(s, 6.75, 5.0, 5.95, 1.65, { fill: HEX.soft, name: 'owner callout' });
  text(s, 'People confirm the meaning', { x: 7.05, y: 5.12, w: 5.4, h: 0.4, fontSize: 16, bold: true, fontFace: 'Arial' });
  text(s, 'Checks catch names that no longer exist; they cannot judge meaning. A page counts as verified only after the engineer who owns the area confirms it, and every page change goes through a pull request.',
    { x: 7.05, y: 5.52, w: 5.4, h: 1.05, fontSize: 14, color: HEX.muted });
  s.addNotes('Two checks during the chat, two with no agent at all. The no-agent checks matter most: they work even if someone edits code by hand.');

  // ---------------------------------------------------------------- 7. multi-repo
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'How it works' });
  s.addText('One product, many repos: shared knowledge lives once', { placeholder: 'title' });
  // diagram
  card(s, 2.35, 2.75, 3.3, 1.9, { fill: 'E8F6EF', line: '7CC4A3', name: 'home repo' });
  text(s, 'Home repo', { x: 2.55, y: 2.85, w: 2.9, h: 0.4, fontSize: 16, bold: true, color: HEX.green, fontFace: 'Arial' });
  text(s, 'Catalogue · product flows · shared schemas · outside context · the kit itself', { x: 2.55, y: 3.25, w: 2.9, h: 1.3, fontSize: 13, color: HEX.ink });
  const repos = [['orders-service', 0.6, 1.5], ['billing-service', 4.3, 1.5], ['orders-ui', 0.6, 5.15], ['identity service (not ours)', 4.3, 5.15]];
  repos.forEach(([n, x, y], i) => {
    const outside = i === 3;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 2.85, h: 0.75, rectRadius: 0.1, fill: { color: outside ? 'FFFFFF' : HEX.soft }, line: { color: outside ? HEX.amber : HEX.line, width: 1.25, dashType: outside ? 'dash' : 'solid' }, objectName: 'repo ' + n });
    text(s, n, { x: x + 0.1, y, w: 2.65, h: 0.75, fontSize: 14, bold: true, align: 'center', valign: 'middle', color: outside ? HEX.amber : HEX.ink });
  });
  [[2.0, 2.25, 2.8, 2.75], [5.7, 2.25, 4.9, 2.75], [2.0, 5.15, 2.8, 4.65], [5.7, 5.15, 4.9, 4.65]].forEach(([x1, y1, x2, y2], i) =>
    s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH: (x2 < x1) !== (y2 < y1), line: { color: 'B8C0CF', width: 1.5 }, objectName: 'link ' + (i + 1) }));
  const pts = [
    [I.layers, 'Product flows are contracts', 'Each flow records only what passes between repos (endpoints, events, fields), in under 60 lines. The detail stays in each repo\'s own pages.'],
    [I.db, 'One owner per database schema', 'The catalogue records which repo owns each schema. A migration from another repo is flagged, and shared schemas are exported once.'],
    [I.file, 'Services we don\'t own', 'Another team\'s service or a partner\'s document becomes a context pack: the original files, a short summary, and how our code uses it.'],
  ];
  pts.forEach(([img, h, b], i) => {
    const y = 1.5 + i * 1.68;
    iconCircle(s, img, 7.6, y, HEX.green, 0.6, 'point icon ' + (i + 1));
    text(s, h, { x: 8.4, y: y - 0.02, w: 4.3, h: 0.4, fontSize: 17, bold: true, fontFace: 'Arial' });
    text(s, b, { x: 8.4, y: y + 0.4, w: 4.3, h: 1.1, fontSize: 14, color: HEX.muted });
  });
  s.addNotes('A product with several repos gets one home repo. It holds what no single repo owns, and the kit itself. Example names on the left are illustrative.');

  // ---------------------------------------------------------------- 8. guardrails
  pres.addSection({ title: 'Trust' });
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Trust' });
  s.addText('Guardrails: people approve, agents stay out of production', { placeholder: 'title' });
  const guards = [
    [I.git, 'People commit and merge', 'The kit\'s skills never push, raise or approve pull requests. They hand over; a person decides.'],
    [I.db, 'No database connections', 'The kit never connects to a database. A person runs a read-only schema export on dev or QA.'],
    [I.user, 'Owner-verified pages', 'Agents draft; the engineer who owns the area confirms. Unverified points are listed, not hidden.'],
    [I.lock, 'Secrets kept out', 'Files given as outside context are checked for passwords, keys and tokens before they are committed.'],
    [I.shield, 'Limited agent rights', 'The context steward agent can edit context files only; a hook refuses anything else, including organisation rules.'],
    [I.file, 'Everything in git', 'Every page change is a reviewed pull request with full history. No hidden store to audit separately.'],
  ];
  guards.forEach(([img, h, b], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 0.6 + col * 4.1, y = 1.55 + row * 2.6;
    card(s, x, y, 3.8, 2.3, { fill: i < 2 ? 'FDECEB' : 'FFFFFF', line: i < 2 ? 'F4C7C3' : HEX.line, name: 'guardrail ' + (i + 1) });
    iconCircle(s, img, x + 0.3, y + 0.3, i < 2 ? HEX.red : HEX.ink, 0.6, 'guardrail icon ' + (i + 1));
    text(s, h, { x: x + 1.05, y: y + 0.3, w: 2.55, h: 0.6, fontSize: 17, bold: true, valign: 'middle', fontFace: 'Arial' });
    text(s, b, { x: x + 0.3, y: y + 1.05, w: 3.25, h: 1.15, fontSize: 14, color: HEX.muted });
  });
  s.addNotes('The two red ones are the hard lines: people commit and merge, and nothing in the kit touches a database.');

  // ---------------------------------------------------------------- 9. measured
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Trust' });
  s.addText('What we have measured so far', { placeholder: 'title' });
  const stats = [
    ['6 of 6', 'vs 1 of 6', 'facts right about an outside identity service with its context pack, versus without it', HEX.green],
    ['14 runs', 'no difference', 'from line-level anchors in pages, so the kit now checks the names pages use against the code instead', HEX.blue],
    ['6 of 6', 'mistakes found', 'by the pull request review on a seeded change, each tied to the rule or page it breaks', HEX.purple],
    ['207', 'automated tests', 'for the kit\'s tools and installer, run on every change to the kit', HEX.ink],
  ];
  stats.forEach(([big, small, b, c], i) => {
    const x = 0.6 + i * 3.1;
    card(s, x, 1.55, 2.8, 3.6, { name: 'stat ' + (i + 1) });
    text(s, big, { x: x + 0.3, y: 1.85, w: 2.3, h: 0.95, fontSize: 44, bold: true, color: c, fontFace: 'Arial' });
    text(s, small, { x: x + 0.3, y: 2.8, w: 2.3, h: 0.4, fontSize: 16, bold: true, color: c });
    text(s, b, { x: x + 0.3, y: 3.35, w: 2.25, h: 1.9, fontSize: 14, color: HEX.muted });
  });
  card(s, 0.6, 5.45, 12.1, 0.85, { fill: HEX.soft, name: 'caveat' });
  text(s, [{ text: 'Honest scope: ', options: { bold: true } }, { text: 'small, controlled tests on sample repos with Claude Code. In the review test the same model without the skill also found the mistakes; the skill added the source of each finding and the kit\'s own checks.', options: { color: HEX.muted } }],
    { x: 0.9, y: 5.45, w: 11.5, h: 0.85, fontSize: 14, valign: 'middle' });
  s.addNotes('These are the results we have, with their limits. The anchor result is why the design changed: we validate before keeping a feature.');

  // ---------------------------------------------------------------- 10. enterprise layers
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Trust' });
  s.addText('Where it fits in the enterprise knowledge layers', { placeholder: 'title' });
  const layers = [
    ['6', 'Consumers', 'GitHub Copilot, Claude Code and Codex, for developers', 'Full', HEX.green],
    ['5', 'Delivery', 'Agents search the files; pages-for and a local MCP server; no RAG', 'By design', HEX.blue],
    ['4', 'Intelligence', 'Catalogue: repos, who calls whom, schema owners, outside services', 'Partial', HEX.amber],
    ['3', 'Processing', 'Agents draft pages with metadata; owners review; checks keep them true', 'Full', HEX.green],
    ['2', 'Knowledge store', 'Curated pages in git, next to the code; not a bulk lake', 'Partial', HEX.amber],
    ['1', 'Sources', 'Code, git, schema exports, outside files; Azure DevOps through a connector', 'Partial', HEX.amber],
  ];
  const rows = [[
    { text: 'Layer', options: { bold: true, color: 'FFFFFF', fill: { color: HEX.ink } } },
    { text: 'What the kit has today', options: { bold: true, color: 'FFFFFF', fill: { color: HEX.ink } } },
    { text: 'Coverage', options: { bold: true, color: 'FFFFFF', fill: { color: HEX.ink }, align: 'center' } },
  ]].concat(layers.map(([n, name, what, cov, c], i) => [
    { text: [{ text: n + '  ', options: { color: HEX.muted } }, { text: name, options: { bold: true } }], options: { fill: { color: i % 2 ? 'FFFFFF' : HEX.soft } } },
    { text: what, options: { fill: { color: i % 2 ? 'FFFFFF' : HEX.soft } } },
    { text: cov, options: { bold: true, color: c, align: 'center', fill: { color: i % 2 ? 'FFFFFF' : HEX.soft } } },
  ]));
  s.addTable(rows, { x: 0.6, y: 1.5, w: 8.2, colW: [2.2, 4.6, 1.4], rowH: 0.62, fontSize: 14, fontFace: 'Calibri', color: HEX.ink, border: { type: 'solid', color: HEX.line, pt: 1 }, valign: 'middle', margin: 0.08, objectName: 'layers table' });
  card(s, 9.2, 1.5, 3.5, 4.35, { fill: HEX.ink, line: HEX.ink, name: 'positioning' });
  iconCircle(s, I.layers, 9.5, 1.8, HEX.green, 0.6, 'positioning icon');
  text(s, 'Two layers fully, for engineering', { x: 9.5, y: 2.6, w: 2.95, h: 0.8, fontSize: 18, bold: true, color: 'FFFFFF', fontFace: 'Arial' });
  text(s, 'The kit is not an enterprise knowledge platform. It is the verified engineering source such a platform can build on, and its agents can use that platform\'s data through MCP connectors.',
    { x: 9.5, y: 3.45, w: 2.95, h: 2.3, fontSize: 14, color: 'CADCFC' });
  s.addNotes('Mapped against the six-layer knowledge architecture discussed internally. Processing and developer consumers are covered fully; the rest partly, and delivery deliberately uses file search instead of RAG.');

  // ---------------------------------------------------------------- 11. close
  pres.addSection({ title: 'Summary' });
  s = pres.addSlide({ masterName: 'Dark title', sectionTitle: 'Summary' });
  s.addText('Verified knowledge for our agents, kept true without relying on memory', { placeholder: 'title' });
  s.addText('People stay in charge of every plan, commit and merge', { placeholder: 'body' });
  [['14 skills · 2 agents', '4 hooks · 1 script, no server'], ['3 agent tools', 'Copilot · Claude Code · Codex'], ['2 CI systems', 'Azure DevOps · GitHub']].forEach(([a, b], i) => {
    const x = 0.8 + i * 4.0;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 5.15, w: 3.7, h: 1.2, rectRadius: 0.12, fill: { color: '22305A' }, line: { type: 'none' }, objectName: 'summary fact ' + (i + 1) });
    text(s, a, { x: x + 0.25, y: 5.28, w: 3.2, h: 0.45, fontSize: 18, bold: true, color: 'FFFFFF', fontFace: 'Arial' });
    text(s, b, { x: x + 0.25, y: 5.75, w: 3.2, h: 0.45, fontSize: 15, color: 'CADCFC' });
  });
  s.addNotes('Close on the three points: verified knowledge, checks that need no agent, people in charge.');

  // ---------------------------------------------------------------- 12. appendix
  pres.addSection({ title: 'Appendix' });
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Appendix' });
  s.addText('Appendix: the architecture on one page', { placeholder: 'title' });
  const ih = 5.6, iw = ih * 3840 / 2754;
  s.addImage({ path: path.join(ROOT, 'presentation', '3-one-page', 'v1-cards.png'), x: (W - iw) / 2, y: 1.3, w: iw, h: ih, altText: 'ctx kit architecture on one page: who uses it, what the agents run, the knowledge, inputs and checks, and a story through the kit', objectName: 'architecture one-pager' });
  s.addNotes('The same diagram is in the repo as presentation/3-one-page/v1-cards.png and as an editable draw.io file.');

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('wrote', OUT);
})().catch(e => { console.error(e); process.exit(1); });
