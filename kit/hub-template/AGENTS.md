# Product context hub — agent context

This repo holds what no single micro-frontend or service owns: the catalog of repos, the system map,
platform rules, published API contracts and notes for stories that span several repos.
It contains no application code. In a product workspace it is also the **home repo**: the kit's skills,
agents, hooks and context tool live here once, for every repo in the workspace.

## Working across the repos (product workspace)
- Each repo keeps its own `AGENTS.md`, rule files and `docs/context/`. Read the repo's `AGENTS.md` before
  working in it; its rules win for its code.
- Run OpenSpec commands inside the repo that changes (`cd <repo>` first), never here.
- The context tool works on any repo: `node .ai-kit/context-tools.cjs check --repo ../<repo>`.

## Where to look (open a file only when the task matches its line)
<!-- One line per page, worded by the task that needs it. ctx-product adds a line for every page it writes.
`node .ai-kit/context-tools.cjs routes` lists every context file and what sends the agent to it;
`check` warns about a page nothing points to. -->
- Which repos a story touches, who owns them, who calls whom: `context/system-map.md` (generated from
  `catalog.json`, never edit by hand; `node scripts/hub.mjs map`). Impact of an API change: `node scripts/hub.mjs impact <repo>`.
- A new feature, a new repo, or "where does this belong": `context/architecture.md`
- Story or bug in business words (not code names): `context/glossary.md` (term map), then `node .ai-kit/context-tools.cjs find <words>`
- Changing what passes between repos for one feature (an endpoint, an event, a field): its flow page in `context/flows/`, one line each below.
  <!-- ctx-product: one line per flow, e.g. "- Export a report (reports-mfe → report-service): `context/flows/export-report.md`" -->
- Login, tokens, permissions, roles, who may do what: `context/platform/auth.md`
- Error responses, exceptions, log lines, correlation ids, personal data in logs: `context/platform/errors-and-logging.md`
- Config properties, environment variables, profiles, feature flags, where secrets come from: `context/platform/runtime-config.md`
- Loading screens into the shell, routes between micro-frontends, shared libraries: `context/platform/micro-frontends.md`
- Data that several services read or change: `context/data/across-services.md`
- Calling or changing a service API: `contracts/<service>/` (copies; change the contract in the service repo, never here)
- Calling a service we do not own (`catalog.json` "external"): `context/external/<name>/README.md`, then its our-usage.md
  (a copy; update it only with `context-tools external <name> --sync`)
- A story that touches more than one repo: `initiatives/<id>.md` and the `ctx-cross-repo-story` skill
- Why something product-wide is the way it is: `context/decisions/`
- Inside one repo: that repo's `AGENTS.md`, then its own "Where to look".

## Rules
- Each repo's own rules live in that repo's AGENTS.md. Do not copy them here.
- When a story changes a service API, the service change goes first and every micro-frontend that calls
  it (see the matrix in `context/system-map.md`) is checked.
- Repo-level impact: `node scripts/hub.mjs impact <repo>`. Code-level impact: `graphify affected` inside the repo.

## Commands
- `node scripts/hub.mjs map` — regenerate the system map after editing `catalog.json`
- `node scripts/hub.mjs workspace <area|repo>` — VS Code workspace for a story
- `node scripts/hub.mjs status` — which repos are cloned and their context health
- `node scripts/hub.mjs contracts` — which hub contract copies are out of date
- `node scripts/hub.mjs check` — every name these pages mention still exists in some repo, every `[anchor: repo:path]` resolves; lines whose code changed since review
- `node .ai-kit/context-tools.cjs schemas` — which repo changes and which reads each database schema
- `node .ai-kit/context-tools.cjs external [<name>] [--sync]` — external services' context packs: versions, updates
- `/ctx-external create <name>` — write the context pack of a service we call but do not own
- `node scripts/hub.mjs readiness` — readiness score of this hub's context
- `node scripts/hub.mjs claude` — start Claude Code here with every cloned repo added

## Creating the product-level context
Run the `ctx-product` skill with the hub and the repos open in one window. Name the code each fact is
about in backticks (event, endpoint, class, table and column); add `[anchor: <repo-name>:<path>]` only when
there is no name. Pages start as drafts; owners review them, set `status: stable` and add a `verified` entry.
