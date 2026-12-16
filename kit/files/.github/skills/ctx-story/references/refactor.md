# Refactor and upgrade stories

A **refactor** changes structure and keeps behaviour. An **upgrade** moves a framework, language or library to a
newer version. Both are risky in legacy code: agents often believe a task is done when it is not, so every step
below exists to prove behaviour did not change and to keep a way back.

## Where the work comes from
A person names it: "fix health item H-3" (the backlog in `docs/context/health.md`), a work item id from the
board, or a description. The backlog row's Done when column is the acceptance checks.

## The rails (the team's `workflow.json` cannot turn these off)
1. **Behaviour first, locked by tests.** Before changing anything, write characterization tests that record
   what the code does today: real inputs and the outputs, rows or calls they produce, including odd cases
   (zero, empty, nulls, the error path). Run them on the unchanged code: they must pass. A quirk that looks like a
   bug is recorded as it is and listed as a question, never fixed inside the refactor.
2. **One step, one pull request.** One pattern in one module, at most `modernize.maxFiles` files (default 15).
   An upgrade moves one major version per step (for example Angular 16 to 17, then 17 to 18).
3. **Never mixed.** No feature or bug fix inside a refactor, and no refactor inside a feature story.
4. **Plan always waits.** Show the scope, the characterization tests, the engine you will use and the rollback
   before any code moves, whatever `planStop` says.
5. **Always reviewed.** Run `ctx-reviewer` once, whatever `review` says. Tell it this is a refactor: it checks that
   the characterization tests were not changed to pass, and that behaviour did not change.
6. **A way back.** Each step is a pull request that can be reverted alone. A large change (a new data-access
   layer, a new HTTP client) goes in behind a switch with old and new side by side; the old path is deleted in a
   later step, after the new one has run in production.
7. **Status follows.** For a health backlog item, set its Status in `docs/context/health.md` in the same pull
   request: `in progress (<branch>)` when you start, `done (<PR title>)` when the last step is in the pull request;
   for a large item, tick the step in its plan file.
8. **Context follows.** When a legacy pattern is gone from a module, narrow or remove its line in `AGENTS.md`
   "Legacy patterns: do not copy", its `legacyPaths` entry and its `legacy-patterns.json` entry, through
   `ctx-learn`, in the same pull request.

## Engines: let a deterministic tool do the mechanical part
Read `modernize.tools` in `.ai-kit/workflow.json`. Each entry is `{ "name", "run", "when" }`, with `{recipe}`,
`{version}` or `{files}` placeholders. Use a matching engine before editing by hand: it is repeatable and its
changes are easy to review. Then build, run the tests, and finish by hand what the engine left. Examples a team
can add (the kit installs none by default):
- Java, Maven or Gradle, with OpenRewrite (open source, rule-based recipes):
  `{ "name": "openrewrite", "run": "./mvnw -U org.openrewrite.maven:rewrite-maven-plugin:run -Drewrite.activeRecipes={recipe}", "when": "java upgrade or API migration" }`
- Angular: `{ "name": "ng-update", "run": "npx ng update @angular/core@{version} @angular/cli@{version}", "when": "angular upgrade, one major at a time" }`
- Any other tool the team trusts (an IDE's modernization assistant, a vendor transform CLI): add its command the
  same way. The kit does not depend on any one of them.
No engine fits: change by hand, in the same small steps.

## The plan for a refactor or upgrade
- What changes and what must not (the behaviour the characterization tests lock).
- The tests: which exist, which you add first, and the command that runs them.
- The engine and its exact command, or "by hand".
- Size: files and modules; if over `modernize.maxFiles`, split into steps and do only the first.
- Rollback: revert the pull request, or the switch for a side-by-side change.

## A large refactor (weeks, not days)
Write a short refactor plan first, in `docs/context/refactor-plans/<H-id>-<name>.md`, for the tech lead to review: the target, the steps in order, what each step
locks with tests, and the rollback for each. Then each step is its own story; tick the step in the plan file when its pull request merges. Never run more than one step
without the person's yes.
