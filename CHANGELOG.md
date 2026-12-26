# Changelog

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
