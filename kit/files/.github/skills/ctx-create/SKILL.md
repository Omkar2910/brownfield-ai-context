---
name: ctx-create
description: Create this repository's AI-agent context - a lean AGENTS.md, scoped rule files, an architecture page and known traps: what every chat reads. Use when asked to "create context", "bootstrap context", "set up AGENTS.md" or "document this service for the agent". In-depth pages (data, API, security, areas and the rest) are /ctx-deep.
---

# Context create

What an agent cannot work out from the code in a minute, in about an hour with review. The in-depth pages
come after, with `/ctx-deep` (its menu lets the user pick which). If the user asked for in-depth pages
("deep", "in-depth", "all dimensions"), follow the `ctx-deep` skill instead.

Studies of coding agents found long generated context files make agents slower and often less accurate,
so most of the quick job is deciding what to leave out. Show the user the result of each step.

## 0. Agree the job first (popups, one question each)
Look at the repo for a minute (build files, folder layout, file count), then ask, with your proposed answer
first:
1. **What kind of project this is**, as you read it: Spring Boot service, Angular micro-frontend shell or
   remote, shared library, batch or integration job; UI-heavy or API-heavy. The person confirms or corrects.
2. **How deep:** **quick** (this skill: `AGENTS.md`, rule files, architecture, traps) or **thorough** (quick,
   then deeper questions with `ctx-grill` at `deep`, pattern pages, and `/ctx-deep` for data, API and one page
   per screen or area). Give the time for this repo: count its source files and say, for example, "about 800
   files: quick takes the agent about 30 minutes and you about 30 minutes to review; thorough takes about 3
   hours of agent time over several sittings and 2 to 3 hours of review, mostly by the owner". Double it above
   about 3,000 files. Review time is real work: unreviewed pages count little in the readiness score.
3. **Your own files:** do they have documents the kit should learn from: design documents, wiki exports, UI
   flow write-ups, architecture or business diagrams, a list of screens? Ask them to put them in
   `docs/context/sources/` (any format, kept as they are). You read them as a source; every line you keep
   must be confirmed in today's code.
4. **Extras** (pick any): **pattern pages** (how this repo builds its common things, each with one real
   example to copy), **screen pages** (UI-heavy repos: one page per screen with its route, component, the APIs
   it calls, its states and the words users use for it; these feed the term map that resolves vague
   stories), **design-system page** (UI repos: the component library, a Figma-to-code map, tokens, states and
   text rules, from `references/pages/design-system.md`; what turns a Figma frame or HTML export into this repo's
   code), **health notes** (where the code departs from its own usual pattern, as candidates for
   refactoring: a draft page, never loaded by default).

## 1. Gather facts (write nothing yet)
- **Code map first:** run `node .ai-kit/context-tools.cjs map` (no AI, a few seconds; `--links` lists calls it
  could not match). It extracts structure from the code: endpoints with their permission checks and services,
  screens with their routes and API calls, entities with their tables, events, tests, and calls matched across
  repos. Read its summary and use `pages-for <file>` on a few entry points. **Never write that structure into a
  page**: the map is rebuilt from the code and `pages-for` returns it, so a page that lists endpoints or screens
  only goes stale. Pages hold what the code cannot say (step 3). If the summary suggests a rule for unmatched
  calls (a base URL prefix), confirm it with the person and record it in `.ai-kit/map-links.json` (or the
  home repo's `catalog.json` "map"), then commit `.ai-kit/map/contract.json`.
- Build, test, lint and run commands: build files (pom.xml, build.gradle, package.json, angular.json) and
  pipeline files. Run the test command once if it is quick, to confirm it works.
- Layout: top-level modules and what each is for.
- Code map: if `graphify-out/graph.json` exists or the graphify MCP tools are available, run `god_nodes`
  (or `graphify god-nodes`) and read "God Nodes" in `graphify-out/GRAPH_REPORT.md`. Do NOT copy graph
  output into context files; agents can query the graph themselves.
- Integrations: authentication, authorisation, databases, queues, caches, other services (config files,
  HTTP clients).
- Existing docs (README, docs/, ADRs, earlier generated analysis, wiki exports the user points you to).
  Read them as a SOURCE, never copy them: every line you keep must be confirmed in today's code.
- Conventions the code follows consistently, and traps: comments with WHY / HACK / NOTE / TODO, generated
  code, timeouts, size limits, caches, time zones.

## 2. Ask the user, one question at a time
Ask with your question tool if you have one (Claude Code: `AskUserQuestion`; VS Code: the ask-questions tool
when it is offered), one question per prompt. For each, first propose the answer you found in step 1 as a
choice to confirm, then "something else". Skip a question the code already answers clearly, and say so.
Without a question tool, ask all of them in one numbered message and wait.
1. Which mistakes have reviewers had to correct more than once in pull requests here? (For example: a missing
   permission check, an edited released migration, a date in the wrong time zone.)
2. Which platform rules must every change follow: authentication, permissions, logging, error format? Offer
   the ones you saw in the code.
3. Is there code that looks wrong but is deliberate? Name any odd spot you found (a hard-coded value, a
   workaround comment) and ask if it is one.
4. Which files or folders must an agent never change? Offer what you found: generated code, released
   migrations, vendored libraries.
5. What kind of repo is this: micro-frontend shell or remote, backend service, or shared library? Offer your
   guess from the build files. Is there a product context hub (for example `../product-context/`)?

**Several repos at once** (a product workspace, or the person named several): if your tool can run subagents,
do step 1 for every repo in parallel, one read-only subagent per repo, each returning its facts and its
proposed answers. Ask the questions once for all repos (one prompt per question, the repos side by side), then
draft each repo in turn.

## 3. Draft the files (templates in `references/`)
Write knowledge only: business rules, traps, process tips, the reasons behind odd code, and the commands.
A **business rule** names every place it lives, from the map (the endpoint, the service method, the screen, the
column: `POST /v1/clients/{clientId}?command=activate`, `ClientWritePlatformService.activateClient`,
`/clients/:clientId/actions/Activate`, `m_client.activation_date`), so a change to one place shows the others.
- **Pattern pages** (if chosen): for each thing this repo builds the same way three or more times (a REST
  endpoint with its service and repository, an MFE feature module, a message listener, a scheduled job), write
  `docs/context/patterns/<name>.md` from `references/pages/pattern.md`: when to use it, the steps, the one
  example file to copy (named in backticks, so the check warns when it moves), and the mistakes reviewers
  catch. Point the matching rule file at it ("new endpoints follow `docs/context/patterns/rest-endpoint.md`").
- **Health notes** (if chosen): `docs/context/health-notes.md`, `status: draft`: each place the code departs
  from its own usual pattern, with the file and why it matters. Facts only, no generic best-practice advice;
  not linked from `AGENTS.md`, so it is read only when someone plans a refactoring.
- `AGENTS.md` from `AGENTS.template.md`: about 100 lines, never more than 150. What the repo is (2 lines),
  commands, non-obvious rules, a line saying `pages-for <file>` returns the code map rows and pages for a file,
  and a short "Where to look" index (agents read AGENTS.md reliably, other
  files only when told where they are).
- 2–4 scoped rule files, one per layer or framework, each under ~50 lines with a tight glob
  (`instructions-examples.md`): `.github/instructions/<name>.instructions.md` with `applyTo` for Copilot;
  `.claude/rules/<name>.md` with `paths:` for Claude Code. Codex reads only `AGENTS.md` files, so a rule
  every tool must follow goes in `AGENTS.md` (or a nested `AGENTS.md` in that folder).
- `docs/context/architecture.md` and `docs/context/known-traps.md` (numbered, each trap with its reason).
- `CLAUDE.md` containing only `@AGENTS.md`, if the repo is set up for Claude Code.
- The lines `repo-types.md` requires for this kind of repo. Link to the product hub instead of copying it.
Show a diff before changing any file that already exists.

## 4. Prune and name the code
Go through every line with `prune-checklist.md`; delete lines that fail and report the line counts before
and after. Each fact that depends on code names that code in backticks: the class and method, the event,
the table and column, the endpoint, the file (`OrderService.remove`, `OrderVoided`, `orders.status`). That is
how agents find the line (they search for those names) and how the check finds it when the code changes
(`node .ai-kit/context-tools.cjs names` lists names the code does not have). Add `[anchor: <path or glob>]`
only for a fact that has no name to point at (a folder convention, a config file). A name that is
deliberately not in this repo (another team's event) goes in `<!-- names: ignore <name> -->` on the page.

## 5. Connect OpenSpec (if `openspec/config.yaml` exists)
In a product workspace, also write `CLAUDE.md` (`@AGENTS.md`) if the home repo is set up for Claude Code.
Keep its `context:` block to 5–10 lines: the stack, "Read AGENTS.md first", and the one or two platform
rules every change must respect. Everything in it is sent with every OpenSpec step.

## 6. Check
Run `node .ai-kit/context-tools.cjs check` and fix every ERROR line, then
`node .ai-kit/context-tools.cjs readiness` for the starting score. Never invent a command or rule you did
not see.

**Product workspace:** when this repo has no `.ai-kit/context-tools.cjs`, the tool is in the home repo:
run `node <home>/.ai-kit/context-tools.cjs <command> --repo <this repo>` instead.

## Finish
End your reply with this block, filled in:
- **What changed:** each file created or edited, as a link, with its line count.
- **Checks:** the commands you ran and their result (errors, warnings, readiness score and band).
- **Next:** 1) review and commit on a branch; 2) `/ctx-deep` for the in-depth pages (it shows the menu);
  3) what `node .ai-kit/context-tools.cjs next` names.
