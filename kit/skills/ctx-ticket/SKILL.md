---
name: ctx-ticket
description: Take a ticket, story or bug from its text to a change that is ready for review. Use when asked to do, fix, build or implement a work item in this repo.
---

# Ticket

Work the way you normally would. These five steps cover what usually goes wrong: a guess about unclear behaviour,
a missed file, and "done" without proof.

1. **Start.** Run `node .ctx/ctx.mjs start -` with the full ticket text on standard input. It lists rules people
   confirmed, and likely files. Rules are binding. Files are pointers, so read the code itself.
2. **Find the open points.** After reading the code and before editing, list what the ticket and the code leave open:
   the exact expected result, wrong or empty input, existing data, who is allowed, other places with the same
   behaviour, other repos. Settle each one from the code if you can. When another repo decides (`start` lists its files),
   read the check there: tickets often describe it loosely. Ask the person only what would change the result,
   in one message, each with the answer you suggest. If nobody can answer, take the safest reading and record it as
   `ASSUMED`. If `start` says a person must agree first, show a short plan and wait.
3. **Build.** Follow the code next to your change. Write the test for each acceptance point first when a test can show it.
   Look for every place that needs the same change, not only the first one.
4. **Look around.** Run `node .ctx/ctx.mjs impact`. Open what it lists if it could be affected, then fix it or decide
   it is fine. Use `who-uses` before you change an endpoint, table or shared class.
5. **Prove it.** Run `node .ctx/ctx.mjs check`, or `check -- <command>` for a command of your own. Then:

```
node .ctx/ctx.mjs done - <<'EOF'
AC the total is never negative => src/order/total.spec.ts
AC support staff cannot see the button => src/order/view.spec.ts
ASSUMED an empty amount counts as zero
LEFT src/order/export.ts - prints the stored total, not affected
EOF
```

   It answers `NOT FINISHED` with a list, or `READY FOR REVIEW` with text for the pull request. Any edit after a check
   means the check has to run again. Never say the work is done without `READY FOR REVIEW`. If you cannot get there,
   say what is missing.

Finish with a short message: what changed, what you assumed, what the person should look at first. If a person corrected
you, offer to save the correction with the `ctx-knowledge` skill. Do not push, merge or close the ticket yourself.

**Only when it applies:** screens and components, read `references/ui.md`. A change in more than one repo, read
`references/cross-repo.md`. An upgrade or clean-up, use the `ctx-modernize` skill.
