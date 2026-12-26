---
name: ctx-knowledge
description: Set up, add to, or repair this repo's AI context - AGENTS.md, confirmed facts, the word list and the checks. Use when asked to set up the context kit, save a rule or correction, adopt existing AI files, or fix errors from ctx verify.
---

# Knowledge

Write down only what an AI tool cannot find in the code. Long or outdated context makes results worse, so every line must be
true, testable and needed. A person confirms every rule. You never invent one.

## Set up a repo
1. `node .ctx/ctx.mjs adopt` shows the AI files the team already has. Keep what is right. Leave their own skills alone.
2. Make the checks work. In `.ctx/config.json`, `checks` holds build, lint and type check, and `tests` says how to run
   chosen test files. Run each once. A repo without a working check is not ready for AI changes, so tell the person first.
3. Ask the person, in one message, with what you found as the suggested answer:
   - What do reviewers correct again and again?
   - What looks wrong in the code but is deliberate?
   - Where must a person agree before any change (money, access, personal data, released migrations)? Goes in `ask`.
   - Which old code should nobody copy? Goes in `legacy`.
   - Which words do users say that differ from the names in the code?
4. Fill in `AGENTS.md` from the answers. Under 100 lines. Commands you ran, traps with a reason, nothing about folder layout.
5. Save rules as facts, words in `.ctx/terms.md`. Then `node .ctx/ctx.mjs verify` until there are no errors.
6. With several repos: `map --write` in each, collect the maps in one folder, set `map.org` to it, and run `join`.

## Save a rule or correction
Choose the strongest form that fits:
1. **A test or lint rule** when a machine can check it. Then no text is needed.
2. **A fact** in `.ctx/facts/<name>.md`, copied from `_example.md`, when it applies to some files or some tickets.
3. **A line in `AGENTS.md`** only when it applies to almost every task.

Show the person the exact text. Save it only after a yes, with their name as `owner`. Change an existing fact instead of adding
a second one on the same rule.

## Repair
Run `verify`. For each error, look at the code now. If the rule still holds, fix the name or path. If the code changed on purpose,
ask the owner whether the rule changed too. If nobody knows, delete it: a wrong rule is worse than none.
