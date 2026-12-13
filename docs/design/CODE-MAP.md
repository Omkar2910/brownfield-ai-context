# The code map (kit 3.1)

The kit's context had two parts: what people write (AGENTS.md, rule files, pages) and what the agent finds by
searching. Our five-story test showed the gap: in story S5 only 3 of about 20 changed files had any page, so the
agent spent its tokens finding *where* things are. The code map closes that gap by **extracting** structure from
the code, never by asking an AI to describe it:

- every row is something the code literally shows, with file and line;
- it is rebuilt, never edited, so it cannot go stale (each lookup re-reads only the files that changed);
- nothing from it is loaded on every request: `pages-for` returns the rows for the files in hand;
- a call it cannot match is listed with the reason, never guessed.

Pages keep what the code cannot say: business rules (each naming every place it lives), traps, process tips and
the reasons behind odd code.

## What it extracts

| Part | From | Rows |
| --- | --- | --- |
| Symbols, any language | classes, functions, methods (patterns per language) | name, kind, line; the tests that import the file or are named after it |
| Endpoints | Spring MVC (`@RequestMapping`, `@GetMapping`…), JAX-RS (`@Path`, `@GET`…) | method, path (constants resolved), handler, permission (`@PreAuthorize`, `@Secured`, `@RolesAllowed`, or a permission call in the handler or its helpers), command builders, services called, repositories and entities one hop down, query parameters |
| Screens | Angular routes (`Routes`, `RouterModule.forRoot/forChild`, `provideRouter`, lazy `loadChildren`/`loadComponent`, wrapped route lists) | full route, component, template, resolvers, guards, injected services, the HTTP calls behind the component and its resolvers |
| Components and UI services | `@Component`, `@Injectable` | selector, template, services, HTTP calls per method (one hop inside the service) |
| Data | JPA `@Entity`, `@Table`, `@Column`, `@JoinColumn`, relations; Spring Data repositories | table, columns, repositories, endpoints that touch it, the table page that `schema-import` wrote |
| Calls | Angular `HttpClient`, Feign, `RestTemplate`, `WebClient` | method, path shape (`'/clients/' + id` → `/clients/{}`), base URL expression |
| Events | Kafka, RabbitMQ, JMS, SQS listeners and templates, Spring application events | topic, publish or listen, handler |
| Libraries | `pom.xml`, `build.gradle`, `package.json` | name and version |

Field-level mapping (form control → request JSON → DTO → column) is phase 2.

## How it is built

- `.ai-kit/code-map.cjs`: plain Node 18+, no dependencies, next to `context-tools.cjs`. It reads the code with
  patterns (comments and strings masked, braces matched), not a full parser. If accuracy on a codebase is not
  good enough, tree-sitter parsers are the fallback, as an optional add-on.
- **Adapters**: one extractor per framework, all writing the same shapes. Adding .NET, React or another
  framework is one function plus its join step; the core and the lookup stay the same.
- **Output** in `.ai-kit/map/`: `map.json` and `cache.json` (per-file facts, keyed by size and time) are not
  committed. `contract.json` is committed (see below). The folder writes its own `.gitignore`.
- **Fresh**: `pages-for` refreshes the map incrementally on each call (about 0.7 s on Fineract's 8,000 files
  when nothing changed, 8 s for the first build). The git hooks (`post-commit`, `post-merge`, branch switch)
  rebuild it in the background once it exists. A kit upgrade throws the cache away.

## How the kit uses it

- **`pages-for <file>`** is still the one lookup. For each file it returns the pages and lines about it and the
  map rows: the endpoints it defines with permission, services, entities and callers (in this repo and the other
  repos, with their screens); the endpoints a service implementation serves; an entity's table and table page;
  a component's routes and API calls, each linked to the handler in the API repo; tests. Pages that name those
  endpoints, tables, handlers or components in backticks are found too, not only pages that name the file. The
  MCP tool `context_for_files` returns the same.
- **`map`** builds it and prints a summary; `--links` lists ambiguous and unmatched calls; `--json` prints all.
- **`readiness`** reports coverage: how many files with endpoints, routed screens, entities or UI services a page
  names, and the least covered folders. A built map counts like a Graphify graph for code understanding.
- **`check`** (commit and pull request): when `contract.json` exists and the change touches code, it warns when
  the contract is out of date and when the change removes an endpoint another repo's calls use, or stops
  publishing a topic another repo listens to.
- **`status`** shows the map's counts and age.
- **`/ctx-create`** runs the map first and writes only knowledge; **`/ctx-deep`** refreshes it before an area page.

## Across repositories

Each repo maps itself and commits **`.ai-kit/map/contract.json`**: the endpoints it provides, the HTTP calls it
makes, the events it publishes and listens to, its tables and its libraries with versions. An API change then
shows in the pull request diff, and other repos read it without cloning the code.

Where other repos come from:
- **Product workspace:** the members in the home repo's `catalog.json`; rules under `"map": { "rules": [...] }`,
  and contracts of repos that are not cloned under `"map": { "contracts": [{ "name", "path" }] }`.
- **Separate clones:** `.ai-kit/map-links.json` in the repo: `{ "repos": [{ "name": "api", "path": "../api" }],
  "rules": [...] }`. A path can be a cloned repo or a copy of its `contract.json`.

A **rule** says how a call reaches another repo: `{ "from": "web-app", "base": "environment.apiUrl", "to":
"fineract", "strip": "/gateway", "prefix": "/v1" }` (every key optional). A call is tried with each rule, then as
written. Each link gets a status:

- **exact**: method and path match one endpoint as written;
- **prefix**: they match after a rule changed the path;
- **ambiguous**: several endpoints fit, or the call has a value where the endpoint has a fixed word (`/${type}/{id}/charges`); the candidates are listed;
- **unmatched**: no endpoint, or the URL is built at runtime, or it starts with a base URL no rule names. The reason is shown.

When many unmatched calls would match with one prefix, `map` prints the rule as a suggestion. It never applies it.

`map --workspace` joins every repo: calls to endpoints per pair of repos, topics with no publisher or no listener,
tables used by more than one repo, shared libraries at different versions. It writes `.ai-kit/map/workspace.json`
in the home repo.

What it does not do yet: GraphQL, gRPC and SOAP (each needs an adapter; until then their calls show as calls the
map does not understand), URLs read from per-environment configuration (unmatched, fixable with a rule), and
gateways that rewrite more than a prefix.

## Accuracy (checked 13 December 2026)

On Apache Fineract (`develop`, 8,086 files) and openMF web-app (`dev`, 2,512 files), shallow clones of that day.

| Check | Result |
| --- | --- |
| Fineract endpoints found | 978 (the code has 977 JAX-RS verb annotations outside tests, plus Spring mappings) |
| 30 endpoints, picked at random, checked against the code | 30 of 30 right: method, full path (class path + method path, constants resolved), handler |
| web-app screens | 688 routes through lazy modules; 975 components |
| 20 screens, picked at random, checked against the routing files | 20 of 20 right: full route, component and its file (one fixed during the check: a component imported under another name) |
| web-app HTTP calls | 985: 752 matched to a Fineract handler (76%), 16 ambiguous, 217 unmatched |
| Unmatched, explained | 73 URLs built at runtime or from a base no rule names; 144 call endpoints Apache Fineract does not have (the UI also targets a newer Mifos backend: `/v2/credit-applications`, `base-teller`, `anpa-writeoff`, `sinpe`; checked by name in the Fineract code) |
| Matched where Fineract has the endpoint | 752 of 841 (89%), bar 85% |
| 30 matched links, picked at random, checked | 30 of 30 point at the right handler |

One rule was needed: `{ "from": "web-app", "to": "fineract", "prefix": "/v1" }`. `map` suggested it on its own
(756 of 931 unmatched calls matched with `/v1`).

Not measured yet: whether the map plus a smaller written layer lowers tokens on the same five stories (the A/B/C
test). That run costs about 5M tokens and waits for a go-ahead.
