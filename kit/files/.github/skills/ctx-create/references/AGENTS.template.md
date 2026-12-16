# <repo-name>: agent context

<What this repo does and who uses or calls it, in one or two sentences. Main stack.>

## Commands
- Build and unit tests: `<command>`
- One test: `<command for one test class or file>`
- Run locally: `<command>`
- Lint / integration tests: `<command>`

## Layout
- `<module or folder>`: <what it holds, one line>
- `<module or folder>`: <what it holds, one line>

## Rules that are not obvious from the code
- <Rule>. <Why, in a few words.> (names the code: `<ClassName.method>`, `<table.column>`)
- <Platform rule that applies here, e.g. permissions are always checked through `<X>`, never through `<Y>`.>
- <Error/response format every endpoint must use.>
- <Files or folders never to edit by hand, e.g. generated clients, released migrations.>

## Traps
1. <Trap>. <Why it bites.> (`<code it is about>`)

## Sensitive areas (a change here waits for a person's yes before code)
- <area>: `<glob>`. <why>

## Where to look (open a file only when the task matches its line)
<!-- One line per context page or folder, worded by the TASK that needs it, so the agent can match a story to a
line. Every page in docs/context/ needs a line here or a link from a page listed here: `context-tools check`
warns about a page nothing points to, and `context-tools routes` lists every page with what sends the agent to it. -->
- Story or bug in business words (not code names): `docs/context/glossary.md` (term map), then `node .ai-kit/context-tools.cjs find <words>`
- Changing tables, queries or migrations: `docs/context/data.md`, then the one table page it links
- Adding or changing an endpoint, or a call to another service: `docs/context/api.md`
- <Kind of task, in the words a story would use>: `<docs/context/page.md>`
- Product-wide rules, flows across repos, other repos' contracts (product workspace): `<../home-repo>/AGENTS.md`
- Before editing a file: `node .ai-kit/context-tools.cjs pages-for <file>` lists every context line about it.

## Definition of done for agent work
- `<test command>` passes; new behaviour has tests.
- If you changed a command, rule, trap or contract, update this file in the same change.
