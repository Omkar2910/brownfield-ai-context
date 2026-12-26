# What is covered

Every page is made from code and settings. "Partly" says what is still missing.

## Knowledge elements

| Element | Where | Status |
| --- | --- | --- |
| Application inventory | `application.md`: Inventory | Yes. Owner, criticality and lifecycle come from people, `CODEOWNERS` or `catalog-info.yaml` |
| Application architecture | `application.md`: Architecture picture, Patterns found, Blocks that use each other in both directions | Yes |
| Source code | `application.md`: Building blocks, Modules. Classes and their links are looked up live by `start` and `impact` | Partly: single functions are not listed, because the code itself is the better source |
| Services and components | `application.md`: Building blocks, Uses from our other repositories | Yes |
| Technology stack | `application.md`: Technology, Libraries with versions | Yes |
| Application dependency map | `product.md`: System overview, Links, Around each application | Yes |
| Technical debt | `application.md`: Known debt (TODO, FIXME, deprecated) | Partly: end of support dates and a planned backlog are missing |
| API catalogue | `api.md`: Overview picture, Endpoints with input, output and access, Types, Specification files. RAML and OpenAPI contracts are read | Yes |
| Integration architecture | `product.md`: System overview. `application.md`: Systems outside | Yes |
| API dependencies | `product.md`: Calls between applications | Yes, with the screens or endpoints that use each call. Versions of our own libraries that differ. How often a call is made needs traffic data |
| Events and messaging | `events.md` with picture. `product.md`: Events between applications | Yes, with the type of a message and its fields where the code names the class |
| External systems | `application.md`: Systems outside | Partly: found from libraries and addresses in settings, without their contracts |
| Database schema | `data.md`: Data model picture, Tables with keys, Logic in the database (procedures, functions, triggers, views) | Yes, for SQL, Liquibase, JPA, Entity Framework, Cassandra and MongoDB. SQL that is put together in code is not read |
| Data dictionary | `data.md`: Type, field in code, note from the database, guess for personal data | Partly: business meaning only where the database has notes or a rule says it |
| Master and reference data | `data.md`: Reference values | Partly: which application is the master is a rule for people to confirm |
| Analytics and reporting | `data.md`: Reports with fields and tables | Partly: formulas of measures are not read |
| Configuration | `config.md`: Feature flags, values per file, settings the code reads. Passwords hidden | Yes |

## Skills

| Skill | Command | Result | Tools looked at |
| --- | --- | --- | --- |
| K01 Application discovery | `/ctx-discover` | Inventory, component picture | Tree-sitter, SCIP: more exact for one language, but need a parser or a working build per language. Serena: a live server per developer. Not used in version 1. The reader can be replaced by them later without changing the pages |
| K02 Codebase understanding | `/ctx-explain` | Explanation with file and line, sequence picture | Superpowers and Awesome Copilot: ideas for short skills with fixed steps. Serena can be added by a team, the skill does not depend on it |
| K03 Architecture reconstruction | `/ctx-architecture` | Pictures and dependency model as built | jQAssistant: Java only and needs a graph database. Structurizr: models are drawn by people. Mermaid is used, because GitHub, Azure DevOps wikis and VS Code show it. ArchUnit: proposed by the skill to keep a rule from being broken |
| K04 Business rules | `/ctx-discover`, "extract the business rules" | `rules.md`: rules with place, test and status, open questions with options | Graphify and other code graphs: fast, but they show structure, not decisions. OpenSpec: good form for a plan, used where a repository already has it |
| K05 APIs and integrations | `ctx catalog` | `api.md`, `events.md`, links in `product.md` | springdoc and AsyncAPI files are listed when a repository has them. OpenTelemetry: needs a running system, would add real traffic |
| K06 Database and lineage | `ctx catalog`, `ctx impact <table.column>` | Tables, database logic, where a column ends up | SchemaCrawler: needs a database connection. OpenMetadata, OpenLineage: a server, useful when the organisation runs one |
| K07 Impact across applications | `ctx impact` | Affected applications, and what to retest there | SCIP, Zoekt: need an index server. The product context answers the same question for known links |
| K08 Task context | `/ctx-work`, `ctx start` | Rules, files, lines and other applications for one task | LlamaIndex and vector databases: need a service and an index to keep fresh. Plain text search is enough at this size. MCP: possible later as another way to reach the same files |
| K09 Validation | `ctx verify`, `ctx rules` | Each rule is confirmed by a name and date, an open question, or marked as not confirmed | Approval in a separate tool is not needed: the pull request is the approval |
| K10 Upkeep | The pipeline | Pages follow the code after each merge. A rule is flagged when its code changes | Azure DevOps webhooks, Temporal: not needed for this. Links to work items would need them |
