---
name: ctx-discover
description: Set up or refresh the context of this codebase, write down its business rules, known traps, glossary, the way the team does things, decisions and flows, or say how ready it is for AI. Use it for "set this up", "create the context", "refresh the context", "extract the business rules", "write down the known traps", "which libraries do we use", "how ready are we", "review the context", when someone answers an open question about a rule, when docs/catalog is out of date or verify reports an error, and when the person states a rule or corrects you ("remember that", "always", "never", "we do it this way").
---

# Discover

The scripts read the code. You check what they found and ask people for what is not in the code. You never invent a rule, an owner or a meaning.

## No `.ctx` folder yet
The installer is `install.mjs` in the kit's own folder, two folders above this file. Run `node <that path> <repository> --dry-run`, tell the person in two lines what it adds,
and run it without `--dry-run` on a new branch. Several repositories open? Give all of them in one command. No pipeline and no address are needed. It says when an older version of the
kit is there: see "From an older kit". No installer there? The commands are copied files: ask who set up the kit. Then continue below, one repository after the other.

## Set up a repository
1. Run `node .ctx/ctx.mjs catalog`, unless the installer just did. Read the section "What the scripts could not read" in `docs/catalog/application.md`. When the team has its own
   annotations for events, reports or access, add them to `catalog` in `.ctx/config.json` and run it again:
   `"events": [{ "annotation": "SendsEvent", "event": "name", "topic": "TOPIC" }], "reports": [{ "annotation": "Report" }], "access": ["AllowedFor"]`.
   Tables: are they all there? Compare the number with what the team knows. Migrations are missing or not up to date: ask for an export of the structure (no data), put it into the repository and name it in `catalog.schema`. `docs/SET-UP.md` of the kit has the query.
2. Compare five lines with the code: two endpoints, one table, one event, one setting. Tell the person when something is wrong or missing.
3. Make the checks work. In `.ctx/config.json`, `checks` holds build, lint and type check, and `tests` says how to run chosen test files. Run each once.
4. Look at AI files the team already has (`AGENTS.md`, `CLAUDE.md`, Copilot instructions, skills). Keep what is right. `verify` shows what is wrong in them.
5. Ask the person. All seven questions, in two rounds. Your suggestion comes first, taken from the code or the Git history, and is never "I don't know". Use the choices of your tool: `AskUserQuestion` in Claude Code, `askQuestions` in Copilot in VS Code. No such tool: a numbered list, and wait for the answer. "I don't know" is always the last option. Save every part of the answer: each place they name becomes a pattern in `ask`.

   | Question | Options | Saved in `.ctx/config.json` or as a rule |
   |---|---|---|
   | Who owns this application? | the team from `CODEOWNERS`, else the most active people in the Git history (not when the copy is shortened: `git rev-parse --is-shallow-repository`), another | `application.owner` |
   | What is its id in the application list, and who uses it? | an id you found in the code or the deployment files, "no list" | `application.id`, `application.users` |
   | What happens when it is down for a day? | customers or money are hit (high), staff work around it (medium), hardly noticed (low) | `application.criticality` |
   | What is planned for it? | actively built, only kept running, to be replaced | `application.lifecycle` |
   | Where must a person agree before a change? | the folders you found for money, access, personal data and tables; nowhere. Several can be right | `ask` |
   | Which old code should nobody copy? | the folders you found with the oldest style; none | `legacy` |
   | What do reviewers correct again and again? | two things you saw done differently in the code, nothing | trap, or rule |

   Write `application.purpose` yourself, one sentence in the words of the business, and show it.
6. Write `AGENTS.md`: under 100 lines, commands you ran. Then `node .ctx/ctx.mjs catalog`, and `verify` until there are no errors.
   `catalog` names the kinds of files that it could not read. Tell the person the first three, and say that these parts are on no page.
7. Several repositories: see "All applications together".
   At the end: `node .ctx/ctx.mjs doctor`. Repair what it calls `FIX`, and tell the person what is left.
8. Offer the pages that people and you write together, in this order: business rules, known traps, patterns, glossary, decisions, flows. Each is worth it on its own. Ask which to do now (all, rules and traps, only rules, later).

## Write down the business rules
`docs/catalog/rules.md` holds what the code decides, each rule with its place and test, and the questions only a person can answer. Follow `references/business-rules.md`.
In a large application, let the `ctx-analyst` agent read, one per part of the code, so that this chat stays small. It returns rows and open questions. You save the rows and ask the person yourself: an agent cannot.

## Write down traps, patterns, glossary, decisions and flows
Follow `references/written-pages.md`. It has the format of each page and where to look. You write what you can show, with status `code`. Only a person makes it `confirmed`.

## All applications together
Repositories that lie next to each other read each other directly, so `impact` knows the other side without any set-up. No repository for the whole product is needed.
- They are opened together in one folder: `node .ctx/ctx.mjs workspace` once. It writes `AGENTS.md` in that folder, so that the tool knows the repositories when it opens the folder. `refresh` keeps it up to date.
- Which other applications belong to the product, also those that are not here? Ask, and write their names into `product.applications` in `.ctx/config.json`. Then every answer says which of them it could not look at.

For the overview of all applications, and for people who open only one repository, there can be a product context: a folder or Git repository. It holds one short `connections.md` for each application,
with what it offers, uses and owns. It is not a copy of the pages.
- Not there: `node .ctx/ctx.mjs refresh --new <folder>`, for example `../product-context`. A folder inside an existing repository is fine.
- There: `node .ctx/ctx.mjs refresh`. It makes the pages new in every open repository and renews the connections of those whose main branch is clean. Say which it left out and why.
- The patterns list and the words of the business belong there: one list for the whole product. Each repository keeps only what is different in it.
- Traps, decisions and flows that belong to several applications go into files with the same names in that folder.

## Ready for AI?
1. `node .ctx/ctx.mjs verify`, then `readiness`. It writes `docs/catalog/readiness.md`: a suggested rating per topic, with what is there and what is missing. Never change a rating by hand to look better.
2. Tell the person the stamp, the three lowest topics, and the smallest step for each. Offer to do them.
3. Topics reach "strong" only when a person looked at the page. Go through a page with them: show five lines and the code behind each, correct what is wrong. After their yes: `node .ctx/ctx.mjs review <page> --by "<their name>"`. Never say it for them.

## From an older kit
`docs/context` and `.ai-kit` come from version 4. Nothing is thrown away:
1. Read the pages in `docs/context`. What the generated pages already say: leave it out. A rule goes to `rules.md`, a trap to `traps.md`, a word to `glossary.md`, a reason to `decisions.md`, a sequence to `flows.md`. Each with its place in the code. Status `confirmed` only when the old page names who said so.
2. `save` and `verify`. Show the person the few lines that no longer fit the code.
3. After their yes, run the installer with `--replace-old`, and take out `docs/context` in a commit of its own.

## Save a rule or correction
A rule the code already shows belongs in `docs/catalog/rules.md`: give its row the status `confirmed <name> <date>`. For anything else choose the form that fits: a test or lint rule when a machine can check it. "It looks right but it is not": `traps.md`. "We do it this way because": `decisions.md`.
Which library or way to use: `patterns.md`. A business word: `glossary.md`. A rule with a date when it must be looked at again, such as a law: a file in `.ctx/facts/` copied from `_example.md`. A line in `AGENTS.md` only when it applies to almost every task.
Show the person the exact text and ask for the yes with choices (save it, change it, do not save). Save it only after a yes, with their name from `git config user.name` as `owner`. Change an existing rule instead of adding a second one.

## Repair
Run `verify`. "Does not fit the code": run `catalog` and commit. For a rule, look at the code now. If it still holds, fix the name or path. If the code changed
on purpose, ask the owner. The code behind a business rule changed: read it, correct the row, then `save <id>`. The same for the other written pages. Never save without reading. If nobody knows, delete it: a wrong rule is worse than none.
