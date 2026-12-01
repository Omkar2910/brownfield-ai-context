# Presentation material

Everything for explaining the ctx kit, as it is today (kit 2.9.1). Several versions are kept side by side for review;
the ones not chosen can be removed later.

```
presentation/
├── 1-for-you/            the detailed reference: every component, workflow, likely question
├── 2-for-management/     decks
├── 3-one-page/           one-page overviews
└── 4-diagrams/           the diagrams on their own, as images and editable draw.io files
```

## 1. For you: know every component

| File | What it is |
| --- | --- |
| [presenter-guide.md](1-for-you/presenter-guide.md) | The full reference: the one-minute version, every skill, agent, hook and command, the knowledge files, workflows, multi-repo, databases, outside context, guardrails, how each tool loads the kit, what we measured, where it fits, current limits, technical details (how the readiness score is calculated, page metadata, how the names check and every check work, pages-for, hooks, schema ownership, naming, packs, settings, MCP, installer, CI), 18 likely questions with answers, glossary |
| [presenter-guide.pdf](1-for-you/presenter-guide.pdf) | The same, 23 pages, for reading offline |

## 2. For management: decks

| File | Slides | Style |
| --- | --- | --- |
| [v1-overview-12-slides.pptx](2-for-management/v1-overview-12-slides.pptx) | 12 | Editable slides with text and visuals: problem, what it is, architecture, story, checks, multi-repo, guardrails, what we measured, where it fits, summary |
| [v2-diagrams-6-slides.pptx](2-for-management/v2-diagrams-6-slides.pptx) | 6 | Minimal: a cover and the five v1 diagrams |
| [v3-detailed-diagrams-10-slides.pptx](2-for-management/v3-detailed-diagrams-10-slides.pptx) | 10 | A cover and the nine v2 diagrams: components, setup, where things live, multi-repo, story, bug, checks, pull requests, guardrails |

Every slide has speaker notes.

## 3. One page

| File | Style |
| --- | --- |
| [v1-cards.png](3-one-page/v1-cards.png) · [v1-cards.drawio](3-one-page/v1-cards.drawio) | Light, card grid: who uses it, what agents run, the knowledge, inputs and checks, a story along the bottom |
| [v3-architecture.png](3-one-page/v3-architecture.png) · [v3-architecture.drawio](3-one-page/v3-architecture.drawio) | Same card style as v1, laid out as an architecture: five numbered zones with arrows (people and tools → the kit → knowledge; checks and sources), and panels for a story, the readiness score and guardrails |

## 4. Diagrams

| Set | Diagrams |
| --- | --- |
| [v1](4-diagrams/v1/) (minimal) | overview · where things live · story lifecycle · keeping context true · pull requests · [draw.io](4-diagrams/v1/ctx-kit-diagrams-v1.drawio) |
| [v2](4-diagrams/v2/) (detailed) | components · setup · where things live · multi-repo · story with outputs · bug fix · context stays true · pull requests · guardrails · [draw.io](4-diagrams/v2/ctx-kit-diagrams-v2.drawio) |

Each draw.io file has one page per diagram; open it at [app.diagrams.net](https://app.diagrams.net) or in the draw.io
desktop app or VS Code extension.

## Rebuilding

All of it is generated, so a wording change is an edit and a rebuild:

| Output | Built by |
| --- | --- |
| Diagrams v1 and v2 (PNG and draw.io) | `python3 tools/build-ctx-diagrams.py` |
| Diagram decks v2 and v3 | `node tools/build-diagram-deck.js` (needs the pptx skill's `apply_theme.js`, see the file) |
| 12-slide deck v1 | `node tools/build-deck.js` |
| One page v1 and v3 (PNG) | `tools/architecture-overview.html`, `tools/one-page-v3.html` (full-page screenshots) |
| One page v1 and v3 (draw.io) | `python3 tools/html-to-drawio.py`: converts each page so every card, step and row is one shape with its text inside, styled and aligned as in the image |
| Presenter guide PDF | `python3 tools/build-guide-pdf.py` |
