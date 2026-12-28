<!-- ctx:start -->
## Context kit
- For any change (feature, bug, refactoring, small task), follow the `ctx-work` skill. Its first step is `node .ctx/ctx.mjs start -` with the request on standard input.
- `docs/catalog/` is made from the code. Written by people and their AI tool: `rules.md`, `traps.md`, `patterns.md`, `glossary.md`, `decisions.md` and `flows.md`, each row with its place in the code and who confirmed it. Look things up with `node .ctx/ctx.mjs find <words>` and `impact <files>` instead of reading whole pages.
- `start` and `impact` show the rows that fit. Confirmed ones are binding.
- Finished means `node .ctx/ctx.mjs done -` says READY FOR REVIEW.
<!-- ctx:end -->
