---
name: ctx-create
description: Create or prune this repository's AGENTS.md - under 100 lines of what an agent cannot work out from the code in a minute (commands, layout, rules that are not obvious, traps, sensitive areas), confirmed with the people who know the code. Use when asked to "create context", "set up AGENTS.md", "bootstrap context", "prune AGENTS.md" or "document this repo for the agent".
---

# Context create

Goal: a short `AGENTS.md` that every chat reads and that is true. Studies of coding agents found that long,
generated context files make agents slower and often no more accurate, while short, human-checked facts help.
So most of this job is deciding what to leave out, and asking a person for what the code cannot show.
About 30 minutes of agent time and 30 to 45 minutes of a person's time.

In-depth pages (data, API, one page per area) come from `ctx-deep`, after this and only when a person asks:
offer its menu at the end, never write them instead of `AGENTS.md`.

## 1. Gather facts (write nothing yet)
- Build, test, lint and run commands, from the build files and pipeline files. Run the test command once if it
  is quick, to confirm it works. Note how to run one test class or file.
- Layout: the top-level modules or folders and what each is for, in one line each.
- Conventions the code follows every time: how an endpoint checks permissions, the error format, where
  migrations live, how a screen calls the API.
- Traps: generated code, released migrations, `WHY`/`HACK`/`NOTE` comments, time zones, caches, size limits.
- Existing `AGENTS.md`, `CLAUDE.md`, README and docs: read them as a source, never copy them. Every line you
  keep must be confirmed in today's code.

## 1b. Health check (optional; off unless the team asks for it)
Read `health.depth` in `.ai-kit/workflow.json`. If it is missing, ask once: "How much do you want to know about
existing problems before I write the context? none (recommended for a new or modern repo) / quick (about 30 more
minutes) / full (the `ctx-health` skill, a few hours)". Skip it for `none`.
- **quick:** collect only three signals from the `ctx-health` skill (hotspots, competing patterns, untested
  areas), ask its questions 1, 2 and 4, and write its outputs in short form: the "Legacy patterns: do not copy"
  section, `legacyPaths`, and a one-page `docs/context/health.md`.
- **full:** run the `ctx-health` skill now, then come back to step 2.
Write the "Legacy patterns: do not copy" section **only** for patterns a person confirmed as legacy, with the
target pattern for new code. If the check finds no competing pattern, or nobody confirms one, write no section.

## 2. Ask a person (the part only people can do)
Ask with your question tool if you have one, one question per prompt, with what you found as the first
option. Without one, ask them as one numbered list and wait. Skip a question the code clearly answers.
1. Which mistakes do reviewers correct again and again in pull requests here?
2. Which rules must every change follow (permissions, logging, error format, data access)?
3. Is there code that looks wrong but is deliberate? Name any odd spot you found.
4. Which files or folders must an agent never change by hand?
5. Which areas are sensitive, where a change needs a person's yes before code (money, permissions, personal
   data, a shared contract)? These go in `.ai-kit/workflow.json` `sensitivePaths` as globs, if the person
   agrees.

## 3. Draft `AGENTS.md`
From `references/AGENTS.template.md`. Under 100 lines; the check warns above 150.
- What the repo is (2 lines), commands (build, all tests, one test, run, lint), layout (one line per module).
- "Rules that are not obvious": the answers from step 2, each `<rule>. <reason in a few words>.` and naming the
  code it is about in backticks (`OrderService.remove`, `orders.status`), so agents can search for it and the
  check warns when the code changes.
- "Traps": numbered, each with its reason.
- "Legacy patterns: do not copy": only when step 1b ran and a person confirmed a legacy pattern (see there).
  Never add an empty or placeholder section.
- No generic advice ("write clean code", "add tests"), nothing an agent can see in a minute, no list of every
  class.
- "Where to look": one line per context file the agent should open for a kind of task, worded by the task a
  story would describe ("- Changing tables, queries or migrations: `docs/context/data.md`"), never a bare list
  of files. This section is how the agent decides what to open: a file with no line here (and no link from a
  page that has one) is never read. Keep only lines for files that exist, plus the term map line below.

## 3b. Starter term map (people's words to code names)
Stories and bugs are written in business and support words ("borrower", "EMI", "the overdue figure"); the
code says `Client`, `RepaymentSchedule`, `totalOverdue`. The story skill's Locate step opens the term map
first when the words do not name the code. Write `docs/context/glossary.md` (in a product workspace, terms
shared by several repos go in the home repo's `context/glossary.md` instead):
- 8 to 20 rows, `| Term people use | Meaning | Code |`, from what the code shows: screen titles and menu
  labels (the source-language translation file), route paths, main entities and their status values. The
  Code column names the component, class, endpoint or table in backticks, so `find` lands on the right file
  and the check warns when a name goes.
- Ask the person once (with the step 2 questions): "Which words do your stories, bugs and support tickets use
  for these screens and records?" Add their words as extra terms on the same rows.
- Add the line "- Story or bug in business words (not code names): `docs/context/glossary.md` (term map), then
  `node .ai-kit/context-tools.cjs find <words>`" to "Where to look". Skip the term map only for a library or a
  repo with no screens or business records, and say so in the Finish block.
- A rule that applies only to some files can go in a scoped rule file instead (`.github/instructions/` for
  Copilot, `.claude/rules/` for Claude Code; see `references/instructions-examples.md`). Codex reads only
  `AGENTS.md` files, so a rule every tool must follow stays in `AGENTS.md` or a nested `AGENTS.md`.
- `CLAUDE.md` containing only `@AGENTS.md`, if the repo is set up for Claude Code.
Show a diff before changing a file that already exists.

## 4. Prune
Go through every line with `references/prune-checklist.md` and delete lines that fail. Report the line count
before and after. When pruning an existing file, list what you removed and why, so the person can keep a line.

## 5. Check
Run `node .ai-kit/context-tools.cjs check` and fix every ERROR line, and `node .ai-kit/context-tools.cjs routes`:
every context file must show a route (no "NO ROUTE" line). Never invent a command or rule you did
not see or hear. **Product workspace:** when this repo has no `.ai-kit/context-tools.cjs`, run
`node <home>/.ai-kit/context-tools.cjs check --repo <this repo>`.

## Finish
End your reply with this block, filled in:
- **What changed:** each file created or edited, as a link, with its line count before and after.
- **Checks:** `check` result; which answers came from a person and which from the code.
- **Next:** the owner reviews it and commits it on a branch; in-depth pages if wanted (the `ctx-deep` menu);
  then start stories with `/ctx-story <id>`.
