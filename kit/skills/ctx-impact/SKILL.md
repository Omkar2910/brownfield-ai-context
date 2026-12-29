---
name: ctx-impact
description: Say what a planned change to a table, column, endpoint, event, class or library would touch, in this application and in the others, and what to test there. Use it for every question about a change that is not decided yet - "can we drop this column", "can we delete this", "what breaks if I change this table", "who uses this endpoint", "which applications need this service". Changes nothing. Not for how something works (ctx-explain).
---

# Impact

No `.ctx` folder in the repository? Then it does not use the kit yet. Search the code of all open repositories yourself, without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

1. Name the thing as the code names it. Unsure: `node .ctx/ctx.mjs find <words>`. Several fit: ask which one, with choices.
2. Ask the program:

   | What changes | Command |
   |---|---|
   | A table | Always by its name, not only by its files: `node .ctx/ctx.mjs impact <table>`: columns, methods that change it, rules, other readers |
   | A column | The same for its table, and `impact <table.column>`: code, API, database logic, reports, other applications |
   | A class, endpoint or event | `impact <file>` of the class that holds it |
   | A library or framework | `docs/catalog/application.md`, "Libraries", then `find <name>` in all applications |

3. Open the places that decide the answer. Names in texts, native SQL, scripts, reports and configuration do not fail at compile time: `git grep` the name, also in the other repositories.
4. Say what you could not see. An application under `MISSING`, or whose code is not on this computer, is a gap, not a "no". The same for files named under "Not complete": search them first. Outside users of an API or a file are never in the code: name who would know.

Answer in this order: **short answer** (safe, safe with steps, or not safe), **what breaks here**, **what breaks in other applications**, with file and line, **what to test there**, **the safe order** (add the new form, move the users, remove the old form), **not seen**.

**Then suggest one next step, and wait:** the change itself, with `ctx-story` or `ctx-refactor`.
