# Changelog

## 5.0.0-beta.10

The kit as it stands for a first team. Beta means: try it with one or two teams, and look at what it writes.

- **Pages made from the code** in `docs/catalog/`: application, architecture, endpoints, events, data with one page per table, screens, components, styling, settings, security, operations, tests, and problems in the existing code. Each says what the program could not read.
- **Pages that people and the AI tool write together:** business rules, known traps, patterns, glossary, decisions, flows. Each row has its place in the code and who confirmed it, and is flagged when that code changes.
- **A reference page for each context page** in `.ctx/pages/`: its parts, who fills them, and an example. The program fills the lists. The AI tool writes the explanations from the code, with file and line, and they stay when the lists are made new. A team can change a reference page.
- **Pages about one feature** that is hard to understand, in `docs/catalog/features/`.
- **Several applications:** repositories next to each other read each other directly. A product context folder holds the overview, and a service of another team has one file that both sides can use.
- **Set-up in clear steps:** `ctx-setup` installs or updates the kit, also from an unpacked zip. `ctx-create-context` writes the first pages and `AGENTS.md`, and asks three questions. `ctx-detail-pages` shows what is missing and writes it.
- **Fifteen skills, four agents, three hooks** for Claude Code and GitHub Copilot, as a plugin or as files (as files fourteen, `ctx-setup` stays in the kit's folder). Every skill ends with one suggested next step.
- **Finished means proven:** `check` and `done` ask for a test for each point, and name callers in other applications that a change would break.
- **Says what it could not read:** files that look like endpoints, tables, screens or calls and gave no row are named on the page and in every answer, so that a missing row is not read as "there is none".
- **Is it working?** `doctor` for the set-up, `readiness` for the state of the application, `report` for the use, `evaluate` for the lookup and for ten questions of the team.

Not tried yet in every AI tool: the finish hook, and the skills in the chat of VS Code on Windows.
