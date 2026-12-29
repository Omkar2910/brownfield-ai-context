---
name: ctx-architecture
description: Show and judge the architecture as it is built today - big picture, building blocks, data model, dependencies, cycles, hidden couplings - for one application or the whole product. Use it for "show me the big picture", any request for a diagram or drawing and for "how do the applications connect" or "what is wrong with the structure". Not for choosing a new structure (ctx-design) or a list of what to repair (ctx-health).
---

# Architecture

No `.ctx` folder in the repository? Then it does not use the kit yet. Answer from the code without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

The pictures and lists are made from the code, the explanations were written from it. Your part is to choose the right one, check it, and say what it means.

1. Choose the level:

   | Question | Where |
   |---|---|
   | How do the applications connect? | `product.md` in the product context: "System overview", "Around each application". `node .ctx/ctx.mjs sync` prints the folder |
   | What is around this application, which parts run, how is it built inside? | `docs/catalog/architecture.md`: "What is around it", "Parts that run", "Blocks inside", "What each block is for" |
   | How does a request go through it? | `architecture.md`: "One request, step by step", "How a request runs" |
   | Where does new code go, and what is odd here? | `architecture.md`: "Where new code goes", "What stands out, and why" |
   | What holds two parts together? | `architecture.md`: "Blocks that need each other", "Places that cross a boundary" |
   | How does the data fit together? | `docs/catalog/data.md`: "Data model". One table: `node .ctx/ctx.mjs impact <table>` |
   | What is wrong or old in the code? | `docs/catalog/health.md`, `security.md`, and "To be repaired" in `traps.md` |
   | Which screens are there, and what do they call? | `docs/catalog/screens.md` |
   | Where does it run? | `docs/catalog/operations.md` |
   | Who sends and hears which event? | `docs/catalog/events.md`, and "Events between applications" in `product.md` |

2. Check it. Open the code behind the two or three links that matter most for the question. A number on an arrow counts files, not importance. Read "What the scripts could not read" (`application.md`), "Not complete" on the pages, and "Not matched" first: they show where the picture has holes.
3. Say what it means:
   - Blocks that use each other in both directions, and links that skip a layer.
   - Applications that read tables of others directly. They break without a compile error.
   - One application that many others depend on.
   - The most important risk for what the person wants to do, and the smallest step that lowers it.
4. Problems in the existing code: name the three that hurt most and why, not the whole list. Offer to write them under "To be repaired" in `traps.md` (`ctx-health`).
5. For a rule that must hold ("rest never uses the repository directly"), propose a test in a tool the team can run in its build, such as ArchUnit, Dependency-Cruiser or NetArchTest. A written rule alone is soon broken.

Show the Mermaid picture in your answer, cut to the part that matters, with at most 15 boxes. Keep "as it is" and "as it could be" in two pictures. Change no files unless asked. A decision does not go on this page but into `docs/catalog/decisions.md`, after the person agreed.

**Then suggest one next step, and wait:** an explanation is missing on the page: `ctx-detail-pages`. Else a health check (`ctx-health`), or `ctx-design` when the person wants another structure.
