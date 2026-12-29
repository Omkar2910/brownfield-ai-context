# ctx: a context kit for existing codebases

AI coding tools write good code. In a codebase that has been running for years they go wrong in the same ways: they do not see who else depends on a table or
an endpoint, they guess a rule that only people know, they trust a note that is no longer true, and they say "done" without proof.

It needs no pipeline and no server: a team can use it with only its own repositories open. It gives the AI tool, and the people, five things:

| | What | Where it lives |
| --- | --- | --- |
| 1 | A **catalogue** of each application, made from its code. A program fills the lists, the AI tool writes the explanations with file and line: architecture with pictures and explanations, screens with their components and styling, endpoints, events, a page for each table, settings, security, operations, tests, and problems in the existing code | `docs/catalog/` in each repository |
| 2 | **Links between applications**: who calls what, who hears which event, who reads whose tables | Read directly from the repositories that lie next to each other. For the overview: one shared folder or Git repository per product. A service whose code you do not have: one file that its team can send you |
| 3 | **What only people know**, written with the AI tool: business rules, known traps, patterns (which library or way to use), glossary, decisions, flows. Each row has its place in the code and who confirmed it, and is flagged when that code changes | `rules.md`, `traps.md`, `patterns.md`, `glossary.md`, `decisions.md`, `flows.md` in `docs/catalog/` |
| 4 | **Reference pages**: one for each context page, with its parts, who fills them, and an example. A team can change them | `.ctx/pages/` in each repository |
| 5 | **Fifteen commands**, four agents and three hooks that bring the right lines of 1 to 3 into the work, and check that it is finished | A plugin, or files in the repository |

It is plain files in Git and one small program without dependencies. No server, no account, no AI inside the scripts. It needs Git and Node 20 or newer, and works with
Claude Code and GitHub Copilot (command line and VS Code). Codex can use the files.

## The fifteen commands

You do not have to know them. Say what you want, and the right one starts. Each one works alone, and suggests one next step at its end. When the commands are copied into a repository as files, there are fourteen: `/ctx-setup` stays in the kit's folder, because it installs from there.

| | Command | You say, for example |
| --- | --- | --- |
| Daily work | `/ctx-story` | "Add a preferred language to the customer", a ticket number |
| | `/ctx-bug` | "This total is wrong", "the page is slow" |
| | `/ctx-screen` | "Build this screen", with a design link or a picture |
| | `/ctx-review` | "Review this" |
| Understand | `/ctx-explain` | "How does locking work?" |
| | `/ctx-impact` | "What breaks if I change this table?" |
| | `/ctx-architecture` | "Show me the big picture" |
| Improve | `/ctx-health` | "What should we repair first?" |
| | `/ctx-design` | "We want to split this service" |
| | `/ctx-refactor` | "Repair item R-2", "upgrade Spring Boot" |
| Kit and context | `/ctx-setup` | "Set up the kit from this folder", "update the kit" |
| | `/ctx-create-context` | "Create the context", "refresh the context" |
| | `/ctx-detail-pages` | "Write the detailed pages", "write a page about cancelling an order" |
| | `/ctx-rules` | "Write down the business rules", "remember that we never delete orders" |
| | `/ctx-readiness` | "How ready are we for AI?" |

As a plugin in Claude Code they are listed as `/ctx:ctx-story` and so on. Typing `/ctx-story` finds them.

## Start

- **You join a team that uses the kit:** [First day](docs/FIRST-DAY.md). Ten minutes.
- **You set it up for a product:** [Set up a product](docs/SET-UP.md).

**From a zip file.** Unpack it next to your repositories, not inside one. Open the folder that holds them all in your AI tool, and say:

> Set up the kit from the folder context-kit

It shows what it would add, asks which repositories, and installs. The same sentence with a newer folder updates it. Without an AI tool: `node context-kit/kit/install.mjs orders shop-web --files`.

**As a plugin.** Once per person, for example in Claude Code:

```
claude plugin install ctx --marketplace <address of this repository>
```

Then say "set this up" in a repository, and "create the context" after it. From then on say what you want in your own words, such as "the order page is slow, fix it".

## Read next

- [How a context page is built](kit/.ctx/pages/README.md), with a reference page for each
- [How it works](docs/HOW-IT-WORKS.md): the parts, the path of a change, what loads when, limits
- [What is covered](docs/COVERAGE.md): each knowledge element and skill, the file it ends up in, and which outside tools were considered
- [Security](docs/SECURITY.md)
- [Sources](docs/SOURCES.md)
