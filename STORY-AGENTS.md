# Story agents (kit 3.1): the lean flow

> Why the flow is lean, what each step costs and how it was decided: [docs/design/DESIGN-3.1.md](docs/design/DESIGN-3.1.md).
> The 3.0 design and its end-to-end test: [docs/design/DESIGN-3.0.md](docs/design/DESIGN-3.0.md), [docs/reports/e2e-3.0/](docs/reports/e2e-3.0/REPORT.md).

## Install or upgrade
- A repo with kit 2.x or 3.0: `node <kit>/kit/install.mjs <repo> --upgrade` (add `--tool copilot,claude` if you
  use both). Nothing your team wrote is replaced: context pages, rule files, `conventions.json` and
  `workflow.json` stay. The upgrade removes `ctx-plan-reviewer` and `ctx-bug-start`, which 3.1 folds into
  `ctx-reviewer` and `ctx-story-start`.
- A product workspace: run the same with `--upgrade` on the home repo.
- Then `node .ai-kit/context-tools.cjs doctor`.
- `.ai-kit/workflow.json` works as it is: keys it lacks take their defaults. Add the new keys (below) when you want
  something other than the default.

## Use
In VS Code pick the **ctx-dev** agent in the chat's agent list (in Claude Code: "use the ctx-dev agent"), then:

| Say | What happens |
| --- | --- |
| "pick up my stories" | Lists your sprint items, you pick which, then the flow per item |
| "start story 48213" | Read and size, a few questions, plan, plan review, you approve, build, review, PR text |
| "start 48213 and 48220 together" | Asks branch per story or one branch, orders them, plans each |
| "fix bug 51002" | Same flow, work type bug: reproduce with a failing test, root cause, fix after a yes |
| "make the loan list faster" / "refactor the export service" | Same flow, work type performance or refactor |
| "resume story 48213" | Reads the story pack and the branch, continues from the first open task |

## The flow: six steps, two stops
1. **Read and size.** One search (`find`, the code map if any, `pages-for`). Work type: feature, bug, security fix,
   performance or refactor. Size: tiny, small or normal.
2. **Ask once.** At most 0 / 2 / 5 questions for tiny / small / normal work, after the code, context and work
   item have answered what they can.
3. **Plan** in the mode the size calls for: tiny light, small TDD, normal OpenSpec. Tests named first.
4. **Plan review in fresh context** (`ctx-reviewer`, plan mode), then **you approve**. *(Stop 1.)*
5. **Build:** red, green, tidy per task, running only the related tests.
6. **Finish:** the full suite once; one completion review (`ctx-reviewer`, which also runs your security
   commands); `ctx-security`'s deep pass only for security fixes and sensitive code; then the PR text. *(Stop 2.)*
   You commit and push.

Agents that run only when they earn it: `ctx-researcher` (work across several repos), `ctx-ui-mapper` (several
screens with designs), `ctx-security` (security fixes and sensitive changes).

## Team settings (`.ai-kit/workflow.json`)
| Key | Default | What it does |
| --- | --- | --- |
| `questionBudget` | `{ "tiny": 0, "small": 2, "normal": 5 }` | Most questions per piece of work (an old `grill` value still works) |
| `planning` | `auto` | Mode by size; or `light`, `tdd`, `openspec`, `ask` |
| `review.plan` | `small-and-normal` | When the plan gets a fresh-context review; `normal`, `all`, `off` |
| `review.completion` | `on` | One review of the finished branch |
| `tests.related` / `tests.full` | from `AGENTS.md` | Narrow command after each task; full suite once at the end |
| `security.commands` | `[]` | Your scanners, run at every completion review |
| `security.deepPass` | `auto` | `ctx-security` for security fixes and sensitive changes; `always`, `never` |
| `security.sensitivePaths` | `[]` | Globs that always get the deep pass |
| `security.framework` | empty | Your organisation's security rules (default: `docs/context/security.md`, `SECURITY.md`) |
| `perf.commands` | `[]` | How performance work is measured, before and after |
| `parallel.research` | `multi-repo` | Research subagents only for work across repos; `always`, `off` |
| `runToEnd` | `false` | `true`: after you approve the plan, no stop before the PR text unless a review finds a blocker |

## Things to test on your own examples
1. A vague story: are the questions the right ones, and no more than the budget?
2. A tiny change: does it plan **light** without asking and finish quickly?
3. A bug: does it reproduce first and wait for your yes before fixing?
4. A change in a sensitive path: does `ctx-security` run, and does it say why?
5. A request in the middle of a story ("also change the export button"): is it sorted as fits / changes the
   plan / other work, and logged?
6. Tokens and time per story compared with 3.0 (the 3.0 report has the numbers per story).
