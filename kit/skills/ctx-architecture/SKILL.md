---
name: ctx-architecture
description: Show and judge the architecture as it is built today - big picture, building blocks, data model, dependencies, cycles, hidden couplings - for one application or the whole product. Use it for "show me the big picture", any request for a diagram or drawing, questions like "what breaks if we split or replace X", and before a large refactoring.
---

# Architecture

No `.ctx` folder in the repository? Then it does not use the kit yet. Answer from the code without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

The pictures and tables are made from the code. Your part is to choose the right one, check it, and say what it means.

1. Choose the level:

   | Question | Where |
   |---|---|
   | How do the applications connect? | `product.md` in the product context: "System overview", "Around each application". `node .ctx/ctx.mjs sync` prints the folder |
   | How is this application built? | `docs/catalog/application.md`: "Architecture", "Patterns found", "Building blocks" |
   | How does the data fit together? | `docs/catalog/data.md`: "Data model" |
   | Who sends and hears which event? | `docs/catalog/events.md`, and "Events between applications" in `product.md` |

2. Check it. Open the code behind the two or three links that matter most for the question. A number on an arrow counts files, not importance. Read
   "What the scripts could not read" and "Not matched" first: they show where the picture has holes.
3. Say what it means:
   - Blocks that use each other in both directions, and links that skip a layer.
   - Applications that read tables of others directly. They break without a compile error.
   - One application that many others depend on.
   - The most important risk for what the person wants to do, and the smallest step that lowers it.
4. For a rule that must hold ("rest never uses the repository directly"), propose a test in a tool the team can run in its build, such as ArchUnit, Dependency-Cruiser
   or NetArchTest. A written rule alone is soon broken.

Show the Mermaid picture in your answer, cut to the part that matters, with at most 15 boxes. Keep "as it is" and "as it could be" in two pictures. Change no files
unless asked. The files in `docs/catalog` are overwritten by the scripts, so decisions go into the team's own place for them.
