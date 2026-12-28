---
name: ctx-bug
description: Find and repair something that is wrong or too slow in this codebase, with a test that fails first. Use it for "X does not work", "this total is wrong", "customers cannot log in", "the page is slow", a pasted error or stack trace that should go away, a failing test, a bug ticket. Start it before reading code. Not for a question where nothing should change (ctx-explain), and not for behaviour that never existed (ctx-story).
---

# Bug

No `.ctx` folder in the repository? Then it does not use the kit yet. Do the work as usual, without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

Follow the seven steps in `../ctx-story/SKILL.md`: read it now. This is different for a bug:

1. **Brief.** What happens, what should happen, for whom, since when, with which record or input. Is something missing that decides where to look? Ask for it with choices: which screen, which message, which step.
2. **Look up** with `node .ctx/ctx.mjs start - --bug`. It also shows the last changes of the likely files. An error text or a class name: search for it first, it leads to the place.
   Read the known traps and rules it prints. Sometimes the application does what a rule says, and the report is a wish. Then say so, show the rule, and offer a story.
3. **Show it.** Write a test that fails because of the bug, before you repair anything. Run `check --before -- <test command>`.
   Too slow: measure it first, with the number of queries, rows or calls, and use that number as the proof.
   **You cannot show it?** Then do not repair on a guess. Say what you tried, name the two or three likely causes, and ask for what would decide between them: a log, a record, a time.
4. **Find the cause**, not the line where it shows. Ask why until the answer is a wrong decision in the code. Who else calls it? `node .ctx/ctx.mjs impact <file>`. The same mistake in a second place belongs to the same repair.
5. **Repair** as small as possible. No clean-up in the same change.
6. **What is already saved?** A bug that wrote wrong data leaves it there. Ask whether it has to be corrected.

It is `KIND bug`, or `KIND hotfix` when it goes to production outside the normal release. `names bug "<number and title>"` prints the branch.

**Then suggest one next step, and wait:** a review with `ctx-review`. Did the cause look right and was wrong? Offer to save it as a known trap (`ctx-rules`).
