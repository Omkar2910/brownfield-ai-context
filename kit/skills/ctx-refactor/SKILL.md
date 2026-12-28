---
name: ctx-refactor
description: Improve existing code without changing what it does, in small tested steps - clean up, split a large class, remove duplicates or dead code, replace an old library, upgrade a framework or language version, close a security finding in a dependency. Use it for "refactor this", "clean this up", "upgrade Spring Boot", "repair item R-2", "take care of the first point of the health list", "get rid of this old way". Not for choosing a new structure (ctx-design), and not when the behaviour should change (ctx-story).
---

# Refactor

No `.ctx` folder in the repository? Then it does not use the kit yet. Do the work as usual, without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

Follow the seven steps in `../ctx-story/SKILL.md`: read it now. This is different when the behaviour must stay:

1. **Brief.** One item. From the list "To be repaired" in `docs/catalog/traps.md`: take its row with "Done when". Several wishes: ask which one first.
   Write down what must stay the same: answers, messages, saved data, events, speed.
2. **Is it safe to touch?** Read "Tests for each block" in `docs/catalog/testing.md`, and run `node .ctx/ctx.mjs impact <files>`. Where no test runs through the code, first write tests that record what it does today, also the odd parts. They must pass on the old code. Leave a mistake you find as it is, and report it: repairing it is a bug fix of its own.
3. **Cut it into steps.** Each step leaves a working application, can be merged alone, and is small enough to review in one sitting. Show the list and ask for a yes when there is more than one.
   An upgrade: the ecosystem's own migration tool first, such as OpenRewrite, `ng update` or the .NET Upgrade Assistant. Read the official notes for each version you pass. One large version at a time.
   A replacement: new way beside the old one, move the callers one group after another, remove the old one last.
4. **One step**, then `check`, then `node .ctx/ctx.mjs note "Step 2 of 5 is done: …"`. In a new chat `resume` shows where it stands. The recorded tests pass unchanged. A test had to be changed? Then the behaviour changed: stop and ask.
5. **Hand over** with `KIND refactoring`, `KIND upgrade` or `KIND security`. List the remaining steps. The item is only `done` in `traps.md` when its "Done when" is true. Otherwise write how far it is.

A new way that everybody should follow from now on is a row in `patterns.md`, with the old way under `Not`.

**Then suggest one next step, and wait:** a review with `ctx-review`, or after it the next step or item of the list.
