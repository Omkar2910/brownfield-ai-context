---
name: ctx-rules
description: Write down what this application decides and what only people know - business rules, known traps, patterns (which library or way to use), glossary, decisions, flows - and save a rule or a correction. Use it for "extract the business rules", "write down the known traps", "which libraries do we use", "write the glossary", when somebody answers an open question about a rule or confirms one, and when the person states a rule or corrects you ("remember that", "always", "never", "we do it this way"). Not for a question about how something works (ctx-explain).
---

# Rules, traps and words

You write what you can show in the code, with status `code`. Only a person makes it `confirmed`. You never invent a rule or a meaning.

No `.ctx` folder in the repository? Then it does not use the kit yet. Offer to set it up first (`ctx-setup`), because the pages need its program. It lies in the kit's folder: when it is not in your list, ask for that folder and follow `kit/skills/ctx-setup/SKILL.md` there.

Which page? Named in the request: that one. Not named: ask with choices (rules and traps, only rules, patterns, glossary, decisions, flows).

## Write down the business rules
`docs/catalog/rules.md` holds what the code decides, each rule with its place and test, and the questions only a person can answer. Follow `references/find-business-rules.md`. The form of the page is `.ctx/pages/rules.md`.
In a large application, let the `ctx-analyst` agent read, one per part of the code, so that this chat stays small. It returns rows and open questions. You save the rows and ask the person yourself: an agent cannot.

## Write down traps, patterns, glossary, decisions and flows
Each page has a reference page with its form, an example and where to look: `.ctx/pages/traps.md`, `patterns.md`, `glossary.md`, `decisions.md` and `flows.md`. What `Where` and `Status` mean stands in `.ctx/pages/README.md`. After writing: `node .ctx/ctx.mjs save`. You write what you can show, with status `code`. Only a person makes it `confirmed`.

## Save a rule or correction
A rule the code already shows belongs in `docs/catalog/rules.md`: give its row the status `confirmed <name> <date>`. For anything else choose the form that fits: a test or lint rule when a machine can check it. "It looks right but it is not": `traps.md`. "We do it this way because": `decisions.md`.
Which library or way to use: `patterns.md`. A business word: `glossary.md`. A rule with a date when it must be looked at again, such as a law: a file in `.ctx/facts/` copied from `_example.md`. A line in `AGENTS.md` only when it applies to almost every task.
Show the person the exact text and ask for the yes with choices (save it, change it, do not save). Save it only after a yes, with their name from `git config user.name` as `owner`. Change an existing rule instead of adding a second one.

**Then suggest one next step, and wait:** confirm the rules that nobody has checked, five at a time, the ones with money, access or personal data first.
