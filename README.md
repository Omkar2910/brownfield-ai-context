# ctx: a context kit for existing codebases

AI coding tools write good code. In a codebase that has been running for years they still go wrong in four ways: they guess a rule that only people
know, they miss a place that needed the same change, they trust a note that is no longer true, and they say "done" without proof. This kit works on
those four, and leaves the rest to the AI tool you already use.

It is plain files in Git plus one small helper program. No server, no account, no package to install. It needs Git and Node 20 or newer.
It works with GitHub Copilot, Claude Code and Codex.

## Start

```
node install.mjs <path-to-your-repo>                 # all three tools
node install.mjs <path-to-your-repo> --tools copilot # or one
```

Then open the repo in your AI tool and say **"set up the context kit in this repo"**. It gets the checks running, asks you five questions and
saves the answers. Commit the result on a branch like any other change.

After that, a ticket is one sentence: **"do this ticket: ..."**.

## What you get

| Part | What it does |
| --- | --- |
| `ctx-ticket` skill | Five steps from ticket to a change that is ready for review |
| `ctx-knowledge` skill | Sets up a repo, saves a rule when you correct the AI, repairs old notes |
| `ctx-modernize` skill | Refactoring and upgrades: lock today's behaviour with tests first, then change in small steps |
| `ctx-reviewer` agent | A fresh review, only for sensitive areas and changes across repos |
| `.ctx/facts/` | Rules that people confirmed. One per file, with an owner and a review date |
| `.ctx/ctx.mjs` | The helper program. No AI in it, so the same question always gets the same answer |

The commands behind it, which you can also run yourself with `node .ctx/ctx.mjs <command>`:

| Command | Answers |
| --- | --- |
| `start <ticket>` | Which confirmed rules apply, where to begin, and which other repo decides |
| `impact` | What else this change touches, and old values left behind in other files |
| `who-uses "GET /orders/{id}"` | Which repos and screens use an endpoint, table or class |
| `components <words>` | Which shared UI component to reuse |
| `check` | Runs your own build, lint and related tests, and separates new failures from old ones |
| `done` | Is it finished? Refuses without proof |
| `verify` | Are the notes still true? Wrong commands, moved paths, expired rules, secrets, hidden text |
| `adopt` | What AI files does this repo already have, and what is wrong in them |

## Read next

- [Architecture](docs/ARCHITECTURE.md): the parts, how a ticket flows through them, what was left out and why
- [Rollout](docs/ROLLOUT.md): 30, 60 and 90 days, the central team, when to stop
- [Teams that already have a setup](docs/EXISTING-SETUPS.md): own skills, plugins, many UI documents
- [Many repos, databases and data lineage](docs/MANY-REPOS-AND-DATA.md)
- [Security](docs/SECURITY.md)
- [Sources](docs/SOURCES.md): the published research behind each choice

## Update

Run `install.mjs` again from a newer version. Files your team owns (facts, words, settings, your text in `AGENTS.md`) are never replaced. If someone
edited a kit file, the update keeps that edit and says so. `--force` replaces it.
