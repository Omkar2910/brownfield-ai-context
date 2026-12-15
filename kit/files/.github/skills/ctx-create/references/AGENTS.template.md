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

## Where to look (open only when the task needs it)
- <Kind of task>: <file or folder to read first>
- Product-wide context, if the product has a home repo or hub: <path>
- Stories: `/ctx-story <id>`. Review a branch in a fresh chat: the `ctx-reviewer` agent.

## Definition of done for agent work
- `<test command>` passes; new behaviour has tests.
- If you changed a command, rule, trap or contract, update this file in the same change.
