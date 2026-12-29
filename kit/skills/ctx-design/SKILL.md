---
name: ctx-design
description: Decide how the code should be structured in future - split or merge a service, a new module, move to another technology, change how applications talk to each other, plan the rebuild of an old part. Shows the structure as it is, two or three options and saves the decision. Use it for "we want to split this service", "how should we build this", "should we move this to events", "plan the migration". Not for a picture of today (ctx-architecture), and not for the look of a screen (ctx-screen).
---

# Design

No `.ctx` folder in the repository? Then it does not use the kit yet. Take the structure from the code, without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

1. **What for?** What is impossible, slow or risky today, with one example? What must not change, and what is the limit in time and people? Ask only what is missing, at most four questions, with choices.
2. **As it is.** Read `docs/catalog/architecture.md` and `decisions.md`, and `node .ctx/ctx.mjs impact` for the parts in question. There may be a reason why it is like this. Open the code at the two or three places that decide. Show one picture with at most 15 boxes, and mark what hurts.
3. **Two or three options.** One of them is always the smallest change that helps. For each: a picture, what gets better, what gets worse, which applications and tables it touches, the first step, and how to go back. Compare them in one table by what the person said in step 1. Facts about a product or a version: from its official documentation, with the link.
4. **Recommend one** and say what would change your mind. The person decides.
5. **Save the decision** in `docs/catalog/decisions.md`: what, why, what was refused, who, when. The form of a row is in `.ctx/pages/decisions.md`. Then `node .ctx/ctx.mjs save`.
6. **The way there**, in steps that each leave a working application. Old and new run side by side until the last user has moved. Shared tables are the hard part: say who owns each table on the way. Write larger steps under "To be repaired" in `traps.md`.
7. A border that must hold becomes a test, such as ArchUnit, Dependency-Cruiser or NetArchTest.

Change no code.

**Then suggest one next step, and wait:** the first step, with `ctx-refactor` or `ctx-story`.
