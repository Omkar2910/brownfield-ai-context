<!-- ctx:start -->
## Context kit
- For any change (feature, bug, refactoring, small task), follow the `ctx-work` skill. Its first step is `node .ctx/ctx.mjs start -` with the request on standard input.
- `docs/catalog/` is made from the code. Only `rules.md` there is written by hand: the business rules, with their place in the code and who confirmed them. Look things up with `node .ctx/ctx.mjs find <words>` and `impact <files>` instead of reading whole pages.
- `start` and `impact` show rules. Confirmed ones are binding.
- Finished means `node .ctx/ctx.mjs done -` says READY FOR REVIEW.
<!-- ctx:end -->
