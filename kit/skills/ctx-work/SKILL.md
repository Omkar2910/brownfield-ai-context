---
name: ctx-work
description: Make any change to this codebase - fix a bug, add or change a field or feature, clean up, speed up, upgrade, add a test, do a ticket or spec. Use it first, before reading code, whenever the person wants the code to behave or look different, also when the request is short or vague ("this page is slow", "need a new field here", "X does not work", a ticket number). Finds the right files, confirmed rules and other applications affected. Not for questions where nothing changes.
---

# Work

No `.ctx` folder in the repository? Then it does not use the kit yet. Do the work as usual, without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

The request can be a ticket, a detailed spec or one sentence. The steps are always the same. How much you do in each depends on the risk:
a text change needs a minute, a change to money, access or a table needs all of it. With several repositories open, run the commands in the folder of the
repository you change.

1. **Brief.** Write down in two to five lines: what must be true afterwards, what must not change, and which kind it is (feature, bug,
   refactoring, daily work). No ticket is fine.
2. **Look up.** Run `node .ctx/ctx.mjs start -` with the full request on standard input. It prints confirmed rules, likely files, catalogue lines
   and the other applications that are involved. Rules are binding. Files are pointers, so read the code itself. Use `find <words>` for more. Do not
   read whole catalogue pages.
3. **Agree.** List what the request and the code leave open: exact result, empty or wrong input, existing data, who is allowed, other applications.
   Settle each from the code if you can. Ask the person only what would change the result, in one message, with the answer you suggest. If nobody can
   answer, take the safest reading and record it as `ASSUMED`. If `start` says a person must agree first, show a short plan and wait.
4. **Change.** Follow the code next to your change. Before you change a table, endpoint, event or shared class, run
   `node .ctx/ctx.mjs impact <files>`.
5. **Look around.** Run `node .ctx/ctx.mjs impact` on the finished change. Open what it lists if it could be affected.
6. **Prove.** Run `node .ctx/ctx.mjs check`, or `check -- <command>`. It also updates `docs/catalog`. How to prove it depends on the kind:

   | Kind | Proof |
   |---|---|
   | Feature | A test for each thing that must be true |
   | Bug | The new test fails on the old code: `check --before -- <test command>`. Then it passes on the new code |
   | Refactoring | Tests that record today's behaviour, written and run before the change, pass unchanged afterwards |
   | Upgrade | The same, with the ecosystem's own migration tool first |
   | Daily work | The closest existing test |

7. **Hand over.**

   ```
   node .ctx/ctx.mjs done - <<'EOF'
   KIND bug
   AC the total is never negative => src/order/total.spec.ts
   ASSUMED an empty amount counts as zero
   LEFT src/order/export.ts - prints the stored total, not affected
   EOF
   ```

   It answers `NOT FINISHED` with a list, or `READY FOR REVIEW` with text for the pull request. An edit after a check means the check has to run
   again. Never say the work is done without `READY FOR REVIEW`. After two failed repair rounds on the same point, stop and tell the person.

Finish with a short message: what changed, what you assumed, what to look at first. If a person corrected you, offer to save the rule with the
`ctx-discover` skill. Do not push, merge or close a ticket yourself.

**Only when it applies:** screens and components: `references/ui.md`. Other applications are affected: `references/other-applications.md`.
A change where a person had to agree first, or several repositories: ask the `ctx-reviewer` agent for a fresh review.
