---
name: ctx-health
description: Read-only health check of a legacy codebase before or alongside context creation - finds hotspots, competing patterns (two ways of doing one thing), untested areas, marked debt, old platforms and the team's scanner findings, asks the team which pattern new code should follow, and writes a findings doc with a ranked backlog plus "do not copy" lines for agents. Changes no code. Use when asked for a "health check", "assess the codebase", "legacy problems", "tech debt", "what should we fix first" or "modernisation backlog".
---

# Codebase health

Goal: know what is wrong with the code before agents build on it, and stop agents copying it. Two depths:
**quick** (inside `ctx-create`, about 30 extra minutes) and **full** (this skill, module by module, 2 to 4 hours
for a large repo). You change no code and run nothing that writes. Read `health` in `.ai-kit/workflow.json` (in a
product workspace, the home repo's) for the depth the team chose; if it is not set, ask.

## 0. Which repos (product workspace only)
In a single repo, skip this step. In a product workspace (a home repo with `catalog.json`), ask first, as one
question: "Which repos should I check?" Options: the repos the person already named; the repos open in this window;
let me pick from the catalogue (name, type, owner). Never check every repo by default. Then:
- Collect the signals per repo, one repo at a time; never load several repos' code at once.
- Ask the questions in step 2 once for the whole set, not once per repo: group the competing patterns by repo,
  and ask appetite and blockers once.
- Each repo gets its own files (step 3) in its own folder: its `docs/context/health.md` with its own backlog
  (H-1, H-2... per repo), its own "Legacy patterns: do not copy" lines, its own `legacyPaths`. Its own team
  reviews and commits them.
- The home repo gets one overview, `context/health.md`: one row per repo checked (date, depth, open items, top
  item, link to the repo's `health.md`), and **Across repos**: a problem found in several repos (for example the
  same old framework version in four UIs) is written as one backlog item in each repo and listed here once, with
  those items (`web-app H-1`, `admin-ui H-2`). A pattern confirmed for every repo goes once in the home repo's
  `AGENTS.md` and `.ai-kit/legacy-patterns.json`, not in each repo.
- In a workspace an item is named with its repo: "fix health item web-app H-2".

## 1. Signals (read-only, from git and the code)
Collect each one per module and keep the evidence (file, count, command):
| Signal | How |
| --- | --- |
| Hotspots | commits in the last 12 months per file (`git log --since=12.months --name-only --format=`) times its line count; top 10 |
| Competing patterns | two ways of doing one thing: data access (SQL strings vs repositories), dates, error format, HTTP client, logging, UI state. Count the files using each |
| Untested areas | test files per module; tests that reference each hotspot |
| Marked debt | `TODO`, `FIXME`, `HACK`, `@Deprecated` (or the language's equivalent) per module |
| Old platforms | language, framework and main library versions from the build files, against the versions still supported |
| Dead code | public classes or exported functions with no references outside their own file (report as "likely", never delete) |
| Team's scanners | each entry of `security.commands` and `health.commands` in `workflow.json`, or a report the person gives (SARIF, JSON, pasted) |
Never connect to a database or a production system.

## 2. Ask the team
One question per prompt with the agent's question tool if it has one, what you found as the first option;
otherwise one numbered list. Skip what the code answers.
1. For each competing pattern: "I found A in N files and B in M files. Which one should new code use?"
2. Which areas are frozen or about to be replaced, where agents should change as little as possible?
3. Which known problems hurt most today (bugs, slow reviews, outages)?
4. Appetite: no refactoring; tidy only the lines a story already touches; or planned refactor stories?
5. What blocks a refactor here: release freezes, regulated code, other teams that rely on an API?
6. (full depth) The level to reach per module before deep context pages are written. Offer the default exit
   criteria: supported framework and language version; no competing patterns left in the hotspot;
   characterization tests cover the hotspot's public behaviour; no critical or high scanner findings.

## 3. Write, keeping "how it is" apart from "how new code should be"
- **`AGENTS.md`, section "Legacy patterns: do not copy"** (agents read it in every chat): 3 to 8 lines, each
  `<area>: new code uses <target> (\`<example>\`). <legacy pattern> in \`<where>\` is legacy: do not copy or extend.`
  Only patterns the person confirmed. **No confirmed legacy pattern, no section:** a clean or modern repo, or one
  where nobody confirms a pattern, gets no such section at all. Keep `AGENTS.md` under 100 lines.
- **`.ai-kit/workflow.json` `legacyPaths`**: globs of frozen or legacy areas the person named.
- **`.ai-kit/legacy-patterns.json`** (optional guard, only if the person wants it): one entry per confirmed
  legacy pattern that a regular expression can catch, `{ "name", "match", "paths", "use" }`. The commit check then
  warns when a change adds a matching line.
- **`docs/context/health.md`** (people read it; agents open it only when asked): from
  `references/health.template.md`: summary, findings (F-1, F-2...), the **backlog** with stable IDs (H-1, H-2...
  in rank order; never renumber, new items get the next number), each with type (refactor or upgrade), exit
  criteria and status `open`; the level each module should reach; and what you did not check. A large item
  (more than one pull request) gets a plan file, `docs/context/refactor-plans/<H-id>-<name>.md`, with steps
  H-n.1, H-n.2...; link it in the Plan column.
- **`AGENTS.md` "Where to look"**: add one line, so every agent knows where the problems are: "Known problems and
  the refactor backlog: `docs/context/health.md` (items H-1, H-2...). Pick one up with: fix health item H-n."
- **Business-rule cards** (full depth, only for the areas the person names): in `docs/context/domain.md` or the
  area page, one card per rule: `Given / When / Then`, the code it lives in (`file:line`), and `confirmed by:` empty
  until a person confirms it. Flag a rule that looks like a defect as a question, never as a rule.
- **Backlog items:** offer one work item per ranked finding (type refactor or upgrade). Create them only after a
  yes, with the board tool if one is connected; otherwise list them for the person to paste.

## 4. Check
Run `node .ai-kit/context-tools.cjs check` and fix every ERROR line. Every finding names its evidence; nothing
is a guess. Say which signals you could not collect.

## Finish
End your reply with this block, filled in:
- **What changed:** each file created or edited, as a link (no code files).
- **Checks:** `check` result; signals collected and skipped; which answers came from a person.
- **Next:** the tech lead reviews `health.md` and the do-not-copy lines and commits them. Then, with the ctx-dev
  agent: "show the health backlog", and "fix health item H-1" (or `/ctx-story H-1`), one item at a time.
