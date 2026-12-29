---
name: ctx-create
description: Create or refresh the context of this codebase - install the kit in a repository, write the pages about architecture, data, endpoints and screens, connect several applications, add the file of another team's service, repair pages that no longer fit. Use it for "set this up", "create the context", "make this repository ready to work with AI tools", "refresh the context", "the pages are out of date", or when verify or doctor reports an error.
---

# Create the context

The program reads the code and writes the pages. You check them, and ask people for what the code does not show. Never invent an owner or a meaning.

| What is asked | Go to |
|---|---|
| No `.ctx` folder in the repository | "Install", then "Set up a repository" |
| The kit is there, but no `docs/catalog/application.md` | "Set up a repository" |
| Several applications, or an overview of the product | `references/several-applications.md` |
| A service of another team, or a file for the teams that call us | `references/services-of-other-teams.md` |
| The pages are behind the code | `node .ctx/ctx.mjs refresh`. It renews all open repositories |
| `verify` or `doctor` reports an error | "Repair" |

## Install

1. The installer is `install.mjs` in the kit's own folder, two folders above this file. Not there? The commands were copied into the repository: ask who set up the kit.
2. Run `node <that path> <repository> --dry-run`. Several repositories are open: name all of them in one command.
3. Tell the person in two lines what it adds. Then run it without `--dry-run`, on a new branch.

It needs no pipeline and no address. Set up one repository after the other.

## Set up a repository

1. **Make the pages.** `node .ctx/ctx.mjs catalog`, unless the installer just did.
2. **Close the gaps.** Read "What the scripts could not read" in `docs/catalog/application.md`. Tell the person the first three kinds of files, and that these parts are on no page.
   - Tables are missing: ask for an export of the structure, without data. Put it into the repository and name it in `catalog.schema` in `.ctx/config.json`.
   - The team marks events, reports or access with its own annotations: name them in `.ctx/config.json`, for example `"catalog": { "events": [{ "annotation": "SendsEvent", "event": "name", "topic": "TOPIC" }], "reports": [{ "annotation": "Report" }], "access": ["AllowedFor"] }`.
   - Run `catalog` again after each of them.
3. **Compare with the code:** two endpoints, one table, one event, one setting. Say what is wrong or missing.
4. **Make the checks work.** In `.ctx/config.json`, `checks` holds build, lint and type check, and `tests` says how to run chosen test files. Run each once.
5. **Ask the person** the nine questions in `references/questions.md`, in three rounds.
6. **Write `AGENTS.md`:** under 100 lines, only commands you ran. The team has AI files already (`AGENTS.md`, `CLAUDE.md`, Copilot instructions, skills)? Keep what is right.
7. **Check.** `catalog` once more, then `verify` until there are no errors. Then `doctor`: repair what it calls `FIX`, and tell the person what is left.

**Then ask what is next, with choices, and wait:**

| Choice | Skill |
|---|---|
| Write down rules and traps. Suggest this one when `rules.md` is missing | `ctx-rules` |
| A health check: what should be repaired first? | `ctx-health` |
| Change the design, or plan a larger rebuild | `ctx-design` |
| Nothing more | Say how to start: with a story, a bug or a question |

## Repair

`verify` names the page and the line.

- **"Does not fit the code"** on a page made from the code: run `catalog` and commit.
- **A row that people wrote:** read the code there now. The rule still holds: correct the name or the path. The code changed on purpose: ask the owner, correct the row, then `save <id>`. Nobody knows: delete the row, because a wrong rule is worse than none.

Never run `save` without reading the code. **Then suggest one next step, and wait:** the rows whose code changed (`ctx-rules`), else nothing.
