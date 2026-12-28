# Changelog

## 5.0.0-beta.6

Wider: services of other teams, work over several days, safety.

- **`share`** writes a file for the teams that call an application, made from its code: endpoints, events, how to use it, what its errors mean, who to ask. **`external`** adds such a file, or an OpenAPI or RAML file, to the applications that call it. It says what changed since the last copy and which calls no longer fit. The lookup then answers with it.
- **`note` and `resume`:** what was agreed for a piece of work is kept on the computer, and a new chat goes on with it. In Claude Code the start hook reminds of it after the chat was shortened.
- **`feature "POST /orders"`** shows one feature from the endpoint to the tables: steps, rules, events, tests and callers.
- **Safety:** more forms of keys, passwords and hidden instructions are found, also in the pages people write and in files from other teams. A file from outside with one of them is refused.
- **`evaluate`** writes its result into the readiness page. **`evaluate --ask`**: the copy without the kit no longer shows traces of the kit.
- **Clearer answers:** `impact` on files without users still names the tables of the application that others read. `ctx-explain` looks for every cause, not only the first.

## 5.0.0-beta.5

See and measure.

- **`report`** also shows weak matches, missing applications, errors, how often the hooks ran, and, in Claude Code, which skills started and which pages were opened. `--days 7` for the last week.
- **`doctor --share`** writes a file with counts to send to the tech lead: no code, no requests, no names. **`doctor --join <folder>`** reads the files of a team as one page, with what stands out.
- **`evaluate`** looks up the last finished changes again and counts how often the files that were really changed are named. It lists pages that never gave a line, and changes that were not found.
- **Ten questions** with agreed answers in `.ctx/questions.md`. `evaluate --ask "<command of your AI tool>"` asks them with and without the kit, in copies where nobody can read the answers.
- **`ctx-readiness`** helps to write the ten questions, and to find out why an answer was wrong.
- **Corrected:** "can we drop this column?" is a question and starts `ctx-impact`. The installer no longer leaves empty folders of old commands.

## 5.0.0-beta.4

Daily work: thirteen commands in place of four, and each one suggests one next step.

- **`ctx-work` is now four:** `ctx-story`, `ctx-bug`, `ctx-refactor` and `ctx-screen`. They share the same seven steps. A bug is shown by a test or a number before it is repaired, and a bug that cannot be shown is not repaired on a guess. A refactoring keeps the recorded tests unchanged. A screen is matched with the components, colours, texts and fields that exist.
- **`ctx-discover` is now three:** `ctx-create`, `ctx-rules` and `ctx-readiness`. After the set-up it asks what is next: rules, a health check, another design, or nothing.
- **New:** `ctx-impact` (what would break), `ctx-health` (what to repair first, at most ten items), `ctx-design` (as it is, options, decision) and `ctx-review`.
- **A story with a screen and a service** has its own steps: one contract, service first, proof on both sides, two pull requests that name each other.
- **New agent `ctx-context`** to choose for set-up and rules. `ctx-analyst` and `ctx-reviewer` are no longer offered in the agent list of Copilot, because only skills start them.
- **Names of branches and pull requests** (`names`), and **where plans are kept** (`plans`), can be set. Set-up asks for both.
- **The lookup** names the newest migration, and with `--bug` the last changes of the likely files. `health` lists files that are large and change often.
- **Update:** run the installer again. The old commands are taken out where they were copied as files. In your own texts, replace `ctx-work` with `ctx-story` and `ctx-discover` with `ctx-create` or `ctx-rules`.

## 5.0.0-beta.3

The missing context: architecture, tables, components, styling, patterns and the words of the business.

- **`architecture.md`** has a page of its own, on the first three C4 levels: what is around the application, the parts that run, the blocks inside. It also shows how a request runs from the endpoint to the tables, and which blocks need each other, with the places that are cheapest to cut. The pictures and building blocks moved there from `application.md`.
- **A page for each table** in `data/<table>.md`: columns, the methods that change it with the columns they fill and leave out, tables that point to it, later migrations, and the business rules about it. `impact <table>` prints this and adds who else reads the table.
- **More tables are found:** Hibernate mappings and Apache OFBiz entities in XML, queries of MyBatis, and an export of the database named in `catalog.schema`. SQL files in folders for samples, backups and old versions no longer change the tables.
- **`components.md`**: each shared part of the screens with what it takes and tells, where it is used, and good screens to copy. **`styling.md`**: names for colours, sizes and fonts, and fixed values that already have a name.
- **`patterns.md`**: which library or way to use for a purpose, one list for the product. `ctx patterns` prints a draft from the code of all open repositories. A request sees the rows that fit it. A change that adds a second library for the same purpose has to be explained or agreed before it is finished.
- **The glossary leads somewhere:** other words for a term, what it is not the same as, its owner and its rules. A request that uses any of the words sees the meaning, the text of the rules and the names in the code. `save` reports numbers of rules that do not exist, rules that speak about something else, and one word with two meanings.
- **Better likely files:** the licence text at the top of files no longer counts, old migrations no longer fill the list, and classes named exactly like the thing in the request come first.
- **Corrected:** rows with empty cells written as `| |` were read with their columns shifted.
- **Update:** run the installer again, then `catalog`. The pages of tables get new file names. What people wrote stays. A glossary with the old columns still works.

## 5.0.0-beta.2

A safe start for a team: the kit says what it does not know.

- **What was not read** is named by kind of file and folder, for example tables and services declared in XML, templates, scripts, and files that are too large. Before, only a few kinds were counted.
- **Long pages** are saved in parts of at most 20 KB. The page says which part holds what. Long lists of rows that migrations insert are shortened to examples and a number.
- **`start` says how sure it is.** It names the words that are not in the code, and says `WEAK MATCH` when nothing points at a place. A word in `glossary.md` now leads to the names it has in the code.
- **Faster lookups:** the words of each file are kept between calls. In a very large repository the last pages are used, and the answer names the files that changed since.
- **`connections.md`** takes the place of the full copies in the product context: what an application offers, uses and owns.
- **Which applications were looked at** is part of every answer. Nobody reads "no user found" any more when the other applications were not there. Name the applications of the product in `product.applications`.
- **`ctx workspace`** writes `AGENTS.md` in the folder above several repositories. The commands also work from that folder: `node <repository>/.ctx/ctx.mjs ...`.
- **The finish reminder** stays silent when nothing was changed since the lookup, also when the branch has earlier commits.
- **`ctx doctor`** checks the set-up and says how to repair it.
- **Update:** run the installer again, then `catalog`, and `refresh` where there is a product context. What people wrote stays.

## 5.0.0-beta.1

The set of context files is complete with this version. Later versions add to it or update it in place.

- **New pages made from the code:** `screens.md` (address, title, access, calls, fields), `security.md`, `operations.md`, `testing.md` and `health.md` (problems in the existing code: versions without support, copied code, two ways for the same thing, blocks that use each other both ways, large files, dropped errors).
- **New pages written with people:** `traps.md` (known traps, and what is to be repaired), `glossary.md` (its meanings and data classes appear in `data.md`), `decisions.md`, `flows.md`. `start` and `impact` show the rows that fit, and a row is flagged when its code changes. `ctx save` checks all of them.
- **Inventory** with application ID, technology and users. Building blocks say what they are for. Boundaries show the places that skip a layer.
- **Readiness:** `ctx readiness` writes a page with the stamp VERIFIED or NOT VERIFIED, twelve topics with their evidence, and what is missing. `ctx review` records who checked a page. The page then says what is different since then.
- **No pipeline needed:** `ctx refresh` updates all open repositories and the product context. `--new <folder>` creates one. Copies carry their commit and date. Repositories that lie next to each other read each other directly. `start` reads the code as it is now and says when pages are behind.
- **The installer** adds a pipeline file only with `--ci`. It names the files of version 4 and takes them out with `--replace-old`. It does not write a folder of your computer into shared settings. A `.gitattributes` file without a last line break keeps its last line.
- **The hooks** find the repository from the changed file and always end without an error.
- **Update:** run the installer again, then `catalog`. Pages, rules and settings stay. "Known debt" moved from `application.md` to `health.md`.

## 5.0.0-alpha.8

- **Likely files learn from earlier work.** `start` compares the request with earlier commit messages and moves the files of similar changes up. A screen's code, template and style are one line.
- **Questions are asked with choices.** The skills name the question tool of Claude Code and of Copilot in VS Code. Without such a tool the person gets a numbered list. That includes the yes to a plan. An answer to a rule question is saved without asking again.
- **Rules page:** ranges of lines follow the code, a wish is written as "Wanted:" behind what the code does today, and a question that belongs to no rule is reported.
- **After the update**, a rules page with line ranges needs one `rules --save <ids>`: `verify` names the rules. From then on ranges are watched as a whole.
- .NET: route groups (`MapGroup`) and controllers without a route are read with their full path.
- "Review this" starts the reviewer. `done` says `NOT TESTED` in its first line when no test ran, also where no check can run at all (`LEFT check:none - <reason>`). The finish reminder ignores the files of the kit itself.
- **A picture of the API** in `api.md`: what callers ask for, the class that answers, what it uses, and other applications. All pictures share one colour for each kind of box, the overview of all applications has fewer lines, and Azure DevOps wikis can draw them (they do not know `flowchart`).
- **More is read:** Cassandra and MongoDB tables, Entity Framework tables, the events of .NET message libraries, and endpoints from RAML and OpenAPI contracts. An endpoint that is only in the contract is listed as such.
- API paths built from constants, several paths or methods in one annotation, and wildcard imports are read correctly. Large repositories are read much faster.

## 5.0.0-alpha.4
- Business rules: `docs/catalog/rules.md` holds what the code decides, with file and line, test, and who confirmed it. The AI tool writes it, `ctx rules` finds the places and checks them.
- Questions to people come with options and a suggestion. An open question stays in the page and shows up in `start` when the work touches it.
- A one-page plan before risky work. Where a repository uses OpenSpec, in its format.
- When the code behind a rule changes, `impact`, `done` and `verify` say so. Line numbers follow the code by themselves. A confirmed rule needs a person's yes to change.
- `impact` says what to retest in other applications. `impact <table.column>` shows where a column ends up.
- `data.md`: procedures, functions, triggers and views with the tables they read and write. `events.md`: what a message carries. `product.md`: versions of our own libraries that differ.
- Two more agents: `ctx-dev` for a person to choose, `ctx-analyst` to read a large application. Both follow the skills.

## 5.0.0-alpha.3
- The skills start by themselves on short, vague requests: new descriptions, in the words people use.
- "Set this up" works in a repository without the kit: `ctx-discover` runs the installer, which is part of the plugin now.
- The installer finds out the kit address, the pipeline and the product context, takes several repositories, and builds the catalogue. New default: people install the plugin. `--files` copies the commands into the repository as before.
- Third hook: in a folder above several repositories, it tells the AI which skill fits, because no `AGENTS.md` is loaded there.
- In a repository without the kit, the skills work without it and say so once.

## 5.0.0-alpha.2
- Catalogue of each application in `docs/catalog`, made from the code, with Mermaid pictures: architecture, data model, events.
- Product context: one Git repository with the links between applications. Pipelines fill it, the kit fetches it.
- Four skills replace the earlier three: `ctx-work`, `ctx-discover`, `ctx-explain`, `ctx-architecture`.
- Plugin for Claude Code and GitHub Copilot, or files in the repository as before. A second hook reminds before the first change.
- `done` refuses when an endpoint, field, event or column is gone that another application uses, and wants a failing test on the old code for a bug.
- `install.mjs --remove`.
- Gone: `map`, `join`, `who-uses`, `components`, `adopt`, the word list (words are part of a rule now) and `CLAUDE.md` (Claude Code reads `AGENTS.md`).

## 5.0.0-alpha.1
A new design, separate from the 3.x and 4.0 lines.
- Three skills and one reviewer in place of the earlier set of agents and page types.
- Rules are facts with an owner, a review date and optional proof, and `verify` tests them.
- `start`, `impact`, `who-uses`: likely files, missed files and callers from code links, Git history and maps of other repos.
- `check` and `done`: a result counts only for the exact files it ran on. Failures that were there before are shown apart.
- `modernize`: behaviour is locked with tests before code changes.

Alpha means: try it with one or two teams. The optional finish hook has not been confirmed in every AI tool.
