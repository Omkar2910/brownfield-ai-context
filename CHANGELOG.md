# Changelog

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
