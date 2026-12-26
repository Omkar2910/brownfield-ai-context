---
name: ctx-discover
description: Set up this repository for the context kit, refresh its catalogue, write down its business rules, or keep something a person says for next time. Use it for "set this up" or "get started", for "extract the business rules" or "document the logic", when someone answers an open question about a rule, when docs/catalog is out of date or verify reports an error, and when the person states a rule or corrects you ("remember that", "always", "never", "we do it this way").
---

# Discover

The scripts read the code. You check what they found and ask people for what is not in the code. You never invent a rule, an owner or a meaning.

## No `.ctx` folder yet
The installer is `install.mjs` in the kit's own folder, two folders above this file. Run `node <that path> <repository> --dry-run`, tell the person in two lines what it adds,
and run it without `--dry-run` on a new branch. It finds the kit address, the pipeline and the product context by itself. Ask for the address of the product context only if it says
that there is none, and go on without it if nobody knows. No installer there? The commands are copied files: ask who set up the kit. Then continue below.

## Set up a repository
1. Run `node .ctx/ctx.mjs catalog`, unless the installer just did. Read the section "What the scripts could not read" in `docs/catalog/application.md`. When the team has its own
   annotations for events, reports or access, add them to `catalog` in `.ctx/config.json` and run it again:
   `"events": [{ "annotation": "SendsEvent", "event": "name", "topic": "TOPIC" }], "reports": [{ "annotation": "Report" }], "access": ["AllowedFor"]`.
2. Compare five lines with the code: two endpoints, one table, one event, one setting. Tell the person when something is wrong or missing.
3. Make the checks work. In `.ctx/config.json`, `checks` holds build, lint and type check, and `tests` says how to run chosen test files. Run each once.
4. Look at AI files the team already has (`AGENTS.md`, `CLAUDE.md`, Copilot instructions, skills). Keep what is right. `verify` shows what is wrong in them.
5. Ask the person. All six questions, in two rounds. Your suggestion comes first, taken from the code or the Git history, and is never "I don't know". Use the choices of your tool: `AskUserQuestion` in Claude Code, `askQuestions` in Copilot in VS Code. No such tool: a numbered list, and wait for the answer. "I don't know" is always the last option. Save every part of the answer: each place they name becomes a pattern in `ask`.

   | Question | Options | Saved in `.ctx/config.json` or as a rule |
   |---|---|---|
   | Who owns this application? | the team from `CODEOWNERS`, else the most active people in the Git history (not when the copy is shortened: `git rev-parse --is-shallow-repository`), another | `application.owner` |
   | What happens when it is down for a day? | customers or money are hit (high), staff work around it (medium), hardly noticed (low) | `application.criticality` |
   | What is planned for it? | actively built, only kept running, to be replaced | `application.lifecycle` |
   | Where must a person agree before a change? | the folders you found for money, access, personal data and tables; nowhere. Several can be right | `ask` |
   | Which old code should nobody copy? | the folders you found with the oldest style; none | `legacy` |
   | What do reviewers correct again and again? | two things you saw done differently in the code, nothing | rule |

6. Write `AGENTS.md`: under 100 lines, commands you ran, traps with a reason. Save rules as below. Then `node .ctx/ctx.mjs verify` until there are no errors.
7. Offer to write down the business rules now. It takes longer than the rest.

## Write down the business rules
`docs/catalog/rules.md` holds what the code decides, each rule with its place and test, and the questions only a person can answer. Follow `references/business-rules.md`.
In a large application, let the `ctx-analyst` agent read, one per part of the code, so that this chat stays small. It returns rows and open questions. You save the rows and ask the person yourself: an agent cannot.

## Save a rule or correction
A rule the code already shows belongs in `docs/catalog/rules.md`: give its row the status `confirmed <name> <date>`. For anything else choose the strongest form that fits: a test or lint rule when a machine can check it, then a file in `.ctx/facts/` copied from `_example.md`, and a line
in `AGENTS.md` only when it applies to almost every task. A business word that differs from the code is a rule too: put it in `words`.
Show the person the exact text and ask for the yes with choices (save it, change it, do not save). Save it only after a yes, with their name from `git config user.name` as `owner`. Change an existing rule instead of adding a second one.

## Repair
Run `verify`. "Does not fit the code": run `catalog` and commit. For a rule, look at the code now. If it still holds, fix the name or path. If the code changed
on purpose, ask the owner. The code behind a business rule changed: read it, correct the row, then `rules --save <id>`. Never save without reading. If nobody knows, delete it: a wrong rule is worse than none.
