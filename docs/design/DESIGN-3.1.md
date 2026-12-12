# ctx kit 3.1: the lean flow

December 2026 · kit 3.1.0-alpha.1 · status: built, not yet measured (see "Ship gates")

## Why

Kit 3.0 got stories right: in the end-to-end test ([report](../reports/e2e-3.0/REPORT.md)) all five stories
changed the same production files as the upstream fix, and upstream's own tests passed in four of five. It was
slow and chatty: 495k to 805k tokens and 23 to 36 agent-minutes per story, up to 45 questions, and two reviewers
with different report formats on every story.

Research points the same way. Fixed multi-agent pipelines lose to one capable agent with good tools unless a step
needs separate context; extra scaffolding costs tokens and time with today's models; specs pay off on large or
unclear changes and are overhead on small ones; generic context content does not improve results, while
process tips (which tests to run) do.

**Rule:** a step becomes a separate agent only if it needs fresh context, runs in parallel, needs different
permissions, or suits another model. In the normal flow only two steps pass: the plan review and the completion
review.

## The flow: six steps, two stops

| Step | What happens | Who |
| --- | --- | --- |
| 1 Read and size | Work item, one search (`find`, code map, `pages-for`), work type, size | ctx-dev |
| 2 Ask once | Answer from code, context and work item; ask at most 0 / 2 / 5 (tiny / small / normal) | ctx-dev (`ctx-grill`) |
| 3 Plan | Mode by size: light / TDD / OpenSpec; tests named first | ctx-dev |
| 4 Plan review → **stop 1** | Fresh-context review of the plan, then the person approves | ctx-reviewer (plan mode) |
| 5 Build | Red, green, tidy per task; related tests only | ctx-dev |
| 6 Finish → **stop 2** | Full suite once; completion review with the team's scanners; deep security pass only when it applies; PR text | ctx-reviewer (completion), ctx-security (conditional), `ctx-story-finish` |

## Agents

| Agent | Runs | Change from 3.0 |
| --- | --- | --- |
| ctx-dev | Always; the one the developer talks to | Six steps instead of nine; mode by size; budgeted questions; related tests |
| ctx-reviewer | Plan review (small and normal work) and completion review | Takes over ctx-plan-reviewer as plan mode; one report format; runs `security.commands`; reviews uncommitted work |
| ctx-security | Security fixes, `sensitivePaths`, or changes to authentication, permissions, secrets, crypto, personal data | Was on every story; returns its report instead of writing it; reads `security.framework` / `SECURITY.md` |
| ctx-context | Context creation and upkeep | No change |
| ctx-researcher | Work across several repos (`parallel.research`) | Was on every story |
| ctx-ui-mapper | Several screens, each with a design | One screen: ctx-dev follows the agent file itself |

Removed: `ctx-plan-reviewer` (now ctx-reviewer plan mode) and the `ctx-bug-start` skill (now work type bug in
`ctx-story-start/references/work-types.md`). Upgrades remove both.

## Work types
One file, `ctx-story-start/references/work-types.md`, with a section per type; the agent reads only the one it
needs. **Feature** (default), **bug** (reproduce first, root cause, smallest fix, hotfix waits for a yes),
**security fix** (a test that shows the attack, deep security pass always), **performance** (`perf.commands`
before and after, numbers in the PR), **refactor** (no behaviour change, characterisation tests first).

## One report format
ctx-reviewer, ctx-security and `ctx-pr-review` all report `# | Severity | Where | Finding | Source | Suggested
change`, with Blocker / Should fix / Question / Note, so ctx-dev merges them into one table.

## Settings
New `workflow.json` keys, all with defaults so a 3.0 file keeps working: `questionBudget`, `planning: auto`,
`review.plan` / `review.completion`, `tests.related` / `tests.full`, `security.deepPass` / `sensitivePaths` /
`framework`, `perf.commands`, `parallel.research: multi-repo`, `runToEnd`. A 3.0 `grill` value maps to a budget
(off 0, light 3, normal 5, deep no limit). See [STORY-AGENTS.md](../../STORY-AGENTS.md) for the table.

## Decisions taken (from the 3.1 proposal)
- D1: no test agent by default; ctx-dev writes tests first.
- D2: the team's security commands on every piece of work; the deep pass only for security fixes and sensitive code.
- D3: question budget 0 / 2 / 5.
- D4: the bug path folds into story start as a work type.
- D5: the cuts become the default, and are proven by the ship gates below before other teams get 3.1.

## Ship gates (before other teams get 3.1)
1. Correctness held: rerun S3 and S5 from the 3.0 test (S5 on the right base): same production files as
   upstream, upstream tests pass.
2. Lean: a normal story at or under about 350k tokens and about 20 agent-minutes, at most 5 questions.
3. GitHub Copilot in VS Code: one story through the real agent picker, with hooks, under the organisation's policies.
4. Windows: install, `doctor` clean, hooks fire, the commit check refuses a broken line.
5. A smaller model: one story, to know what degrades.
6. Hooks under 2 seconds on the largest pilot repo.
7. Fail open: with agent hooks switched off by policy, a story still completes.

## Environment notes
Agent hooks are still preview in VS Code and need a trusted folder; an organisation policy can switch them off
(`ChatHooks`, `ChatAllowManagedHooksOnly`) or block workspace agents and skills altogether
(`ChatStrictPluginOnlyCustomization`: the kit then has to ship as an approved plugin). The git commit check works
regardless. On Windows, keep one install of Claude Code (hooks were reported not to fire with both the native and
the npm install on PATH). Codex has no custom agents: each agent installs as a skill, and reviews run in a new
session.
