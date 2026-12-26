# Security

**What runs.** The helper is plain JavaScript without dependencies. It reads the repo and Git history, and runs only the commands in `.ctx/config.json`. It makes no network calls.
Its state is in `.git/ctx` and is never committed.

**Instruction files are code.** Anyone who can change `AGENTS.md`, a skill or a fact can steer every AI tool that opens the repo. So:
- Review them like code. Put `AGENTS.md`, `CLAUDE.md`, `.ctx/`, `.github/skills/`, `.claude/`, `.agents/` and `.codex/` in `CODEOWNERS`.
- `.ctx/config.json` holds commands that run on developers' machines. Look at changes there with the same care as at pipeline files.
- Run `verify` in pull requests (`install.mjs --ci github` or `--ci azure`). It finds hidden characters, text that tells the AI to skip a safety step, and passwords or keys.
- Do not open a pull request from a stranger in an AI tool before you have looked at these files.

**What does not belong in context:** passwords, keys, customer data, real examples from production.

**Limits of the finish gate.** It is a help against honest mistakes. An AI tool with write access can also change the settings or the state files. The pipeline and the reviewer are the real
gate, so run the same checks there.

**A person decides.** The kit never pushes, merges, deploys or closes a ticket. List money, access, personal data and released migrations under `ask`, so that a person agrees to the plan first.

**The finish hook** (`--stop-hook`) is optional. It reminds the AI once when code changed and `done` has not passed. It never blocks when something goes wrong in the hook itself.
