# <service-name> — agent context

<What this service does and who calls it, in one or two sentences. Main stack.>

Read this file first. Open the files under "Where to look" only when the task needs them.

## Commands
- Build and unit tests: `<command>` [anchor: <build file>]
- Run locally: `<command>`
- Integration tests / lint: `<command>`

## Rules that are not obvious from the code
- <Rule>. <Why, in a few words.> [anchor: <path>]
- <Platform rule that applies here, e.g. permissions always checked through X, never through Y.>
- <Files or folders never to edit by hand, e.g. generated clients.>
- <Error/response format every endpoint must use.> [anchor: <path>]

## Where to look
- Architecture, modules and request flow: docs/context/architecture.md
- Known traps (read before changing <risky area>): docs/context/known-traps.md
- Rules per layer: .github/instructions/ (loaded automatically for matching files)
- Code map (if built): query it before reading many files — graphify MCP tools (`query_graph`,
  `get_neighbors`, `shortest_path`) or `graphify query "<question>"`. Before changing shared code,
  run `graphify affected "<ClassName>"` to see what depends on it.
- Product-wide context (system map, platform rules, API contracts), if the product has a hub:
  ../product-context/ — open it in the same VS Code window for work that crosses repos.
- Services we call but do not own (one line each): calling <service>: read
  <context/external/<service>/README.md, in the home repo or docs/context/external/> first.
- Area pages for complex flows (added as stories need them): docs/context/<area>.md
- Current behaviour specs: openspec/specs/
- Past stories (openspec/changes/archive/, docs/stories/): history only; do not read unless asked.
- Story workflow: the ctx-dev agent ("start story <id>") runs it all, OpenSpec included; or /ctx-story-start → plan → build → /ctx-story-finish
- A bug: /ctx-story-start <id> or the ctx-dev agent (reproduce with a failing test, root cause, smallest fix, then /ctx-story-finish).
- Review before a pull request: /ctx-pr-review, in a fresh chat.

## Staying on track
- A request in the middle of a story that is not part of it (a bug found on the way, an unrelated change):
  say so, and ask whether to add it to the story's plan, park the story (note in its story pack where it
  stopped) and do it on its own branch (a bug as its own piece of work), or note it for later. One pull request, one
  piece of work.

## Definition of done for agent work
- `<test command>` passes; new behaviour has tests.
- If you changed a command, convention, trap or contract, update this file or docs/context/ in the same change.
