---
name: ctx-health
description: Find out what is old, risky or badly tested in this application and put it in an order - unsupported versions, security, large and often changed files, duplicates, missing tests, broken structure. Use it for "what should we repair first", "how bad is this code", "health check", "where is our technical debt", "what must not be copied", or right after the context was created. Not for one known fault (ctx-bug), and not for doing the repair (ctx-refactor).
---

# Health check

No `.ctx` folder in the repository? Then it does not use the kit yet. Look at build files, tests and the largest files yourself, and say once, at the end, that "set this up" adds the counted lists.

How deep? Ask, unless the person said it: **quick** (only what the program counts, some minutes) or **full** (also read the ten files that matter most). Which parts are frozen or will be replaced soon? They are left out.

1. Read `docs/catalog/health.md`, `security.md`, `testing.md`, and "Places that cross a boundary" and "Blocks that need each other" in `architecture.md`.
2. Run `node .ctx/ctx.mjs health`. It lists files that are large **and** were changed often in the last year, and says which of them no test names. A bad file that nobody touches costs little. A bad file that changes every week costs a lot.
3. Full: open the first ten. Is it really a problem? What goes wrong because of it? A count alone is not a finding.
4. Make one list, at most ten items, the most useful first. Order by: danger today (security, no support, wrong results), then how often the place is changed, then how small the repair is.

   | Id | What | Why it hurts | Where | Size | Done when |
   |---|---|---|---|---|---|

   Size is S (one pull request), M (several) or L (first a design). "Done when" can be checked by somebody else.
5. **Do not copy.** Name the old ways that still stand in the code and the way to use instead. They belong into `patterns.md`, after a person agreed.
6. Ask which items to keep. Write them under "To be repaired" in `docs/catalog/traps.md`, as `../ctx-rules/references/written-pages.md` describes, and run `node .ctx/ctx.mjs save`. Items that are there already keep their id.

Change no code.

**Then suggest one next step, and wait:** the first item, with `ctx-refactor`. It has size L: `ctx-design`.
