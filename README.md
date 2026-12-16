# ctx kit (brownfield AI context kit) 4.0

The ctx kit helps coding agents (GitHub Copilot, Claude Code, OpenAI Codex) work on existing codebases the way a
careful developer on the team would. It has two halves:

1. **Context creation:** a short, human-checked `AGENTS.md` per repo (commands, rules that are not obvious,
   traps, sensitive areas), a product picture across repos in a workspace, and in-depth pages when a team
   needs them. Read **[docs/CONTEXT-CREATION.md](docs/CONTEXT-CREATION.md)**.
2. **Stories:** the `ctx-dev` agent runs a story in one chat: reads, asks only what changes the plan, shows a
   short plan, builds with tests first, gets one fresh review only for a sensitive change, and drafts the pull
   request. Helper agents run only when a story needs them. Read **[docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md)**.

This branch holds only kit 4.0. Earlier versions (3.x guides, reports, demo, videos) are on `main` and the
older branches.

## Quick start

```bash
git clone https://github.com/Omkar2910/brownfield-ai-context.git
cd brownfield-ai-context && git checkout ctx/4.0
node kit/install.mjs ../my-repo --tool copilot      # or claude, codex, all
```

Or open the folder that holds your repos in your agent and say: "Set up the AI context kit for the repos in this
folder. Follow brownfield-ai-context/kit/SETUP-AGENT.md." The setup agent scans the repos, asks one question at a
time, shows the plan and runs it after your yes. Then, in each repo: the `ctx-context` agent, "create" (or
`/ctx-create`); then stories with the `ctx-dev` agent, "start story <id>" (or `/ctx-story <id>`).

## What is in this branch

```
README.md                 this page
CHANGELOG.md              4.0 versions and upgrade notes
docs/CONTEXT-CREATION.md  context creation: levels, flow, questions, files, how it stays true
docs/HOW-IT-WORKS.md      architecture, story flow, review rule, every agent, skill, setting and file, install
kit/install.mjs           the installer (one repo, or a product workspace with a home repo)
kit/setup.mjs             the setup planner (scan, questions, plan, apply)
kit/SETUP-AGENT.md        instructions for the setup agent (/ctx-setup)
kit/README.md             installer reference: every flag, upgrade, removal
kit/files/                what a default install adds: 6 agents, 4 skills, hook, .ai-kit/ tool and settings, git hooks
kit/optional/             extras added with --with <name>: ctx-deep, ctx-plan-reviewer, ctx-external, ctx-assess,
                          and the 3.x story skills for teams that still want story packs and plan files
kit/hub-template/         the home repo of a product workspace: ctx-product, catalog.json, product pages
kit/org-template/         an organisation rules repo (optional)
kit/files-member/, kit/files-graphify/, kit/snippets/   pull request check files, code map hooks, CI snippets
tools/test-kit.sh         the kit's own test suite (node, git, bash)
```

## Status

Kit 4.0.0-beta.2 (December 2026). Tested with Node 22 on Linux (Node 18 or newer is required); written for
Windows, macOS and Linux. Agent hooks are preview features in VS Code; the git hook, the pull request check and
the skills work without them, and `node .ai-kit/context-tools.cjs doctor` shows whether they run. MIT licence.
