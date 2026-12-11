# Story agents (kit 3.0 alpha): how to try them

> The full technical design (architecture, every agent and skill, costs, options, comparison) is in [docs/design/DESIGN-3.0.md](docs/design/DESIGN-3.0.md).

## Install or upgrade
- A repo with kit 2.x: `node <kit>/kit/install.mjs <repo> --upgrade` (add `--tool copilot,claude` if you use both).
  Nothing your team wrote is replaced: context pages, rule files, `conventions.json` and `workflow.json` stay.
- A product workspace: run the same with `--upgrade` on the home repo.
- Then `node .ai-kit/context-tools.cjs doctor`: every hook now shows how long it took, and the last hook errors
  from real chats are listed.
- Open `.ai-kit/workflow.json` and set the team's choices (or leave `ask` and the agent asks each time).

## Use
In VS Code pick the **ctx-dev** agent in the chat's agent list (in Claude Code: "use the ctx-dev agent"), then:

| Say | What happens |
| --- | --- |
| "pick up my stories" | Lists your sprint items, asks which, how to branch, then runs the flow |
| "start story 48213" | One story: size, questions, research, plan in the mode you pick |
| "start 48213 and 48220 together" | Asks branch per story or one branch, orders them, plans each |
| "fix bug 51002" | The bug path: reproduce with a failing test, root cause, fix after a yes |
| "resume story 48213" | Reads the story pack and the branch, continues from the first open task |

The flow: pull → delivery choices → size and pick a mode (light, TDD, OpenSpec) → questions (`ctx-grill`) →
research per repo in parallel (`ctx-researcher`) → plan → plan review → tests first, then code → PR and security
review in parallel → finish. You approve the mode, the plan and the branch; you commit and push.

## Things to test on your own examples
1. A vague story: are the questions the right ones, and does `node .ai-kit/context-tools.cjs find "<its words>"`
   point at the right screen and endpoint?
2. A tiny change: does it recommend **light** and finish quickly?
3. Two linked stories with **one-branch** and with **per-story**.
4. A request in the middle of a story ("also change the export button"): is it sorted as fits / changes the
   plan / other work, and logged?
5. Your team's security tool: add it to `security.commands` in `workflow.json`, then ask ctx-dev to review.
6. Chat start time before and after the upgrade (`doctor` shows each hook's time).
