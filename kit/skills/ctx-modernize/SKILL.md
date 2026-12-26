---
name: ctx-modernize
description: Improve old code safely - refactor, upgrade a framework or library, remove dead code, or replace an old pattern without changing behaviour. Use when the goal is better code and not new behaviour.
---

# Modernize

Order matters: make it provable, then change it, in steps small enough to review.

1. **Agree the goal and the end.** What will be gone when this is finished, and how is that counted? For example "0 files import the old
   client". Do not chase a quality score.
2. **Choose the area.** Start where a next ticket will touch the code and where tests run. Leave money, access and personal data for last,
   and only with a person at each step.
3. **Lock today's behaviour.** Before any change, write tests that record what the code does now, odd cases included. Run them on the
   old code and keep the result: `check -- <command>`. If the result cannot be tested, compare old and new output on the same input.
   Stop if you can do neither.
4. **See the reach.** `node .ctx/ctx.mjs impact <files>` and `who-uses` for each public name you will change.
5. **Change one thing per pull request.** Under about 15 files. No new behaviour, no other clean-up. For framework or library upgrades,
   use the ecosystem's own migration tool first, such as OpenRewrite, `ng update` or a codemod, and fix what is left by hand.
6. **Finish the unit.** Move every caller, then delete the old path. Two patterns side by side teach the next tool the wrong one.
7. **Prove it.** The tests from step 3 pass unchanged. Then `check --full` and `done`, as in the `ctx-ticket` skill. Use
   `AC behaviour is unchanged => <the tests from step 3>`, and give the count from step 1.

Afterwards, update facts and `legacy` in `.ctx/config.json`, and run `verify`.

**Asked for an overview first?** Read only. List at most ten items: where, what it costs the team, how it can be proven safe, size.
Use Git history to find files that change often. Let the person choose.
