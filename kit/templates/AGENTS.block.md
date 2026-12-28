<!-- ctx:start -->
## Context kit
- For any change, follow the skill that fits: `ctx-story`, `ctx-bug`, `ctx-refactor` or `ctx-screen`. Their first step is `node .ctx/ctx.mjs start -` with the request on standard input.
- `docs/catalog/` is made from the code. Written by people and their AI tool: `rules.md`, `traps.md`, `patterns.md`, `glossary.md`, `decisions.md` and `flows.md`, each row with its place in the code and who confirmed it. Look things up with `node .ctx/ctx.mjs find <words>` and `impact <files>` instead of reading whole pages.
- `start` and `impact` show the rows that fit. Confirmed ones are binding.
- Finished means `node .ctx/ctx.mjs done -` says READY FOR REVIEW.
<!-- ctx:end -->
