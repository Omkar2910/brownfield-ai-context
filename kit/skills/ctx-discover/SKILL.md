---
name: ctx-discover
description: Set up this repository for the context kit, refresh its catalogue, or keep something a person says for next time. Use it for "set this up" or "get started", when docs/catalog is out of date or verify reports an error, and when the person states a rule or corrects you ("remember that", "always", "never", "we do it this way").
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
5. Ask the person, in one message, with what you found as the suggested answer:
   - Owner, business criticality and lifecycle of this application? (`application` in `.ctx/config.json`)
   - What do reviewers correct again and again? What looks wrong in the code but is deliberate?
   - Where must a person agree before any change? (`ask`) Which old code should nobody copy? (`legacy`)
   - Which words do users say that differ from the names in the code?
6. Write `AGENTS.md`: under 100 lines, commands you ran, traps with a reason. Save rules as below. Then `node .ctx/ctx.mjs verify` until there are no errors.

## Save a rule or correction
Choose the strongest form that fits: a test or lint rule when a machine can check it, then a file in `.ctx/facts/` copied from `_example.md`, and a line
in `AGENTS.md` only when it applies to almost every task. A business word that differs from the code is a rule too: put it in `words`.
Show the person the exact text. Save it only after a yes, with their name as `owner`. Change an existing rule instead of adding a second one.

## Repair
Run `verify`. "Does not fit the code": run `catalog` and commit. For a rule, look at the code now. If it still holds, fix the name or path. If the code changed
on purpose, ask the owner. If nobody knows, delete it: a wrong rule is worse than none.
