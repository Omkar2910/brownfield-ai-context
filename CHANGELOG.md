# Changelog

## 3.1.0-alpha.2 (December 2026): the code map

A map generated from the code, so the agent learns *where* things are without pages that list them. Design and
accuracy on Fineract and web-app: [docs/design/CODE-MAP.md](docs/design/CODE-MAP.md).

**Added**
- **`context-tools map`** (`.ai-kit/code-map.cjs`, plain Node, no dependencies): symbols and tests for any language;
  endpoints from Spring MVC and JAX-RS with permission checks, services, repositories and entities; Angular screens
  through lazy modules with resolvers, guards and their API calls; JPA entities with tables and columns; HTTP
  calls (HttpClient, Feign, RestTemplate, WebClient); Kafka, RabbitMQ, JMS and SQS events; libraries. Output in
  `.ai-kit/map/`, not committed, refreshed incrementally on each lookup and by the git hooks.
- **`pages-for` returns map rows** for each file next to its pages (callers across repos, screens, tables, tests),
  and finds pages that name the file's endpoints, tables or components. The MCP tool returns the same.
- **Cross-repo contracts:** each repo commits `.ai-kit/map/contract.json` (endpoints, calls, events, tables,
  libraries). Calls are matched to other repos' endpoints with rules in `.ai-kit/map-links.json` or the home repo's
  `catalog.json` "map": exact, prefix, ambiguous or unmatched, never guessed. `map --workspace` joins the product.
- **`check`** warns when the contract is out of date and when a change removes an endpoint or topic another repo
  uses. **`readiness`** reports which entry-point files no page names. **`status`** shows the map.

**Changed**
- `/ctx-create` runs the map first and writes knowledge only (business rules naming every place, traps, tips);
  `/ctx-deep` refreshes it before an area page.
- The git hooks refresh the map (once built) as well as Graphify.


## 3.1.0-alpha.1 (December 2026): the lean flow

One flow for every piece of work, with two stops, and extra agents only where they earn it. Design and ship gates:
[docs/design/DESIGN-3.1.md](docs/design/DESIGN-3.1.md). Not yet measured against the 3.0 numbers.

**Changed**
- **ctx-dev: six steps, two stops.** Read and size (one search) → ask once → plan → plan review, then you approve
  → build (red, green, tidy; related tests only) → full suite once, one completion review, PR text. Research
  subagents only for work across several repos; `ctx-ui-mapper` only for several designed screens.
- **Questions have a budget:** `questionBudget` (default 0 / 2 / 5 for tiny / small / normal work), after the code,
  context and work item have answered what they can. `ctx-grill` ranks open points by the cost of a wrong guess.
  An old `grill` value still works.
- **Planning mode follows the size** (`planning: auto`): tiny light, small TDD, normal OpenSpec. No question unless
  the person wants another mode.
- **ctx-reviewer has two modes:** plan mode (what ctx-plan-reviewer did, now with Bash for `pages-for`) and
  completion mode, which also runs the team's `security.commands` and reviews uncommitted work.
- **One report format** for ctx-reviewer, ctx-security and `/ctx-pr-review`: `# | Severity | Where | Finding |
  Source | Suggested change`, Blocker / Should fix / Question / Note.
- **ctx-security runs only when it applies:** security fixes, `security.sensitivePaths`, or changes to
  authentication, permissions, secrets, crypto or personal data (`security.deepPass`). It returns its report
  instead of writing it, reads `security.framework` (default `docs/context/security.md`, `SECURITY.md`) and names
  only pages that exist.
- **Work types:** `ctx-story-start/references/work-types.md` (feature, bug, security fix, performance, refactor).
  The bug path (reproduce first, root cause, smallest fix, a hotfix always waits) lives there now, with acceptance
  checks for `/ctx-story-finish`.
- `/ctx-story-finish` runs the full suite once (`tests.full`), and skips it if it already ran green.
- Setup question 13 offers the recommended settings as one choice; question 14 asks for the security framework
  and sensitive paths.

**Added**: `workflow.json` keys `questionBudget`, `review`, `tests`, `security.deepPass` / `sensitivePaths` /
`framework`, `perf`, `runToEnd`; `parallel.research` takes `multi-repo` (default), `always` or `off`. Every key has
a default, so a 3.0 file keeps working. [STORY-AGENTS.md](STORY-AGENTS.md) lists them.

**Removed**: the `ctx-plan-reviewer` agent (now ctx-reviewer plan mode) and the `ctx-bug-start` skill (now work
type bug). `--upgrade` removes both, and Codex's `ctx-design-review` skill, in every tool's folder.

## 3.0.0 (December 2026): story agents, released

First release of the 3.0 line on main. It holds everything in 3.0.0-alpha.1 to alpha.4 below and 2.9.2, plus:

**Changed**
- Docs and installed kit text are company- and vendor-neutral: "the recommended default" and "the work-type naming
  convention" replace names of one PR-metrics tool.
- Docs are versioned by folder: `docs/design/DESIGN-3.0.md` (moved from the root), `docs/reports/e2e-3.0/` (the
  end-to-end test on Apache Fineract and Mifos web-app: five stories scored against the merged fixes), and
  `docs/video/3.0/` (a 2-minute video script, slides, file cards and sample images).
- The maintainer's private working notes and presentation material moved out of this repo.

**Known gaps** (from the end-to-end test; planned for 3.1): too many questions per story, two review formats,
ctx-security cannot write its own report, conventions assume one tracker by default, `find` ranks translation files
first, `pages-for` exits 2 when nothing matches. See the report.

## 3.0.0-alpha.4 (December 2026): UI stories from Figma or HTML references

**Added**
- **`ctx-ui-mapper` agent:** reads one screen's design (a Figma frame through the Figma MCP server, a
  Figma-to-HTML export, or a screenshot) in fresh context and maps it onto the repo's own components, tokens,
  i18n keys and API fields. Returns a UI spec of at most 60 lines with its gaps. Never copies Figma's generated
  code.
- `ctx-story-start/references/ui.md` (read only for UI stories): find the design, map it, grill the gaps, plan a
  test per state, build with mapped components and tokens only, and an optional visual check of the running
  screen against the design (needs a browser tool and the app running locally).
- **Design-system page** (`pages/design-system.md`, offered by `ctx-create` and `ctx-deep` for UI repos):
  component library, Figma-to-code map, tokens, states, text and accessibility rules, design sources.
  `context-tools pages` lists it for UI repos.
- `workflow.json` `ui`: `design` (auto, figma, html, none), `htmlRefs`, `visualCheck` (off, ask, on),
  `figmaFramework`. Setup question 16. UI checks in `ctx-pr-review`; screen questions in `ctx-grill`.

## 3.0.0-alpha.3 (December 2026): the agent runs OpenSpec itself

**Changed**
- In OpenSpec mode nobody types `/opsx-propose`, `/opsx-apply` or `/opsx-archive` any more. `ctx-dev` (and
  `ctx-story-start`) run OpenSpec through OpenSpec's own skills when installed (2.x), the 1.x prompt files, or
  the CLI directly (`openspec new change`, `status --json`, `instructions <artifact> --json`, `validate`,
  `instructions apply --json`, `archive -y`). New `ctx-story-start/references/openspec.md`, read only in
  OpenSpec mode. Archiving still waits for the person's word after the PR is approved.
- `ctx-story-finish` verifies with `openspec validate` plus a scenario walk-through; onboarding, the AGENTS.md
  template, the story pack and the PR template no longer list commands for the person to type.
- Checked against OpenSpec 2.3.0.

## 3.0.0-alpha.2 (December 2026): clearer agent names

**Changed**
- Agents renamed so the name says the job (agents are nouns, skills are verbs): `ctx-lead` → **`ctx-dev`**,
  `ctx-pr-reviewer` → **`ctx-reviewer`**, `ctx-security-reviewer` → **`ctx-security`**, `ctx-steward` →
  **`ctx-context`**, `ctx-design-reviewer` → **`ctx-plan-reviewer`**. `ctx-researcher` is unchanged.
- `--upgrade` removes the old agent files (and their Codex skills) and installs the new ones.

## 3.0.0-alpha.1 (December 2026): story agents

For trying the story path on real stories before the pilot teams get it.

**Added**
- **`ctx-dev` agent:** one entry point from work item to a ready pull request. Pulls Azure DevOps items, asks
  the delivery choices once (branch per story or one branch, base branch), sizes each story and recommends a
  planning mode, questions it, researches every repo in parallel, plans, builds tests first, runs the reviewers
  and finishes. Sorts every request made during a story (fits the plan, changes the plan, other work) and logs
  it. Resumes a story from its pack.
- **`ctx-researcher`** (read-only, one per repo, run in parallel by ctx-dev), **`ctx-reviewer`** and
  **`ctx-security`** agents. The security reviewer runs the team's own tools from `workflow.json`
  (`security.commands`, with an optional fix command it runs only after a yes), then the repo's security rules
  and a short checklist.
- **`ctx-grill` skill:** questions a story (or a repo, during context creation) until nothing important is
  vague: answers from the code first, then asks one question at a time; levels off, light, normal, deep.
- **`.ai-kit/workflow.json`:** the team's choices: pop-up questions, planning mode (ask, light, TDD,
  OpenSpec), branching for linked stories, grill level, learning, parallel research, security commands. Setup
  asks for them (questions 13 to 15). Team-owned: `--upgrade` keeps it.
- **Planning modes in `/ctx-story-start`:** light, TDD (`plan.md` with tests first, no OpenSpec) or OpenSpec,
  recommended from the story's size; the person picks. Story pack gains "Decisions" and "Changes during the
  story".
- **`/ctx-create` step 0:** confirms the project type, offers quick or thorough with a time estimate for the
  agent and for review, takes the team's own documents from `docs/context/sources/`, and offers pattern pages
  (new template), screen pages and health notes (refactoring candidates).
- **`context-tools find <words>`:** from a story's words to where the code starts. Ranks the term map and
  glossary, screen text and translation files, routes, endpoint classes, templates, context pages and file
  names that hold those words, across every repo of a product workspace. One `git grep` per repo, no AI.
- **Learning guardrails:** `/ctx-story-finish` drafts at most 3 lessons (configurable) from a person's
  corrections or accepted review findings; each is saved only after a yes. `/ctx-learn` refuses rules from
  the agent's own guesses and names conflicts with existing rules.

**Changed**
- **Faster hooks:** Claude Code's after-edit hook runs on edits only (it ran on every read and shell command
  too). Chat start in a product workspace no longer scans every repo. To log page reads for `usage` again,
  add `Read|Bash` to the matcher in `.claude/settings.json`.
- **`doctor`** times each hook (warns above 2 seconds) and lists the last hook errors from real chats, so a
  failing hook can be diagnosed without sharing logs.
- Codex: every kit agent except the steward is installed as a skill of the same name.

## 2.9.2 (December 2026)

**Changed** (pilot feedback)
- **Questions one at a time:** setup and `/ctx-create` ask each question as its own prompt with the agent's
  question tool (Claude Code's `AskUserQuestion`, VS Code's ask-questions tool when offered), the recommended
  or proposed answer first. Without a question tool they still ask in one numbered message.
- **Clearer `/ctx-create` questions:** "what do new joiners get wrong" is now "which mistakes have reviewers had
  to correct more than once", and every question offers what the agent already found in the code to confirm.
- **Context for several repos in parallel:** setup and `/ctx-create` gather facts for each repo in a read-only
  subagent at the same time when the tool supports subagents, then ask the questions once for all repos.

## 2.9.1 (November 2026)

**Fixed**
- **A product workspace opened as a plain folder loaded none of the kit,** with no warning. Skills, agents and
  hooks are read only from the folder you open or start in, and they live in the home repo. Setup now puts
  `<home>.code-workspace` in the folder that holds the repos (VS Code offers to open it), a short `AGENTS.md`
  and `CLAUDE.md` there when that folder holds only this product's repos, and a `CLAUDE.md` in each repo. An
  agent started in the wrong place now says so and how to reopen (tested with Claude Code). The setup's last
  message and the guides say "open the workspace file, not the folder".

## 2.9.0 (November 2026)

**Added**
- **A place for the files you have:** `context-tools external <name> --new` creates
  `context/external/<name>/sources/` (or `docs/context/external/<name>/sources/` in a single repo). Any format
  or size goes there and is kept as it came, as the reference; `/ctx-external create` reads it first and uses
  a short, clear file nearly as it is. Setup (question 12) and `/ctx-external` ask whether you have a file and
  say where to put it; `next` reminds you when a folder has files but no pack. Text files in `sources/` are
  checked for passwords and keys.
- **Just drop the file:** a file put straight into `context/external/` (or `docs/context/external/`), or a pack
  folder with files in `sources/` and no README, is named at the start of every chat and by `next`; the agent
  offers `/ctx-external create`, confirms the name, makes the folder and moves the file into `sources/`.
- **Reference documents**, not only services: `"kind": "reference"` for a partner's file format, a regulation,
  a vendor guide or another team's library rules.
- **`/ctx-external share`**: gives a pack you wrote to another team or product (without your `our-usage.md`),
  with one shared source everyone updates from.
- [EXTERNAL-CONTEXT.md](EXTERNAL-CONTEXT.md): a quick start for "I have a file", reference documents, sharing.

## 2.8.0 (November 2026)

**Added**
- **Related stories in `/ctx-story-start`:** it lists the stories linked to the named one as Related (id, title,
  state, assigned to, what each changes) and asks: just this story, all of them, or pick. Several stories are
  searched once, so files more than one changes show up, then ordered (a story another builds on goes first).
  Each keeps its own plan, branch and pull request; the story pack's "Story set" table tracks the order, and
  `/ctx-story-finish` names the next story and the branch to start it from.

## 2.7.0 (November 2026)

The agent guides each step; flows are contracts between repos.

**Added**
- **`context-tools next`**: works out from the files where the setup stands (kit, catalogue, context per repo,
  schema owners and exports, product flows, external packs, reviews) and names the next step with the words to
  say to the agent. The chat-start note shows it until the setup is done; the setup skill answers "what's next?".
- **`schemas` prints the export command for each schema** (`pg_dump`, or `mysqldump`), writing to its owner's
  folder, with the database name from the service's configuration (left as `<database>` when the services that
  change a schema disagree). The agent never connects to a database; the person runs the command.
- **Endpoint paths in the names check**: `POST /api/orders/{id}/cancel` on a page is looked up in OpenAPI files
  and controller mappings (class prefix plus method); a change that removes or renames the path warns.
- **Product flows as contracts**: `/ctx-product` writes the hand-offs between repos (about ten steps plus
  "Across the boundaries"), each step linking to the repo's area page; internals go into draft area pages in
  that repo. A flow page over 60 lines warns (`CONTEXT_FLOW_MAX_LINES`).

- **`/ctx-deep`**: a dedicated command for the in-depth pages (architecture, domain, data, API,
  dependencies, security, testing, operations; screens for a UI; area pages for features). It opens with a
  menu of the pages this repo can have and their state (`context-tools pages`), and asks which to build:
  recommended for the next stories, all of them, the ones you pick, or none for now. Replaces
  `/ctx-create deep`; `/ctx-create` writes only what every chat reads. Setup asks the same question once.
- **`/ctx-bug-start`**: a bug from a work item to a pull request. Hotfix (production) or bugfix (QA, UAT) from
  the naming convention, the base branch asked, a failing test that reproduces it, the root cause (missing
  knowledge or a code mistake), the smallest fix after a yes, then `/ctx-story-finish`. Missing knowledge gets
  the line that would have prevented it.
- **`/ctx-pr-review`**: reviews a branch or a colleague's pull request in a new chat, against `AGENTS.md`, the
  rule files, the pages for the changed files (`pages-for`), `check --base`, a test per change in
  behaviour, the title convention, data and contract changes, and the packs of services you do not own.
  Findings with severity, file and line, and the rule each comes from; it never approves or posts. Named
  `ctx-pr-review` because Claude Code has a built-in `code-review` skill, and a repo skill with the same name hides it.
- **Staying on track**: a request in the middle of a story that is different work is named as such; the
  agent asks whether to add it to the plan, park the story and do it on its own branch, or note it for
  later (in `AGENTS.md` and `/ctx-story-start`).
- `next` also recommends the in-depth pages the first stories need: the API page of a service other repos call,
  and the area page each product flow links to.

**Changed**
- **The kit is called ctx kit, and every skill and agent starts with `ctx-`:** `/ctx-create`, `/ctx-deep`,
  `/ctx-update`, `/ctx-assess`, `/ctx-learn`, `/ctx-external`, `/ctx-setup`, `/ctx-onboard`, `/ctx-story-start`,
  `/ctx-story-finish`, `/ctx-bug-start`, `/ctx-pr-review`, `/ctx-product`, `/ctx-cross-repo-story`; agents
  `ctx-steward` and `ctx-design-reviewer` (Codex: the `ctx-design-review` skill). Type `/ctx` to see them all;
  they cannot clash with an agent's built-in commands or a team's own skills. The installer now treats anything
  named `ctx-…` as the kit's, so a team's own skills must not use the prefix. Repos installed with an earlier
  2.x keep the old skill folders: delete them, or reinstall.
- Setup asks about databases and services you call but do not own, fills in the catalogue from the code for you
  to confirm, and follows `next` after the install.
- `/ctx-story-start` says when no page covers an area the story changes; `/ctx-story-finish` writes a new area page
  naming its code, as a draft for the owner to review in the same PR.
- `/ctx-create deep data`: one export per schema in `docs/context/data/<schema>/`, the export command from
  `schemas` when one is missing.
- [PILOT-WALKTHROUGH.md](PILOT-WALKTHROUGH.md) rewritten agent-first: for each step, what you say, what you
  give, what the agent does, what you review; what is written once and what each story adds; the three pages of
  one feature (UI, service, product flow).

## 2.6.0 (November 2026)

Services you do not own: context packs.

**Added**
- **Context packs** for services another team owns (an authorization service, a vendor's identity provider):
  `README.md`, the API contract, pages for callers and `pack.json` with a version, kept as one read-only
  copy at the highest level that calls the service (organisation context repo, home repo
  `context/external/<service>/`, or one repo's `docs/context/external/`), with your own `our-usage.md`.
- **`/context-external`** skill: `create` writes a pack from a published one, or from the contract, the
  provider's docs and your calling code, and registers it; `publish` builds your own service's pack;
  `update` refreshes a copy and fixes what the update made untrue.
- **`context-tools pack`** (provider): pages marked `audience: consumers` and the API contracts into a pack,
  anchors dropped, secrets refused, version from `--version`, `pom.xml` or `package.json`.
- **`context-tools external [--sync]`**: lists packs, versions and missing parts, compares with the
  published source, updates the copy (keeping `our-usage.md`) and records the version in `catalog.json`.
- `catalog.json` `"external"`; the system map and `hub.mjs status` show external services.
- `/story-start` reads the packs of the services a repo calls; the plan names the pack version.
- [EXTERNAL-CONTEXT.md](EXTERNAL-CONTEXT.md) with two flow diagrams; roadmap: bugs, staying on track, code
  review, Azure DevOps, history of past stories.

**Changed**
- The names check and anchor checks skip a pack's own pages (their names live in the provider's code) and
  check `our-usage.md`; an update that removes a field your pages name warns.

**Fixed (found running a three-repo pilot)**
- A service that only reads another service's table (an entity on a schema `catalog.json` gives to another
  repo, or a table in another export of the same repo) is no longer reported as "not in the schema file".
- A migration that changes only another repo's schema, or a shared one, no longer asks for this repo's export.
- A name written as what not to use ("`OrderVoided`, not `OrderCancelled`", "instead of `X`") need not exist.

**Docs**: [PILOT-WALKTHROUGH.md](PILOT-WALKTHROUGH.md): a pilot from an empty folder to a merged story (three
repos, two databases, four schemas, an external service), with real output and two diagrams.

## 2.5.0 (November 2026)

Pages name their code; the checks follow the names, across services and their data.

**Why.** In 14 runs on a 31-page test product (Claude Code), pages with and without anchors gave the same
results: the agent found the pages by searching for the names it was about to change, before it edited.
Research on outdated documentation detects it the same way: by checking that the code a page names still
exists. And nothing checked what one service relies on from another.

**Added**
- **Names check.** Pages name the code they describe in backticks (`OrderService.remove`, `OrderVoided`,
  `deleted_at`, `orders.status`, a file path). `context-tools names` lists names the code does not have, looking
  in every cloned repo of a workspace and in the schema exports for `table.column`. At commit and in the pull
  request check, a warning for each line that names code the change removes. `<!-- names: ignore X -->` on a
  page for a name that lives outside the workspace or is planned; `--no-names` skips it.
- **Product pages checked from each service.** A service's commit and pull request check also read the home
  repo's pages: an event the service renames, a column of shared data it drops, or a file a product page
  anchors warns in that service's own pull request.
- **Schema ownership.** `context-tools schemas` works out, per database schema, which repo's migrations change
  it and which repos only read it (entities, SQL), and where its export and table pages belong: the owning
  service, a migrations repo, or (several services, no owner) the home repo. `--write` records it in
  `catalog.json` for a person to confirm. A migration that changes a schema another repo owns, or a shared
  one, warns. `/context-create deep data` and `/product-context` start from it.
- **Data across services**: a product page template (`references/data-across-services.md`) for IDs that point
  into another service's data and the columns other services read; the names check keeps it true.
- A service with several schemas keeps one export per schema; a migration warns only about its own export.
- `hub.mjs check` also lists names no cloned repo has; joining a workspace refreshes the system map.

**Changed**
- Anchors are optional: for a line with no name to point at. Existing anchors are checked as before.
- Readiness counts a statement as traceable when it names its code or anchors it.
- `pages-for` also lists pages that name a file's class or path ("names it").
- Skills, templates and docs ask for code names instead of anchors on every line; `ARCHITECTURE.md`,
  `MULTI-REPO.md` (schemas, product pages checked from services) and the management briefing updated.
- The home repo's starter platform pages mark their example names, so a new workspace starts without warnings.

## 2.4.0 (November 2026)

Context that is used, and pull requests that say what they are.

**Added**
- **Product pages reach stories.** In a product workspace, `pages-for <file>` also lists the home repo's pages
  anchored to that file (flows across repos, platform rules), so `/story-start` reads the flow that says which
  event another service listens for, and `/story-finish` names the product page a change affects.
- **Which pages agents read.** The agent hooks record each context page an agent opens (Copilot, and Claude
  Code, whose hook now also sees reads and shell commands), whether through the file-read tool or printed in
  the shell (`cat`, `head`, `tail`, `sed`, `Get-Content`, with `cd` and `*` understood). `context-tools usage`
  lists pages by how many chats opened them, and the pages nobody opened.
- **Branch and pull request convention** (`.ai-kit/conventions.json`, team- or org-owned): per kind of work
  (feature, production fix, QA/UAT fix, maintenance) the work item type, branch pattern, title prefix and
  metrics category; promotion branches exempt. `context-tools conventions` works out the type from the work
  item and prints the branch, title and work item link. `/story-start` proposes the branch and creates it
  after asking; `/story-finish` writes the title and link; the commit check warns about a branch that does not
  follow it; the pull request check compares branch and title. `check`: off, warn or block. `install.mjs --org`
  copies the organisation's version.
- The workspace home repo gets a `CLAUDE.md` (`@AGENTS.md`), so Claude Code reads its rules.

**Changed**
- `--upgrade` refreshes the kit's own Claude Code hook entries and keeps the team's own hooks.
- `/story-start` starts its knowledge step with one `pages-for` call over the files the story touches, reads
  every page it names, and no longer lists or reads whole context folders; the story pack records each page
  read and why. The plan template has a "Context read" section.
- `MULTI-REPO.md` rewritten around the product workspace, with the rule for what lives in a repo and what in
  the home repo; `ORG-LEVEL.md`, the root `GUIDE.md`, `kit/GUIDE.md` and the management briefing updated.

## 2.3.1 (November 2026)

**Changed**
- Setup planner: two or more repos next to the kit suggest a product workspace, even when one already has
  its own copy (it moves in and keeps its knowledge); choosing the workspace turns product context on.
- `ARCHITECTURE.md` checked against the kit and corrected: skill and principle counts, the skills table
  (`/kit-setup`, `/cross-repo-story`), what the checks block and what they only flag, the file-level limit of
  anchors, generated knowledge going stale until rebuilt, the optional pull request check, OpenSpec's default
  workflow, the product workspace as the model for many repos and what belongs in a repo versus the home repo,
  the schema export, the research that does not support context files, and the first with/without test.
- The four architecture diagrams redrawn for 2.3; their sources are now in `docs/images/src/`
  (`tools/diagrams.py` writes them, `tools/build-diagrams.py` renders the PNGs).

## 2.3.0 (November 2026)

Setting up the kit is one sentence to an agent, or one command in a terminal.

**Added**
- **Setup agent** (`kit/SETUP-AGENT.md`): put the kit next to your repos and tell any agent "Set up the AI
  context kit for the repos in this folder. Follow <kit>/kit/SETUP-AGENT.md." It looks at every repo, asks
  once (a product workspace or each repo on its own, which repos, which agents, product context or not, the
  pull request check, OpenSpec, Graphify, which repos get context now), shows the plan, runs it after a yes,
  then offers context repo by repo, database pages, product pages and the pipeline step.
- **`kit/setup.mjs`**, the planner behind it: `scan`, `plan` (`--json` for agents), `apply --yes`, or no
  command for questions in a terminal. The plan comes from what is on disk each time, so running it again shows
  only what is left; it moves repos with their own copy into a workspace, upgrades older repos (with the
  follow-up steps a version needs), links a teammate's clone, skips repos with uncommitted changes, never
  commits or pushes, and ends with each repo's `doctor` result.
- **`/kit-setup` skill** in every set-up repo: "add repo X", "we also use Codex", "upgrade the kit", "is it
  working?".
- **Pull request check in the pipeline you already have:** `kit/snippets/ci-step-azure.yml`,
  `ci-step-member-azure.yml` (its own job, so the home repo checkout does not change your build's paths) and
  GitHub versions.

**Changed**
- `--ci` is optional everywhere and no longer in the example commands. It never edits an existing pipeline:
  it writes a separate pipeline file.
- `doctor` finds the pull request check in any pipeline file that runs it, and no longer warns when there is
  none (it is optional).
- `kit/GUIDE.md`: setup with the agent first, then by hand; a section on the pull request check.

## 2.2.0 (November 2026)

The database context needs less hand work and catches its own mistakes.

**Added**
- `schema-import` reads the code without running it (JPA entities in Java and Kotlin, `@MappedSuperclass`
  fields, Spring Data repositories, SQL strings, MyBatis mappers, migrations; not test code). Each table
  page lists its entity, repository, SQL and migrations with anchors, the fields named differently from
  their column, references that exist only as `@JoinColumn`, and allowed values from Java enums.
  It flags enums stored as numbers (ORDINAL) and lists where the code and the schema disagree: a column
  or table the export does not have, enum values that differ. `--no-code` skips this.
- The import prints only the questions the code cannot answer: references without a foreign key that no
  entity explains.
- `check`, `ci` and the commit check say when table pages are out of date with the schema file or the
  code, and when a migration changed but the schema file did not. They do this only when a schema file,
  table page, migration or data-access code changed.
- Agent hooks: editing an entity, repository or migration asks the agent to run `schema-import`, not to
  edit the generated part; the end-of-task check lists only problems in files the agent touched.
- `context-tools review <page|folder> --by <name>`: a person marks pages reviewed (status `stable`, the OKF
  review event), unused template lines are removed, and pages with broken anchors or no "Meaning" are
  refused. It runs only in a terminal a person types in, so an agent cannot sign off its own pages.
- `doctor` shows the data context: schema file, table pages, how many are linked to code and reviewed, and
  whether a rule file sends agents to the pages.
- `kit/GUIDE.md`: database context, step by step.
- `install.mjs --source <url>`: records where your team keeps its copy of the kit in `.ai-kit/kit.json`
  (a user name or token in the URL is removed).

**Changed**
- `.ai-kit/kit.json` no longer records the public kit repo's address, and names the kit `ai-context-kit`.
  `--upgrade` removes the old address from existing repos; an address set with `--source` is kept.
- A refresh that changes only the code lines on a table page keeps the owner's review; a change to the
  table's structure still resets it.
- New table pages have "Other code that reads or writes it" (only what the import cannot see) instead of
  "Code that reads or writes it".
- Anchors inside generated parts no longer raise "is this line still true?" warnings; the import check
  covers them.
- The commit check reads files from disk unless they have unstaged edits: about ten times faster with
  hundreds of table pages.

## 2.1.1 (November 2026)

- `schema-import` reads a **DDL dump** (`.sql`) directly: PostgreSQL `pg_dump --schema-only` and DB
  viewer exports (DBeaver, pgAdmin, DataGrip); simple MySQL and SQL Server tables mostly work. Tables,
  columns, defaults, keys, foreign keys (inline or `ALTER TABLE`), unique and check constraints, indexes,
  comments, views, enum values and triggers. Flyway and Liquibase history tables are skipped. No database
  connection and no extra tool needed.
- A table page that already exists (for example from `/context-create deep`) keeps every word; the
  importer adds a "Generated from the schema" section, and finds pages named with or without the schema.
- Rows inside a generated block count as anchored when its `Source:` line is anchored.
- A relative schema path works together with `--repo`.
- `/context-create deep data` spells out the data steps: import, link tables to code with anchors, ask about
  references without a foreign key and status values, link from `data.md`, add a data-access rule file.

## 2.1.0 (November 2026)

Two ways to set the kit up, OpenSpec back to its default documents, and a user guide inside the kit.

**Added**
- **Product workspace** (recommended for a product with several repos): one home repo holds every skill,
  agent, hook, the context tool and the product context; each repo holds only its own knowledge, so each
  skill appears once in the editor and the kit is upgraded once.
  - `install.mjs --create-workspace <home>` creates the home repo; `install.mjs <repo> --workspace <home>`
    registers a repo (catalogue, `product.code-workspace`, commit check from the home repo, a small stamp,
    the PR template, and with `--ci` a pipeline that checks out the home repo).
  - `--upgrade` with `--workspace` removes a repo's own copies of the kit and of OpenSpec's tool files.
  - The home repo's session note lists every repo, those without context yet and those not registered;
    `doctor` in the home repo checks every repo.
  - `node scripts/hub.mjs claude` starts Claude Code in the home repo with every repo added.
  - `/product-context update` refreshes only the product pages a new or removed repo affects.
- `kit/GUIDE.md`: the kit's user guide (both setups, every skill, a story start to finish in each agent).
- A discovery pass at the start of `/context-create deep` (stack, file categories, domains, style per
  file kind).
- Change ids start with the work item number as it is: `48213-add-report-export`.

**Changed**
- OpenSpec uses its **default** documents (proposal, specs, a design when needed, tasks). The kit no
  longer installs the custom `story-tdd` schema; `openspec/config.yaml` gets only a short context and
  test-first guidance. `--upgrade` switches a repo back to `schema: spec-driven`; changes already started
  with `story-tdd` keep it until archived. A team's own design or test-scenario format runs as its own
  skill after `/opsx-propose`.
- Without OpenSpec, `/story-start` writes one `plan.md` instead of a technical design and a test plan.
- `/story-finish` and the design reviewer check that every scenario has a test, from the specs and tasks.
- The product hub skill is now `product-context`.
- Git hooks find the context tool next to themselves, so one `.githooks/` folder serves every repo.

**Removed**
- `kit/openspec-schema/` and `--keep-schema`.

## 2.0.0 (November 2026)

The kit now works the same in GitHub Copilot, Claude Code and OpenAI Codex, shows whether its checks run,
upgrades without spending tokens, and has the groundwork for agents that work without a chat window.

**Upgrading from 1.x**

```bash
node kit/install.mjs <repo> --upgrade --dry-run     # see the changes first
node kit/install.mjs <repo> --upgrade
node .ai-kit/context-tools.cjs migrate               # page format; no AI, no tokens
node .ai-kit/context-tools.cjs doctor
```

Then replace old skill names in your own files if the installer lists any (`AGENTS.md`, pipelines):
`/story-to-change` → `/story-start`, `/context-bootstrap` and `/context-baseline` → `/context-create`
(`/context-create deep` for the in-depth pages), `/context-refresh` → `/context-update`, and
`.github/hooks/scripts/context-tools.cjs` → `.ai-kit/context-tools.cjs`. A plain install on a 1.x repo
stops and asks for `--upgrade`.

**Changed**
- One home for the kit's own files: `.ai-kit/` (context tool, version stamp `kit.json`, readiness weights
  `readiness.json`, CI templates). Every tool, the git hook and CI use the same path.
- Skills, seven instead of eight: `context-create` (quick, or `deep` for one page per dimension),
  `context-update` (also page format and table pages), `context-assess`, `context-learn`, `story-start`,
  `story-finish`, `onboard-me`.
- Page metadata moved from a one-line header to frontmatter following the Open Knowledge Format (OKF
  v0.3): `type`, `status` (draft, stable, deprecated), `verified` review events, `generated`, plus the
  kit's `dimension` and `owner`. Two different reviewers make an independent review. Reviews older than a
  page's `generated` date stop counting. 1.x pages are still read until migrated.
- Generated pages without a human review are capped at 3 in the readiness score.
- Always-loaded size counts one tool's rule folder, not every tool's.
- Product hub skill `hub-baseline` is now `hub-context` (existing hubs keep their copy; copy the folder from
  `kit/hub-template/` to update).

**Added**
- `--tool codex`, `--tool copilot,claude`, `--tool all`. Codex gets `AGENTS.md` and `.agents/skills/`
  (the design reviewer becomes the `design-review` skill there). With Copilot and Claude Code together,
  duplicate hook calls are ignored.
- `context-tools doctor`: hook files, harness settings, git hook, skills, CI, and when each hook last ran.
- Hook activity log in `.git/ai-kit/hook-log.jsonl`; `status` shows the last runs. Claude Code shows a
  one-line message at session start.
- Every skill ends with **What changed · Checks · Next**.
- `design-reviewer` agent: fresh-eyes, read-only review of a story's plan before code, called from
  `/story-start`. The idea comes from Google's Elephant-Goldfish Model.
- `context-tools schema-import`: one page per table from a tbls `schema.json`, refreshing only the
  generated part; detects references without a foreign key. `data-sources.md` explains code, schema file,
  catalogue and database MCP sources.
- `context-tools ci` and `--ci azure|github`: the pull request check, with a note when code changes arrive
  without an OpenSpec change folder.
- `context-tools mcp` and `--mcp` (preview): an MCP server with `context_for_files`, `context_check`,
  `context_readiness`, `context_status`.
- `context-tools pages-for <file>`.
- `/story-start` works without a person in the chat: it records assumptions and stops after the plan.
- Claude Code hooks are merged into an existing `.claude/settings.json` instead of asking you to merge.
- `ROADMAP.md` (maturity levels), `tools/test-kit.sh` (end-to-end test of the kit).

**Removed**
- `kit/optional/azure-pipelines-context-check.yml` (now `.ai-kit/ci/azure-pipelines.yml`, installed).

## 1.6.1 and earlier

See the git history: organisation layer (1.6), in-depth context and readiness score (1.5), stories across
several repos (1.4.1), fixes from a full review and story sizing (1.4), the story-tdd OpenSpec workflow.
