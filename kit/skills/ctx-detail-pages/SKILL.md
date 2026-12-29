---
name: ctx-detail-pages
description: Write or update the detailed explanations of this application - data and important tables, endpoints, screens, security, operations, tests, architecture - and a page about one feature that is hard to understand. Shows a menu of what is there and what is missing. Use it for "write the detailed pages", "explain the data model on its page", "which pages are missing", "write a page about the cancel order feature", or when the code behind an explanation changed. Not for a quick answer in the chat (ctx-explain).
---

# Write the detailed pages

The program has filled the lists. You add what a list cannot show, from the code and with its place. Nothing is asked before you begin, and nothing is guessed.

No `.ctx` folder in the repository, or no `docs/catalog/application.md`? Without the first begin with `ctx-setup`, without the second with `ctx-create-context`. `ctx-setup` lies in the kit's folder: when it is not in your list, ask for that folder and follow `kit/skills/ctx-setup/SKILL.md` there.

## 1. Which page
Named in the request: that one. Not named: `node .ctx/ctx.mjs pages` shows for each page what is written, what is missing, and where the code changed. Ask with choices, at most four, the most useful first:

1. Explanations whose code changed, when there are any.
2. `architecture.md`, when a part is missing.
3. The page behind the work of the next weeks: `data.md` for many tables, `api.md` for many callers, `screens.md` for a user interface, `operations.md` for a service that must not stop.
4. A page about one feature. Suggest two or three by name: the ones with the most classes, tables or bug fixes.

"All of them" is a good answer too: one page after the other, saved after each.

## 2. Write it
1. Read the reference page `.ctx/pages/<page>.md`. It says which parts there are, how long, and what to look for. `data/<table>.md` has `table.md`, a feature has `feature.md`. How to write a part stands in `.ctx/pages/README.md`.
2. Read the lists on the page itself. Do not repeat them.
3. Open the code. Start where the page points: `node .ctx/ctx.mjs feature <endpoint>` shows the classes, tables, rules and tests of one way through the code, `impact <table>` who changes it. Then read the files, and the last commits of the ones that surprise you.
4. Write each part between its marks in the page, with `File.java:88` behind each statement, and `Status: code` as its last line. A table in the reference page is the form to use.
5. The reason for something is not in the code, the comments or the Git history? Write "not known from the code".
6. You looked and found nothing: say that you looked, and where. An empty answer that was checked is worth something.

Tables: explain the five to ten that matter, not all. Large application: let the `ctx-analyst` agent read one page or feature each and return the text. You save it.

## 3. Save and check
1. `node .ctx/ctx.mjs save` checks every place and puts each part where it belongs. Correct what it lists and run it again.
2. It also prints the code line behind each new place. Compare every one with your statement: a wrong line that hits other code is found only here.
3. Tell the person in five lines what the page now explains, and list what is "not known from the code". They can answer now or later. An answer becomes a row in `decisions.md` or `traps.md` (`ctx-rules`), or goes into the part with `Status: confirmed <name> <date>`.

A rule that only the business can confirm belongs in `rules.md`, not here: name its id.

**Then suggest one next step, and wait:** the next page from the menu, or `ctx-rules` when `rules.md` is missing.
