// Builds the diagram decks in presentation/2-for-management/: a cover and one diagram per slide, from the images
// tools/build-ctx-diagrams.py makes. Run: PPTX_SKILL_DIR=<pptx skill dir> node tools/build-diagram-deck.js
const path = require('path');
const pptxgen = require('pptxgenjs');
const { applyTheme } = require(process.env.PPTX_SKILL_DIR + '/scripts/apply_theme.js');
const ROOT = path.join(__dirname, '..');
const THEME = { name: 'ctx kit', headFontFace: 'Arial', bodyFontFace: 'Calibri',
  colors: { dk1: '1F2937', lt1: 'FFFFFF', dk2: '6B7280', lt2: 'F3F4F6', accent1: '0F766E', accent2: '2563EB', accent3: '7C3AED', accent4: 'B91C1C', accent5: 'B45309', accent6: '15803D', hlink: '2563EB', folHlink: '7C3AED' } };

const V1 = [
  ['01-overview', 'How the kit works', 'Developers ask; agents run the kit\'s skills and hooks and read only the pages for the change. Pages live in git next to the code, drafted from the code and other sources, and the commit and pull request checks keep them true without any agent.'],
  ['02-where-things-live', 'Where things live', 'One home repo per product holds what no single repo owns, plus the kit itself. Each repo keeps the knowledge about its own code, next to that code.'],
  ['03-story-lifecycle', 'A story, start to merge', 'Agents plan, review and build; people approve the plan, commit, raise the pull request and approve the merge. Hooks and checks run on their own.'],
  ['04-keeping-context-true', 'How the context stays true', 'Two checks during the chat, two with no agent at all. Names in pages are looked up in the code; people confirm what pages mean.'],
  ['05-pull-requests', 'Every pull request follows one structure', 'The work item decides the branch and the title. /ctx-pr-review and the pull request check run before a person approves.'],
];
const V2 = [
  ['01-components', 'The kit, component by component', 'People ask; the three agent tools run the same 14 skills, 2 agents and 4 hooks; context-tools finds the pages for the change; knowledge lives in git, in the home repo and each repo; sources feed it, and the checks without an agent keep it true.'],
  ['02-setup', 'Setting up a product', 'Install; per repo the essentials; schema owners and read-only exports (a person runs them); the in-depth pages the first stories need; product flows; outside context; owners review. "What\'s next?" always names the next step.'],
  ['03-where-things-live', 'Where things live', 'One home repo per product; each repo keeps its own knowledge next to its code.'],
  ['04-multi-repo', 'One product, many repos', 'Product flows record only the contract between repos; the catalogue records who owns each schema; outside services get a context pack.'],
  ['05-story', 'A story, start to merge', 'Each step leaves something a person can review: a story pack, a plan, review findings, tests, pull request text.'],
  ['06-bug-fix', 'A bug, reproduce first', 'A failing test first, the root cause named, approval before the fix, and missing knowledge turned into a rule.'],
  ['07-context-stays-true', 'How the context stays true', 'Two checks during the chat, two without an agent; owners confirm meaning.'],
  ['08-pull-requests', 'Every pull request follows one structure', 'Work item to type, branch and title; review in a fresh chat; the CI check; a person approves.'],
  ['09-guardrails', 'Guardrails', 'Two hard lines: agents never push or approve, and never connect to a database. Six checks on everything agents produce.'],
];
const DECKS = [
  { out: 'v2-diagrams-6-slides.pptx', dir: 'v1', slides: V1, cover: 'AI context for our existing codebases · five diagrams · kit 2.9.1' },
  { out: 'v3-detailed-diagrams-10-slides.pptx', dir: 'v2', slides: V2, cover: 'AI context for our existing codebases · nine diagrams · kit 2.9.1' },
];

async function build({ out, dir, slides, cover }) {
  const OUT = path.join(ROOT, 'presentation', '2-for-management', out);
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE';
  pres.title = 'ctx kit: how it works';
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;
  pres.defineSlideMaster({ title: 'Cover', background: { color: '1F2937' }, objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.9, y: 2.4, w: 11.5, h: 1.3, fontSize: 44, bold: true, color: C.background1, align: 'left', valign: 'bottom', margin: 0 }, text: 'Title' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.9, y: 3.85, w: 11.5, h: 1.2, fontSize: 20, color: 'D1D5DB', align: 'left', valign: 'top', margin: 0 }, text: 'Subtitle' } } ] });
  pres.defineSlideMaster({ title: 'Diagram', background: { color: 'FFFFFF' }, objects: [] });
  pres.addSection({ title: 'Cover' });
  const s = pres.addSlide({ masterName: 'Cover', sectionTitle: 'Cover' });
  s.addText('ctx kit: how it works', { placeholder: 'title' });
  s.addText(cover, { placeholder: 'body' });
  s.addNotes(slides.map(x => x[1]).join(' · '));
  pres.addSection({ title: 'Diagrams' });
  for (const [file, title, note] of slides) {
    const d = pres.addSlide({ masterName: 'Diagram', sectionTitle: 'Diagrams' });
    d.addImage({ path: path.join(ROOT, 'presentation', '4-diagrams', dir, file + '.png'), x: 0, y: 0, w: 13.333, h: 7.5, altText: title, objectName: title });
    d.addNotes(note);
  }
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('wrote', path.relative(ROOT, OUT));
}

(async () => { for (const d of DECKS) await build(d); })().catch(e => { console.error(e); process.exit(1); });
