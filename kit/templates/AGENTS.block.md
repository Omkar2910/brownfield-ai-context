<!-- ctx:start -->
## Context kit
- For any change, follow the skill that fits: `ctx-story`, `ctx-bug`, `ctx-refactor` or `ctx-screen`. Their first step is `node .ctx/ctx.mjs start -` with the request on standard input.
- How the application is built, what each block is for and where new code goes: `docs/catalog/architecture.md`. Read it before a change that touches more than one block.
- `docs/catalog/` has the details: data, endpoints, screens, security, operations, tests. Look things up with `node .ctx/ctx.mjs find <words>` and `impact <files>` instead of reading whole pages. `NOT COMPLETE` or "Not complete" in an answer names files that the program could not read: search them before you say that something does not exist, is not used or is not protected.
- `rules.md`, `traps.md`, `patterns.md`, `glossary.md`, `decisions.md` and `flows.md` are written by people and their AI tool, each row with its place in the code. `start` and `impact` show the rows that fit. Confirmed ones are binding.
- Finished means `node .ctx/ctx.mjs done -` says READY FOR REVIEW.
<!-- ctx:end -->
