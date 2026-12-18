# Changelog

## 4.0.0-beta.8 (18 December 2026): the kit folder has its own setup agent

Put the `kit/` folder next to the repos (on its own is enough), open it in the coding agent and say "set up the
kit". Nothing needs to be copied or pointed to first.

**Added**
- `kit/AGENTS.md` and `kit/CLAUDE.md`. They say what the folder is and send setup requests to `SETUP-AGENT.md`.
- A `ctx-setup` agent or skill for each tool, inside the kit folder: `.github/agents/ctx-setup.agent.md` (GitHub
  Copilot), `.claude/skills/ctx-setup/` (Claude Code, `/ctx-setup`), `.agents/skills/ctx-setup/` (Codex,
  `$ctx-setup`). Each is a short pointer to `SETUP-AGENT.md`, so the guide stays in one place. Claude Code gets a
  skill, not a subagent, because setup asks the person questions.
- These files serve only the kit folder. The installer copies from `files/`, `optional/` and the templates, and
  never installs them into repos.

**Changed**
- The kit folder works on its own: `setup.mjs` looks for repos in the folder that holds the kit folder, or, in a
  whole copy of the repository, in the folder that holds the repository. It never lists the kit as a repo.
- `CHANGELOG.md` moved into `kit/`, so a shared kit folder carries it for upgrades.
- `<kit>` in the guides now means the kit folder itself (`node <kit>/setup.mjs`, `<kit>/SETUP-AGENT.md`).
- README, HOW-IT-WORKS section 5, `kit/README.md` and `SETUP-AGENT.md` describe the new start.

## 4.0.0-beta.7 (16 December 2026): a route for every context file

The question this answers: how does the agent know when to read each context file, so it opens what the story
needs and nothing else? Every file now has a written route, and a script checks it.

**Added**
- `context-tools routes [--all] [--json]`: every context file with what sends the agent to it (every chat, a file
  path, a story step, a "Where to look" line, a link from a page) and the line that says when; pages with no route;
  pages a "Where to look" line or a flow step names that are not written yet; pages reached only through a folder
  line (the agent would guess by file name).
- `check` warns about a page in `docs/context/` or `context/` that nothing points to (`--no-routes` skips it);
  `doctor` adds a routes summary and says whether page reads are being logged.
- Home repo: a "Where to look" section with one task-worded line per page: system map, architecture, term map,
  flows (one line per flow, added by `ctx-product`), each platform page, data across services, contracts,
  external packs, initiatives, decisions. It replaces "read the relevant file in context/platform/".
- Home repo: `context/platform/runtime-config.md` template (config sources, new properties, environment
  variables, secrets, feature flags, profiles).
- `ctx-create` writes a starter term map (`docs/context/glossary.md`, 8 to 20 rows from screen labels, routes and
  entities, plus the person's own words) and task-worded "Where to look" lines.
- `find` follows a term map row it ranks in the top 5: the files its code names point to (class, file, or the
  controller that maps a named endpoint) come right under it, marked "via term map".
- `pages-for` on a controller or OpenAPI file also lists lines that name an endpoint the file maps (a flow step
  naming `POST /api/v1/reports/{id}/export` is about the controller).
- Claude Code: the after-tool hook also runs on `Read`, so pages opened in Claude Code are logged and `usage`
  shows which pages are used and which never (it was Copilot only).

**Changed**
- `ctx-story` and `ctx-dev`: route by the "Where to look" lines (open the file of each line the story matches, and
  no other); in a product workspace, the flow page of the feature and the repo pages its steps link; the plan
  names "Context read:", the pull request names "Context impact:".
- `ctx-deep` and `ctx-product`: every page written gets its "Where to look" line (a table of task wordings per page
  type); `routes` must show no page without a route. `ctx-product` writes the missing area page a flow step links.
- `ctx-context` audit mode also runs `routes` and `usage` (labels: no route, never read). `ctx-learn` can add a term
  map row or sharpen a "Where to look" line when an agent missed a page.
- `ctx-cross-repo-story` builds each repo with `ctx-story` (it named `ctx-story-start`, which 4.0 does not
  install); `ctx-product`, `next` and the pull request template no longer name `ctx-story-finish` or `ctx-update`.
- The pull request template follows the 4.0 flow: acceptance checks, assumptions, review, context read, context
  impact.
- `check` names: backticked paths to other context pages, and text in HTML comments, are no longer read as code
  names.

## 4.0.0-beta.6 (16 December 2026): in-depth pages in the default install, written on request

**Changed**
- `ctx-deep` is installed by default again (it was an extra since 4.0.0-alpha.1). Nothing is required: `ctx-context`
  offers the menu after `AGENTS.md` (recommended for the next stories, all, let me pick, none for now) and writes
  only the pages the person picks. Agents still open a page only when a task needs it.
- `next` lists in-depth pages under "Optional", never as the next step.
- The area page template now ships with `ctx-deep` (`references/area-page.template.md`); it no longer needs the
  `ctx-story-finish` extra.
- `--with ctx-deep` still works and adds nothing (it says the skill is part of every install now).

**Fixed**
- `pages` and `next`: a repo with a plain `schema.sql` (for example `src/main/resources/schema.sql`) and no migrations folder
  now counts as owning data, so the data page is offered.

## 4.0.0-beta.5 (16 December 2026): see how context was found

**Added**
- `find --explain`: the search terms (and the words left out), the repos searched, the weight of each kind of place,
  and each hit's score as `[terms^2 x weight = score]`.
- Lookup log: every `find` and `pages-for` call (agent, person or MCP `context_for_files`) is appended to
  `.git/ai-kit/lookups.jsonl` with time, caller hint (claude-code, vscode, codex, ci, terminal), session id when the
  tool sets one, and the top answers. New command `lookups [--last N] [--json]` prints it.

**Fixed**
- `find --limit N`: N is no longer read as a search word.

## 4.0.0-beta.4 (16 December 2026): the story flow locates context for vague wording

**Changed**
- `ctx-story` step 1 has a **Locate** step, and `ctx-dev` names it: when the work item's words do not name the code,
  open the term map and run `context-tools find <words>`; run `context-tools pages-for <files>` before editing.
  Skipped when the work item already names the class, endpoint or table.
- `find` searches files that are not committed yet (`git grep --untracked`; git-ignored files stay out).
- `find` counts screen text in the source language only: in a folder of locale files (`en-US.json`, `de-DE.json`,
  `messages_fr.properties`...) it keeps the `findLocale` file (`workflow.json`, default `en`). A folder with no
  file in that language keeps all of them.
- `doctor` warns when `.gitignore` hides `docs/context/`, `context/` or `AGENTS.md`.

## 4.0.0-beta.3 (16 December 2026): legacy code support, diagrams, simpler docs

**Added**
- **`ctx-health` skill** (read-only): hotspots, competing patterns, untested areas, marked debt, old versions,
  likely dead code and the team's own tools; asks which pattern new code should use; writes
  `docs/context/health.md` (findings, ranked backlog, per-module level to reach) and, only for patterns a person
  confirms, an `AGENTS.md` section "Legacy patterns: do not copy". Optional business-rule cards.
- **Health step in `ctx-create`** (step 1b): `health.depth` none, quick or full; asked once, none recommended for
  a new or modern repo. No confirmed legacy pattern means no legacy section.
- **Refactor and upgrade stories** (`ctx-story` `references/refactor.md`): characterization tests first, one step
  per pull request (`modernize.maxFiles`, default 15), never mixed with features, plan always waits, always one
  `ctx-reviewer` review, a way back for every step, context updated when a pattern is gone.
- **Engines** for the mechanical part: `workflow.json` `modernize.tools` (for example OpenRewrite or `ng update`);
  none installed by default.
- **Optional commit-time guard:** `.ai-kit/legacy-patterns.json`; `context-tools check --staged` and `--base`
  warn when a change adds a line matching a listed legacy pattern. Existing code is never flagged.
- **Optional Mermaid diagrams** in `ctx-product` and `ctx-deep` pages (`workflow.json` `diagrams`: none, key, all).
- `docs/LEGACY-CODE.md`; simpler diagrams with the question points marked in README and the docs.

**Changed**
- `ctx-story` follows the neighbouring code unless `AGENTS.md` lists its pattern as legacy; `ctx-reviewer` flags new
  uses of a listed pattern and reviews every refactor; `ctx-dev` and `ctx-context` know the refactor rules and the
  health mode.

- ctx-context is the single agent for all context work: it maps plain requests (create, health check, deep
  pages, diagrams, product pages, lessons) to the right skill; no skill names needed.
- Health backlog items have stable IDs (H-1, H-3.2); pick one up with ctx-dev "fix health item H-3" and list them
  with "show the health backlog".
- The health check is documented as optional everywhere; in-depth pages never wait for it.
- `ctx-researcher` runs only when asked ("research the other repos") or with `research: parallel` in
  `workflow.json`; by default ctx-dev reads the other repos itself.
- A review can be asked for on any story: "review this" to ctx-dev, or `ctx-reviewer` / `ctx-security` in a fresh
  chat with a branch. The `review` setting only decides when one runs without being asked.
- Health check in a product workspace: asks which repos to check; one `health.md` per repo plus an overview in
  the home repo.
- The ctx-context guard now allows `.ai-kit/workflow.json` and `.ai-kit/legacy-patterns.json`.

## 4.0.0-beta.2 (16 December 2026): one version per branch, context creation documented

- New branch `ctx/4.0` holds only kit 4.0: the kit, setup, tests and two docs. The 3.x guides, web pages,
  reports, research notes, demo, video material and templates were removed from this branch (they stay on `main`
  and the older branches).
- `docs/CONTEXT-CREATION.md`: the three context levels (repo essentials, product picture, in-depth pages), the
  flow, the setup questions, the five questions `ctx-create` asks and where each answer goes, every file created
  and what it is for, and how context stays true.
- `docs/HOW-IT-WORKS.md` is now `docs/HOW-IT-WORKS.md`. No change to agents, skills or the installer.

## 4.0.0-beta.1 (16 December 2026): six named agents, one review only where it matters

The release candidate of 4.0. Full design, diagrams and what each part does: `docs/HOW-IT-WORKS.md`.

**Changed**
- **Six named agents are installed by default again** (`ctx-dev`, `ctx-context`, `ctx-researcher`, `ctx-ui-mapper`,
  `ctx-reviewer`, `ctx-security`), rewritten for the one-chat flow. Each helper runs only on a trigger: a
  researcher per extra repo, the UI mapper when a design is linked, one review for a sensitive story, ctx-context
  for setup and approved lessons. `ctx-plan-reviewer` stays optional.
- **At most one fresh review per story, sensitive stories only** (`workflow.json` `review`: `sensitive` default |
  `always` | `off`; the alpha's `auto` and `on` are read as `sensitive` and `always`). `ctx-security` reviews
  security fixes and changes to authentication, permissions, secrets, personal data or `sensitivePaths`;
  `ctx-reviewer` reviews money, data and migrations, and API or event contracts. Never both.
- **One fix pass:** Blockers and Should-fix items go back to the builder once; a skipped Should-fix needs a
  one-line reason in the pull request text.
- **Reviewer brief:** the review agent gets the work item, acceptance checks, plan, answers and assumptions and
  the changed files (not the chat). `ctx-reviewer` adds security, money and data checks, since it is the only
  review those stories get. `ctx-security` gains an on-demand mode for a branch, folder or scanner report.
- `ctx-dev` is now a short agent that runs `ctx-story` and holds the helper trigger table; `ctx-researcher` and
  `ctx-ui-mapper` no longer depend on `find`, `pages-for` or the 3.x story pack; `ctx-ui-mapper` is design-tool
  neutral.

**Upgrade note:** `--upgrade` from the alpha adds the four agents back. `workflow.json` is the team's and is not
changed; `"review": "auto"` keeps working as `sensitive`.

## 4.0.0-alpha.1 (December 2026): thin by default

One chat per story, with questions only where they change the result.

**Added**
- **`ctx-story` skill:** the whole story in one chat: read, an uncertainty ledger, questions with no cap
  (always for high-impact and sensitive unknowns, rounds of up to 5), a 5 to 10 line plan that waits for a yes
  only for sensitive changes, tests first, a fresh `ctx-reviewer` subagent, pull request text, up to 3 lessons.
- `install.mjs --with <names>|all` (and `setup.mjs --with`): adds parts from `kit/optional/`; recorded in
  `.ai-kit/kit.json` `extras` and kept on `--upgrade`.
- `workflow.json` keys `planStop` (sensitive | always | never), `sensitivePaths`, `review` (auto | on | off),
  `openspec` (off | on), `security.framework`.

**Changed**
- Default install: 4 skills (`ctx-create`, `ctx-story`, `ctx-learn`, `ctx-setup`) and 2 agents (`ctx-reviewer`,
  `ctx-security`). Every other 3.x skill and agent moved to `kit/optional/`.
- `ctx-create` writes or prunes `AGENTS.md` only (under 100 lines, with a person's answers); in-depth pages are
  optional (`ctx-deep`).
- `ctx-reviewer` is a self-contained completion review (no plan mode, no dependency on `pages-for` or
  `ctx-pr-review`); `ctx-security` reads `security.framework` and `AGENTS.md` instead of `pages-for`.
- Hooks: only `post-edit` is installed. `--upgrade` removes the kit's session-start and stop entries and keeps the team's own.
- `context-tools next` offers a step only when its skill is installed, and ends with `/ctx-story`.

**Upgrade note:** `--upgrade` from 3.x removes the kit skills and agents that left the default and lists them.
Run it with `--with <names>` (or `--with all`) to keep any.

Versions before 4.0 are described in the changelog on `main`.
