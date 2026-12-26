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
| API catalogue | `api.md`: Endpoints with input, output and access, Types, Specification files | Yes |
| Integration architecture | `product.md`: System overview. `application.md`: Systems outside | Yes |
| API dependencies | `product.md`: Calls between applications | Partly: no versions |
| Events and messaging | `events.md` with picture. `product.md`: Events between applications | Partly: no fields of the messages |
| External systems | `application.md`: Systems outside | Partly: found from libraries and addresses in settings, without their contracts |
| Database schema | `data.md`: Data model picture, Tables with keys | Partly: no stored procedures |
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
| K08 Task context | `/ctx-work`, `ctx start` | Rules, files, lines and other applications for one task | LlamaIndex and vector databases: need a service and an index to keep fresh. Plain text search is enough at this size. MCP: possible later as another way to reach the same files |

Later: K04 to K07 (rules, API, database lineage, impact across applications in depth), then K09 and K10 (validation and upkeep).
