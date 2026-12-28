---
name: ctx-create
description: Create or refresh the context of this codebase - install the kit in a repository, write the pages about architecture, data, endpoints and screens, connect several applications, repair pages that no longer fit, bring over an older kit. Use it for "set this up", "create the context", "make this repository ready to work with AI tools", "refresh the context", "the pages are out of date", or when verify or doctor reports an error.
---

# Create the context

The scripts read the code. You check what they found and ask people for what is not in the code. You never invent an owner or a meaning.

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
5. Ask the person. All nine questions, in three rounds. Your suggestion comes first, taken from the code or the Git history, and is never "I don't know". Use the choices of your tool: `AskUserQuestion` in Claude Code, `askQuestions` in Copilot in VS Code. No such tool: a numbered list, and wait for the answer. "I don't know" is always the last option. Save every part of the answer: each place they name becomes a pattern in `ask`.

   | Question | Options | Saved in `.ctx/config.json` or as a rule |
   |---|---|---|
   | Who owns this application? | the team from `CODEOWNERS`, else the most active people in the Git history (not when the copy is shortened: `git rev-parse --is-shallow-repository`), another | `application.owner` |
   | What is its id in the application list, and who uses it? | an id you found in the code or the deployment files, "no list" | `application.id`, `application.users` |
   | What happens when it is down for a day? | customers or money are hit (high), staff work around it (medium), hardly noticed (low) | `application.criticality` |
   | What is planned for it? | actively built, only kept running, to be replaced | `application.lifecycle` |
   | Where must a person agree before a change? | the folders you found for money, access, personal data and tables; nowhere. Several can be right | `ask` |
   | Which old code should nobody copy? | the folders you found with the oldest style; none | `legacy` |
   | What do reviewers correct again and again? | two things you saw done differently in the code, nothing | trap, or rule |

   | How are branches and pull requests named? | the form you see in the last 30 merged branches and titles; feature, bugfix, hotfix, maint (`"names": "standard"`); no rule | `names` |
   | Where are plans for larger changes kept? | in the chat and the pull request; a folder such as `docs/plans`; OpenSpec, first when `openspec/` exists | `plans`: `""`, the folder, or `"openspec"` |

   A form of their own goes into `names` as `{ "feature": { "branch": "story/{id}-{words}", "title": "{id} {text}" }, "bug": …, "hotfix": …, "maint": … }`.
   Write `application.purpose` yourself, one sentence in the words of the business, and show it.
6. Write `AGENTS.md`: under 100 lines, commands you ran. Then `node .ctx/ctx.mjs catalog`, and `verify` until there are no errors.
   `catalog` names the kinds of files that it could not read. Tell the person the first three, and say that these parts are on no page.
7. Several repositories: see "All applications together".
   At the end: `node .ctx/ctx.mjs doctor`. Repair what it calls `FIX`, and tell the person what is left.
8. Ask what is next, with choices:

   | Choice | Then |
   |---|---|
   | Write down rules and traps (your suggestion, when `rules.md` is missing) | `ctx-rules` |
   | A health check: what should be repaired first? | `ctx-health` |
   | Change the design, or plan a larger rebuild | `ctx-design` |
   | Keep it as it is | Nothing more. Say how to start: with a story, a bug or a question |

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

## Services of other teams
A service that the applications call, but whose code nobody here has, gets one file: what it offers, how to use it, what its errors mean, who to ask.

**You own the service.** `node .ctx/ctx.mjs share` writes `docs/shared/<application>.md` from the code. The endpoints and events are filled in. Go through "How to use it" and "When it fails" with the person: suggest rows from the sign-in, the limits and the errors in the code, with choices.
Ask for the contact. "Checked by the owner" gets the name and date of the person who read it, never yours. Then the person sends the file or its link. `share` again after a change keeps what people wrote.

**You call the service.** `node .ctx/ctx.mjs external <file or folder>` takes over a shared file, or an OpenAPI or RAML file. It refuses a file with a hidden instruction or a password: tell the person which line.
It says what changed since the last copy, and which of your calls no longer fit. `external` alone lists all, with their age, and renews those whose source can still be reached.

**There is only a PDF, a wiki page or a mail.** Write the file yourself in the same form, from this text only: copy `docs/shared/` of any application as the pattern, or make these: `# <service>: for teams that use it`, a table (Field, Value) with What it is for, Owner, Contact, Version, Made from, Date and "Checked by the owner" = no, then `## How to use it` (Topic, What to do, Status), `## When it fails` (Sign, What it means, What the caller does, Status), `## Endpoints` (Endpoint, Takes, Returns, Access).
Status is where it stands in the text, such as "guide, page 4". What the text does not say stays empty. Show it to the person, then add it with `external`.

The files are kept once: in `external/` of the product context when there is one, else in `docs/external/` of the application that calls the service.

## From an older kit
`docs/context` and `.ai-kit` come from version 4. Nothing is thrown away:
1. Read the pages in `docs/context`. What the generated pages already say: leave it out. A rule goes to `rules.md`, a trap to `traps.md`, a word to `glossary.md`, a reason to `decisions.md`, a sequence to `flows.md`. Each with its place in the code. Status `confirmed` only when the old page names who said so.
2. `save` and `verify`. Show the person the few lines that no longer fit the code.
3. After their yes, run the installer with `--replace-old`, and take out `docs/context` in a commit of its own.

## Repair
Run `verify`. "Does not fit the code": run `catalog` and commit. For a rule, look at the code now. If it still holds, fix the name or path. If the code changed
on purpose, ask the owner. The code behind a business rule changed: read it, correct the row, then `save <id>`. The same for the other written pages. Never save without reading. If nobody knows, delete it: a wrong rule is worse than none.

**At the end of a refresh or repair suggest one next step, and wait:** a row whose code changed (`ctx-rules`), else nothing.
