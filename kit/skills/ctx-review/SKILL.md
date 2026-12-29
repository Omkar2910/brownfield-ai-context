---
name: ctx-review
description: Review a change with fresh eyes before it is merged - the current change, a branch or a pull request - against its request, the business rules and the other applications. Use it for "review this", "is this ok to merge", "check my change", "look at pull request 123". Changes nothing. Not for judging the whole application (ctx-health) or its structure (ctx-architecture).
---

# Review

No `.ctx` folder in the repository? Then review as usual, without the `ctx.mjs` commands, and say once, at the end, that "set this up" adds the rules and the other applications to a review.

1. What is reviewed? The current change, else the branch or pull request the person named: get its diff and its starting commit. What should it do? Take the ticket, the text of the pull request, or ask in one line.
2. Start the `ctx-reviewer` agent with the request, the starting commit and the changed files. It has not seen how the change was made, and that is the point. No such agent in your tool: do it yourself, as if you saw the change for the first time: each acceptance point with a real, an empty, a wrong and a not allowed value; would its test fail without the change; `node .ctx/ctx.mjs impact` for places and applications that need the same change; rules, traps and patterns it touches; access, personal data, money, existing rows, two requests at once.
3. Check each finding in the code before you pass it on. Drop what you cannot show.
4. Give them in this order, each with file and line, the input that breaks it, and what happens:
   - **Must be fixed**: wrong result, broken rule, open access, a caller that breaks
   - **Should be fixed**: missing proof, a second way for something the patterns list settles
   - **Question**: what only the author or the business can answer

   Nothing found: say what you checked, and what you could not.

Change no files, and send no comment to the pull request unless the person asks for it.

**Then suggest one next step, and wait:** repair the findings (`ctx-story` or `ctx-bug`), starting with the first. Nothing to repair: the push.
