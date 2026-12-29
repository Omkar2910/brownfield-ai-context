---
name: ctx-create-context
description: Create the context of a codebase once, and keep it up to date - the pages made from the code, the architecture page, AGENTS.md, working checks and three questions to a person. Also connects several applications, adds the file of another team's service, and repairs pages that no longer fit. Use it for "create the context", "make this repository ready to work with AI tools", "refresh the context", "the pages are out of date", or when verify or doctor reports an error.
---

# Create the context

The program reads the code and fills the lists. You write the explanations, from the code and with their place. People are asked only what no code shows. Never invent an owner, a reason or a meaning.

No `.ctx` folder in the repository? Then the kit is not installed. Offer `ctx-setup` first. It lies in the kit's folder: when it is not in your list, ask for that folder and follow `kit/skills/ctx-setup/SKILL.md` there.

| What is asked | Go to |
|---|---|
| No `docs/catalog/rules.md` and no `AGENTS.md` with commands yet | "Create it" |
| The pages are behind the code | "Refresh" |
| `verify` or `doctor` reports an error | "Repair" |
| Several applications, or an overview of the product | `references/several-applications.md` |
| A service of another team, or a file for the teams that call us | `references/services-of-other-teams.md` |
| Explanations in more pages, or a page about one feature | `ctx-detail-pages` |

Several repositories: one after the other, the one that others depend on first.

## Create it

1. **Make the pages.** `node .ctx/ctx.mjs catalog`. It is safe to repeat.
2. **Close the gaps.** Read "What the scripts could not read" in `docs/catalog/application.md`. Tell the person the first three kinds of files, and that these parts are on no page. A page with a section "Not complete" names files that look like endpoints, tables, screens or calls: open them, and write what they offer into a part of that page that is written by hand.
   - Tables are missing: ask for an export of the structure, without data. Put it into the repository and name it in `catalog.schema` in `.ctx/config.json`.
   - The team marks events, reports or access with its own annotations: name them, for example `"catalog": { "events": [{ "annotation": "SendsEvent", "event": "name", "topic": "TOPIC" }], "reports": [{ "annotation": "Report" }], "access": ["AllowedFor"] }`.
   - Run `catalog` again after each of them.
3. **Compare with the code:** two endpoints or screens, one table, one setting. Say what is wrong or missing.
4. **Make the checks work.** In `.ctx/config.json`, `checks` holds build, lint and type check, and `tests` says how to run chosen test files. Run each once. There are two build tools, such as Maven and Gradle? Keep the one the team uses. One cannot run here: say which and why, and do not write it into `AGENTS.md`.
5. **Write the architecture page.** Read `.ctx/pages/architecture.md` and fill its written parts in `docs/catalog/architecture.md`, and "What it is for" in `application.md`. How to write a part stands in `.ctx/pages/README.md`. Then `node .ctx/ctx.mjs save`, until it has nothing to correct. It prints the code line behind each new place: compare every one with your statement.
6. **Write `AGENTS.md`** as `.ctx/pages/agents.md` shows: under 100 lines, only commands you ran.
7. **Ask the three questions**, and show the short list to correct: `references/three-questions.md`.
8. **Check.** `catalog` once more, then `verify` until there are no errors, then `doctor`: repair what it calls `FIX`.
9. **Tell the person** in at most ten lines: what was created, what is missing, what is "not known from the code". They read `AGENTS.md` and `architecture.md`, that is ten minutes. After their yes to a text, its status becomes `confirmed <name> <date>`.

**Then ask what is next, with choices, and wait:**

| Choice | Skill |
|---|---|
| Write down the business rules and traps. Suggest this one first | `ctx-rules` |
| Explain more pages: data, endpoints, operations, tests, one feature | `ctx-detail-pages` |
| A health check: what should be repaired first? | `ctx-health` |
| Nothing more | Say how to start: with a story, a bug or a question |

## Refresh
`node .ctx/ctx.mjs refresh` renews the lists in all open repositories. What people wrote stays. Then `node .ctx/ctx.mjs pages`: where it says `CODE CHANGED`, read that code, correct the text, and `save <id>`. Parts of `architecture.md` are missing, or `AGENTS.md` is still the empty form: write them, steps 5 and 6 above. Never write a page new that is there already.

## Repair
`verify` names the page and the line.

- **"Does not fit the code"** on a page made from the code: run `catalog` and commit.
- **A row or part that was written:** read the code there now. It still holds: correct the name or the path. The code changed on purpose: correct the text, then `save <id>`. It was confirmed by a person: ask that person, or set it back to `code`. Nobody knows: take it out, because a wrong rule is worse than none.

Never run `save <id>` without reading the code. **Then suggest one next step, and wait:** the rows whose code changed (`ctx-rules`), else nothing.
