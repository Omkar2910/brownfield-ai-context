# What is covered

Every page is made from code and settings. "Partly" says what is still missing.

## Knowledge elements

"Code" fills a field by itself. "Person" means that the kit asks, and keeps the answer.

| Element | Field and where it is | From | Still missing |
| --- | --- | --- | --- |
| Application inventory | `application.md`, Inventory: application ID, purpose, criticality, owner, lifecycle, technology, used by | Technology: code. Owner: `CODEOWNERS` or `catalog-info.yaml`, else person. The rest: person | |
| Application architecture | `architecture.md`: three pictures (what is around it, parts that run, blocks inside), what each block is for, one request step by step, where new code goes, patterns found, boundaries, places that skip a layer, blocks that need each other, what stands out. Reasons: `decisions.md` | Lists and pictures: code. Explanations: AI tool, with file and line. Reasons: person | |
| Source code | `application.md`: modules, packages, main classes. Every class and its links are looked up live by `start`, `find` and `impact` | Code | A list of all functions: the code itself is the better source |
| Services and components | `architecture.md`: Building blocks. `application.md`: Uses from our other repositories. `screens.md`: screens with title, access, calls and fields. `components.md`: parts with what they take and tell, screens to copy. `styling.md`: names for colours and sizes, fixed values | Code | Screens put together while the program runs |
| Technology stack | `application.md`: Technology, Libraries. `health.md`: versions without free support | Code | Support dates only for the most used platforms |
| Application dependency map | `product.md`: System overview, Links, Around each application | Code of all repositories | |
| Technical debt | `health.md`: old versions, blocks that use each other both ways, large files, copied code, two ways for the same thing, errors that are dropped, notes in the code. Backlog: `traps.md`, "To be repaired" | Code. Order and plan: person | |
| API catalogue | `api.md`: picture, endpoints and GraphQL fields with input, output and access, types, specification files, how the API behaves and what is odd | Code, RAML, OpenAPI, GraphQL schema. Behaviour: AI tool | |
| Integration architecture | `product.md`: System overview. `application.md`: Systems outside. `flows.md`: what happens over several applications | Code, flows: AI tool and person | |
| API dependencies | `product.md`: calls between applications with the screens or endpoints that use them | Code | How often a call is made needs traffic data |
| Events and messaging | `events.md` with picture. `product.md`: events between applications | Code | |
| External systems | `application.md`: Systems outside. `external/<service>.md`: how to use it, what its errors mean, endpoints, contact | Code, settings. The file: the team that owns the service, or an OpenAPI file | Changes of a service nobody tells you about |
| Database schema | `data.md`: picture, what the data is about, links that the schema does not show, procedures, functions, triggers, views. `data/<table>.md`: columns, keys, the methods that change it and what they leave out, its rules | SQL, Liquibase, JPA, Hibernate and OFBiz XML, Entity Framework, Cassandra, MongoDB, or an export of the database | SQL that is put together in code |
| Data dictionary | `data/<table>.md`: type, field in code, meaning, personal data or class. Meanings are kept in `glossary.md` | Type: code. Meaning and class: person, the AI tool suggests | |
| Master and reference data | `data.md`: Reference values. Which application is the master: `decisions.md` | Code, person | |
| Analytics and reporting | `data.md`: reports with fields and tables | Code | Formulas of measures |
| Configuration | `config.md`: feature flags, values per file, settings the code reads. Secrets hidden | Code | |

Also there, because work on an old application needs it:

| Page | Holds |
| --- | --- |
| `rules.md` | Business rules with place, test, who confirmed them, and open questions |
| `traps.md` | What looks right but is wrong |
| `features/<name>.md` | One feature that is hard to understand, from the screen to the table |
| `security.md` | Who may do what, sign-in, columns that look like personal data, weak places, possible secrets |
| `operations.md` | Start, build, containers, deployment files, pipelines, jobs by time, logs, settings per environment, what happens when something it needs is down |
| `testing.md` | Tests by kind, which test to copy, what is not covered, commands, classes without a test, tests that are switched off |
| `readiness.md` | On request: how ready the application is for AI, topic by topic, with the stamp VERIFIED or NOT VERIFIED |

Not collected: customer journeys, engineering standards, data lineage outside the code, and infrastructure that is not in the repository.

## Which ways of writing code are read

The program knows the usual ways, not all of them. For the rest it looks for signs, such as a class called controller or an entity, and compares them with what it could list. When files have signs and gave no row, they are named: in the section "Not complete" of the page, in `doctor`, and with every answer of `start`, `find`, `impact` and `feature`. An answer about another application says so too when the calls of that application could not be read.

| What | Read | Only named, with the files |
| --- | --- | --- |
| Endpoints | Spring MVC, JAX-RS, ASP.NET controllers, `MapGet("/address", ...)`, Express, Flask and FastAPI, OpenAPI and RAML, GraphQL schemas | NestJS, Fastify and other Node frameworks, servlets, Struts, Micronaut, Ktor, WebFlux routes, `MapGet(Method)` and FastEndpoints, Django |
| Start of an address | On the class, on a group or router in the same file | Given by another file: `MapGroup`, `app.use("/shop", ...)`, `include_router(prefix=...)`. The page then shows the last part only |
| Tables | SQL, Liquibase, JPA, XML of Hibernate and OFBiz, Entity Framework snapshots, Cassandra | TypeORM, Prisma, Sequelize, Mongoose, Drizzle, Django and SQLAlchemy models, a `DbSet` without a snapshot, JPA mappings in XML, scripts made from templates |
| Screens | Angular, AngularJS, React Router, Next.js, Razor pages | JSP, JSF, Thymeleaf, Blazor, TanStack Router, templates of other languages, desktop and mobile screens |
| Calls to others | Feign, RestTemplate, WebClient, HttpClient in .NET and Angular, axios, fetch, requests | Generated clients, wrappers that put the address together, Blazor pages |
| Access rules | Annotations and attributes at the method, the class or the class above it, `Require...` at one address | Rules in a security configuration, a filter, a guard for all, or for a group of addresses |
| Languages | Java, Kotlin, Scala, C#, TypeScript, JavaScript, Python, SQL | Go, PHP, Ruby, COBOL, Visual Basic, Groovy, C and C++, Rust, Swift, Dart |

This is a search for signs, so it can miss a framework that looks like none of these. When a page is empty and you know better, tell the AI tool to search the code.

## Skills

| Skill | Command | Result | Tools looked at |
| --- | --- | --- | --- |
| K01 Application discovery | `/ctx-create-context` | Inventory, component picture | Tree-sitter, SCIP: more exact for one language, but need a parser or a working build per language. Serena: a live server per developer. Not used. A team can put one of them in place of the reader without changing the pages |
| K02 Codebase understanding | `/ctx-explain` | Explanation with file and line, sequence picture | Superpowers and Awesome Copilot: ideas for short skills with fixed steps. Serena can be added by a team, the skill does not depend on it |
| K03 Architecture reconstruction | `/ctx-architecture` | Pictures and dependency model as built | jQAssistant: Java only and needs a graph database. Structurizr: models are drawn by people. Mermaid is used, because GitHub, Azure DevOps wikis and VS Code show it. ArchUnit: proposed by the skill to keep a rule from being broken |
| K04 Business rules | `/ctx-rules` | `rules.md`: rules with place, test and status, open questions with options | Graphify and other code graphs: fast, but they show structure, not decisions. OpenSpec: good form for a plan, used where a repository already has it |
| K05 APIs and integrations | `ctx catalog`, `/ctx-detail-pages` | `api.md`, `events.md`, `screens.md`, links in `product.md` | springdoc and AsyncAPI files are listed when a repository has them. OpenTelemetry: needs a running system, would add real traffic |
| K06 Database and lineage | `ctx catalog`, `/ctx-detail-pages`, `ctx impact <table.column>` | Tables, database logic, where a column ends up | SchemaCrawler: needs a database connection. OpenMetadata, OpenLineage: a server, useful when the organisation runs one |
| K07 Impact across applications | `/ctx-impact` | Affected applications, and what to retest there | SCIP, Zoekt: need an index server. The product context answers the same question for known links |
| K08 Task context | `/ctx-story`, `/ctx-bug`, `ctx start` | Rules, files, lines and other applications for one task | LlamaIndex and vector databases: need a service and an index to keep fresh. Plain text search is enough at this size. MCP: possible later as another way to reach the same files |
| K09 Validation | `/ctx-readiness`, `ctx verify`, `ctx rules` | Each row is confirmed by a name and date, an open question, or marked as not confirmed. `ctx review` records who checked a page. `ctx readiness` shows all of it | Approval in a separate tool is not needed: the pull request is the approval |
| K10 Upkeep | `ctx check`, `ctx refresh`, or a pipeline | Pages follow the code with each change. A rule is flagged when its code changes | Azure DevOps webhooks, Temporal: not needed for this. Links to work items would need them |
