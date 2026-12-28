# ctx: a context kit for existing codebases

AI coding tools write good code. In a codebase that has been running for years they go wrong in the same ways: they do not see who else depends on a table or
an endpoint, they guess a rule that only people know, they trust a note that is no longer true, and they say "done" without proof.

It needs no pipeline and no server: a team can use it with only its own repositories open. It gives the AI tool, and the people, four things:

| | What | Where it lives |
| --- | --- | --- |
| 1 | A **catalogue** of each application, made from its code: architecture on three levels, screens with their components and styling, endpoints, events, a page for each table, settings, security, operations, tests, and problems in the existing code | `docs/catalog/` in each repository |
| 2 | **Links between applications**: who calls what, who hears which event, who reads whose tables | Read directly from the repositories that lie next to each other. For the overview: one shared folder or Git repository per product |
| 3 | **What only people know**, written with the AI tool: business rules, known traps, patterns (which library or way to use), glossary, decisions, flows. Each row has its place in the code and who confirmed it, and is flagged when that code changes | `rules.md`, `traps.md`, `patterns.md`, `glossary.md`, `decisions.md`, `flows.md` in `docs/catalog/` |
| 4 | **Four commands**, three agents and three hooks that bring the right lines of 1 to 3 into the work, and check that it is finished | A plugin, or files in the repository |

It is plain files in Git and one small program without dependencies. No server, no account, no AI inside the scripts. It needs Git and Node 20 or newer, and works with
Claude Code and GitHub Copilot (command line and VS Code). Codex can use the files.

## The four commands

| Command | Use it to |
| --- | --- |
| `/ctx-work` | Do any piece of work: feature, bug, refactoring, small task, with or without a ticket |
| `/ctx-discover` | Set up a repository, refresh its catalogue, write down rules, traps and flows, see how ready the application is for AI |
| `/ctx-explain` | Understand how something works, with file and line for every statement |
| `/ctx-architecture` | See and judge the architecture as it is built today |

As a plugin in Claude Code they are listed as `/ctx:ctx-work` and so on. Typing `/ctx-work` finds them.

## Start

- **You join a team that uses the kit:** [First day](docs/FIRST-DAY.md). Ten minutes.
- **You set it up for a product:** [Set up a product](docs/SET-UP.md).

Install the plugin once per person, for example in Claude Code:

```
claude plugin install ctx --marketplace <address of this repository>
```

Then say what you want in your own words, such as "the order page is slow, fix it". In a repository without the kit, say "set this up".

## Read next

- [How it works](docs/HOW-IT-WORKS.md): the parts, the path of a change, what loads when, limits
- [What is covered](docs/COVERAGE.md): each knowledge element and skill, the file it ends up in, and which outside tools were considered
- [Security](docs/SECURITY.md)
- [Sources](docs/SOURCES.md)
