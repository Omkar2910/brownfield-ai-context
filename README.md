# ctx: a context kit for existing codebases

AI coding tools write good code. In a codebase that has been running for years they go wrong in the same ways: they do not see who else depends on a table or
an endpoint, they guess a rule that only people know, they trust a note that is no longer true, and they say "done" without proof.

This kit gives them, and the people who use them, four things:

| | What | Where it lives |
| --- | --- | --- |
| 1 | A **catalogue** of each application, made from its code: architecture picture, building blocks, endpoints, events, tables, settings | `docs/catalog/` in each repository |
| 2 | **Links between applications**: who calls what, who hears which event, who reads whose tables | One shared Git repository per product, filled by the pipelines |
| 3 | **Business rules** with their place in the code, who confirmed them, and the open questions. Rules only people know, each with an owner and a review date | `docs/catalog/rules.md` and `.ctx/facts/` in each repository |
| 4 | **Four commands**, three agents and three hooks that bring the right lines of 1 to 3 into the work, and check that it is finished | A plugin, or files in the repository |

It is plain files in Git and one small program without dependencies. No server, no account, no AI inside the scripts. It needs Git and Node 20 or newer, and works with
Claude Code and GitHub Copilot (command line and VS Code). Codex can use the files.

## The four commands

| Command | Use it to |
| --- | --- |
| `/ctx-work` | Do any piece of work: feature, bug, refactoring, small task, with or without a ticket |
| `/ctx-discover` | Set up a repository, refresh its catalogue, save a rule |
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
