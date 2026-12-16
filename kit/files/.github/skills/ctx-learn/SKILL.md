---
name: ctx-learn
description: Turn a mistake, review comment, incident or repeated question into a short context rule in the right file, with a reason and anchor. Use when asked to "learn from this", "remember this rule", "add a rule", "the agent got X wrong", or after correcting an agent.
---

# Context learn

Goal: fix a gap in the context once, for everyone, without bloating it. `ctx-story` calls this at the end of
a story with at most 3 lessons; a person can also call it at any time.

**Guardrails:** a rule comes from a person's correction, an accepted review finding or an incident, never
from the agent's own guess. A person approves each one before it is saved. One case is not a pattern: if it
happened once and may be a one-off, ask whether it is a rule or an exception. A new rule that contradicts an
existing one replaces it only after the person says which is right. Every rule names the code it is about, so
the check flags it when that code goes, and a rule nobody can explain is removed in the next prune.

## Steps
1. **Understand what happened.** From the user's message or the recent conversation: what was done, what
   was right instead, and why. If the reason is unclear, ask; a rule without a reason is often misapplied.
2. **Check it isn't already covered.** Search `AGENTS.md`, the rule files (`.github/instructions/`,
   `.claude/rules/`) and `docs/context/`. If a line covers it but was missed, make that line clearer instead.
3. **Pick the narrowest place** (stop at the first match):
   - true for almost every task and costly to get wrong → `AGENTS.md`, "Rules that are not obvious"
   - only for certain files → the matching rule file (create one with a tight glob if none fits). If the
     repo is also used with Codex, which reads only `AGENTS.md` files, put it in a nested `AGENTS.md` in
     that folder instead.
   - a trap in one area, with history → `AGENTS.md` "Traps" (or `docs/context/known-traps.md` if the repo has it)
   - a fact about one table → its page in `docs/context/data/tables/` if the repo has table pages, outside
     the generated markers; otherwise a rule file for the data-access code
   - a word people use that the code does not ("borrower" for `Client`) → a row or an extra term in the term
     map (`docs/context/glossary.md`, or the home repo's `context/glossary.md` for a product-wide word)
   - a context page the agent should have opened but did not → make its "Where to look" line in `AGENTS.md`
     name the task in the words this story used (or add the line if the page had none: `context-tools routes`)
   - a multi-step procedure → suggest a new skill instead of a rule
   - only about the current task → do not add it to permanent context; say so
   - true for every repo in the organisation → do not add it here; draft it for the org context repo
4. **Write one line.** `<rule>. <reason in a few words>.` Name the code it is about in backticks
   (`OrderService.remove`, `orders.deleted_at`), so agents find it by those names and the check warns when
   the code drops them; add `[anchor: <path>]` only when there is no name to point at. No generic advice.
5. **Check the budget.** Run `node .ai-kit/context-tools.cjs status`. If `AGENTS.md` is over ~100 lines,
   propose a line to move to a scoped file or `docs/context/` in exchange.

**Product workspace:** when this repo has no `.ai-kit/context-tools.cjs`, the tool is in the home repo:
run `node <home>/.ai-kit/context-tools.cjs <command> --repo <this repo>` instead.

## Finish
End your reply with this block, filled in:
- **What changed:** the file and the line added or changed, as a diff, and why that file.
- **Checks:** `status` (AGENTS.md lines, always-on tokens).
- **Next:** commit it with the current change or in a small context pull request.
