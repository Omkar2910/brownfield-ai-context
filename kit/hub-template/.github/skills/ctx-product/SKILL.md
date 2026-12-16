---
name: ctx-product
description: Create, refresh or update (after repos were added) the product-level context in this home repo or hub - system architecture, end-to-end flows across micro-frontends and services, glossary, platform rules (auth, errors, logging, micro-frontend loading) and cross-service decisions, every fact anchored into the repos with repo:path anchors. Use when asked for "product context", "/ctx-product update", "common context across services", "system architecture document", or after a repo joined the workspace.
---

# Product context

Goal: the knowledge no single repo owns, written once, reviewed by the tech leads, kept current by
checks against the cloned repos. Per-repo detail (its data, API, screens, security) stays in each
repo's `docs/context/` (made with `/ctx-deep` there); this hub links to it.

## Before you start
- `catalog.json` lists every repo with type, owner and calls/uses/loads; `node scripts/hub.mjs map`
  has generated `context/system-map.md`.
- The repos are cloned next to the hub (`node scripts/hub.mjs status`), and ideally all open in this
  window (`node scripts/hub.mjs workspace all`). Code you cannot see, you cannot check.

## Steps
1. **Agree the list with the user.** Pages: `context/architecture.md`, `context/glossary.md`,
   one `context/flows/<flow>.md` per important end-to-end flow (ask which flows matter: usually the
   3–6 things users do most or that break most), the existing `context/platform/*.md` (auth, errors and logging, runtime config, micro-frontends: replace
   each template with the real rules, or delete it and its "Where to look" line if it does not apply), and
   `context/decisions/` for product-wide decisions, and `context/data/across-services.md` when services
   share data (template `references/data-across-services.md`). Templates: `references/`.
   **Data first, if there is a database.** Run `node .ai-kit/context-tools.cjs schemas`: from the migrations
   (who changes) and the entities and SQL (who reads), it proposes, per schema, where its export and table
   pages belong. Owned by one repo: that repo (its `/ctx-deep data`). A migrations repo: that
   repo. Changed by several repos with no owner: once here, in `context/data/<schema>/`
   (`node .ai-kit/context-tools.cjs schema-import context/data/<schema>/schema.sql --out context/data/<schema>`).
   Show the proposal, ask the user to confirm or correct each owner, then `schemas --write` and set
   `"confirmed": true` in `catalog.json` for the ones they confirmed. Never copy a table page here that a
   repo owns.
2. **Flows are contracts between repos, not feature documentation.** A flow page holds the hand-offs: which
   repo calls which endpoint with which fields and gets which responses, which events go to whom with which
   fields, and the rules across the boundaries (publish after commit, idempotent consumers, what happens when
   one side fails, timeouts). About ten numbered steps plus "Across the boundaries"; the check warns over 60
   lines. Each step links to the area page of the repo that does it (`<repo>/docs/context/<area>.md`).
   What happens **inside** one repo (validation, the service's own steps, the screen's states) goes in that
   repo's area page instead: if it has none, write a short draft there (`/ctx-deep area <area>`
   template) for that repo's owner to review, and link it. Write flows only for the features stories touch
   first; more come as stories need them.
3. **Write one page at a time, architecture first.** For each fact, find it in a repo and name the code in
   backticks: the event (`OrderVoided`), the endpoint, the class (`InventoryClient.release`), the table and
   column (`orders.status`). Every service's check then warns when its change removes a name a product page
   relies on. Add `[anchor: <repo-name>:<path or glob>]` (the repo name exactly as in `catalog.json`) only
   for a fact with no name to point at. Use
   `graphify query/path --graph <repo>/graphify-out/graph.json` inside each repo to trace a flow, and
   match UI HTTP calls to service endpoints to confirm each hop. Field mappings come from the code
   (form controls, DTOs, entities, columns), never from memory.
4. **Same rules as repo pages:** frontmatter kept, `status: draft` until reviewed, the "why" only from
   evidence or the user, everything unproven under `## Unverified`, 60–250 lines a page, link to repo
   pages instead of copying them.
5. **Route every page.** A page nothing points to is never opened. For every page you wrote, add one line to
   "Where to look" in this repo's `AGENTS.md`, worded by the task that needs it, as the template shows: each
   flow by its feature and the repos in order ("- Export a report (reports-mfe → report-service):
   `context/flows/export-report.md`"), a new platform page by the words a story would use ("config properties,
   environment variables, feature flags"), each decision only through `context/decisions/`. Each flow step
   links the repo page that does that step (`<repo>/docs/context/<area>.md`). Then
   `node .ai-kit/context-tools.cjs routes --all` must list no page under "no route" and no flow step under
   "not written yet" (write those area pages with `/ctx-deep area <area>` in that repo, or remove the link).
6. **Check:** `node scripts/hub.mjs check` (every repo:path anchor resolves in the cloned repos, and every
   name the pages mention exists in some repo), then `node scripts/hub.mjs readiness`.
7. **Hand over the review:** each page's owner (the catalog owner of the repos it covers, or the tech
   lead) reviews it, then sets `status: stable` and adds a line under `verified:` (`- { by: "human:<name>", at: "<date>" }`). Changes reach the
   hub through pull requests reviewed by the tech leads.

## Diagrams (optional: `diagrams` in `.ai-kit/workflow.json`)
`none` (default): no diagrams. `key`: a system diagram (repos and what calls what) in `context/architecture.md` and one sequence diagram per flow page. `all`: also a diagram of which service owns which data in `context/data/across-services.md`. A person can also ask for one: "draw the sequence for <flow>".
- Write each diagram as a Mermaid block (```mermaid) inside the page it explains, never as an image: it is
  reviewed in the pull request like text, GitHub and most editors draw it, and an agent can read it.
- Use the real code names for boxes, participants and messages (`LoansApiResource`,
  `POST /loans/{id}/transactions`, `LoanRepaymentEvent`), so a reader can find each one and the check warns
  when a name disappears from the code.
- At most about 15 boxes or 12 messages per diagram; split a bigger one.
- A diagram is part of its page: same owner, same `status: draft` until reviewed. Agents open it only when
  "Where to look" in `AGENTS.md` sends them to that page; it is never loaded into every chat.

## Update after repos were added or removed (`/ctx-product update`)
1. Run `node scripts/hub.mjs map` (system map from `catalog.json`) and `node scripts/hub.mjs status`.
2. For each repo in the catalogue that no product page mentions yet: make sure its `catalog.json` entry
   has type, description, owner, areas and calls/uses/loads (read its config, HTTP clients and routes to
   fill them, then show the user). If the repo has no `AGENTS.md`, tell the user to run `/ctx-create`
   for it first: product pages link to repo pages, they do not replace them.
3. Change only the pages the new repo affects: the architecture page (where it sits, what it talks to),
   the flows it takes part in, glossary terms it introduces, platform rules it uses, the data it shares
   (`schemas` again). Name the repo's code in every new line, in backticks. Leave other pages alone. A new
   page gets its "Where to look" line (step 5 above); the new repo's own `AGENTS.md` gets the line
   "- Product-wide rules, flows across repos, other repos' contracts: `../<home>/AGENTS.md`".
4. For a removed repo: list every line that names it or anchors into it, and ask before deleting them.
5. Run `node scripts/hub.mjs check`. Changed pages go back to `status: draft` until their owner reviews.

## Keeping it current
- When a story changes a cross-repo flow, contract or platform rule, its pull request lists the hub page
  under "Context impact" (`ctx-story` step 7), and its Learn step offers the line to change; the change reaches
  the hub in a small pull request here.
- Each repo's own commit check and pull request check warn when the change removes a name a product page
  mentions (an event, a class, a column of shared data), or a file a product page anchors, and when a
  migration changes a schema `catalog.json` says another repo owns or several repos share.
- `node scripts/hub.mjs check` lists names no repo has any more, unresolved anchors, and lines whose anchored
  code changed since their page's review date. Run it before raising the pull requests of a cross-repo
  story, and fix or re-confirm those lines.

## Finish
End your reply with this block, filled in:
- **What changed:** each hub page created or edited, as a link, with its line count.
- **Checks:** `hub.mjs check` (names and anchors) and `hub.mjs readiness` (score and band).
- **Next:** who reviews each draft page, and the next page to write.
