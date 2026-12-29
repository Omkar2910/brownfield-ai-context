---
name: ctx-explain
description: Answer a question about this codebase, with a file and line for every statement - what it does, how something works, where something is, who uses it, why an error appears. Use it for any such question, also a short one or a pasted error ("what does this repo do", "why is this failing", "where do we check X"). Nothing is changed. When the person also wants it fixed, use ctx-bug. What a planned change would break is ctx-impact.
---

# Explain

No `.ctx` folder in the repository? Then it does not use the kit yet. Answer from the code without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

1. Run `node .ctx/ctx.mjs start "<the question>"`, and `find <words>` for names in it. `WEAK MATCH` means its files are a guess: ask which screen or message is meant, or search with the names used in the code.
2. The lines under "Explained in" name an explanation that was written before: read it first, then check it in the code.
   Follow the code from where it enters (screen, endpoint, event, job) to where it ends (table, event, answer). Open each file. Do not stop at the first match, and do not use the catalogue as proof: it only shows where to look.
   For a screen, `docs/catalog/screens.md` has its files, fields and calls. A flow in `flows.md` gives you the order of steps, not the proof.
   One endpoint, screen or event from start to end: `node .ctx/ctx.mjs feature "POST /orders"` prints its steps, tables, rules, events and tests.
   **"Why does this happen" can have more than one cause.** Go through every rule and trap that the lookup printed, and through each place on the path that refuses or stops. Say which of them can cause it, not only the first that fits.
3. Other applications in the path: use the lines under "Other applications". If their code is not on this computer, say that this part was not read.

Answer in this order:
- **Short answer**, two or three sentences in plain words.
- **Step by step**, each step with `file:line`.
- **A picture** when there are more than three steps or more than one application: a Mermaid `sequenceDiagram` with at most 12 arrows. Only arrows you saw in the code.
- **Rules that apply**, with who confirmed them. For "what are the rules" start from `docs/catalog/rules.md`, and say which are not confirmed. A known trap on the way belongs here too.
- **Not sure**: what you did not find or could not open.

Change no files. When the person wants to keep the explanation, it becomes a page about this feature or a part of a page: `ctx-detail-pages`.

**Then suggest one next step, only when there is one:** save a rule or trap you came across (`ctx-rules`), keep a long explanation as a page (`ctx-detail-pages`), or repair what you found (`ctx-bug`).
