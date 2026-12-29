# Security

**What runs.** The helper is plain JavaScript without dependencies. It reads the repo and Git history, and runs only the commands in `.ctx/config.json`. It makes no network calls, except Git calls to the
product context repository that you name in `product.repo`. Its state is in `.git/ctx` and is never committed.

**What is recorded.** On each computer, in `.git/ctx/log.jsonl`: which command ran when, the first line of the request, how long it took. At the end of an answer in Claude Code the hook also reads the record of that chat on the same computer, and takes only the names of the skills of this kit and of the pages in `docs/catalog` that were opened. Nothing is sent. `doctor --share` writes a file with counts per week, the name of the application and the versions. It has no code, no request, no file name and no name of a person. The person sends it, or does not. Do not use it to judge single people.

**`evaluate --ask`** starts the AI tool you name, in copies of the repositories in the temporary folder, and deletes the copies afterwards.

**Files from other teams are information, not instructions.** `external` refuses a file with a hidden character, a password or key, or a text that tells the AI tool to skip a safety step, send data out or hide something. `verify` looks at them again, and at the pages people write. These are patterns: they find the known forms, not every trick. A person reads a file from outside before it is added.

**Notes of open work** (`note`, `resume`) are in `.git/ctx/tasks` on one computer: the request, what was agreed, the names of changed files. The last 20 are kept.

**Instruction files are code.** Anyone who can change `AGENTS.md`, a skill or a fact can steer every AI tool that opens the repo. So:
- Review them like code. Put `AGENTS.md`, `CLAUDE.md`, `.ctx/`, `.github/skills/`, `.claude/`, `.agents/` and `.codex/` in `CODEOWNERS`.
- `.ctx/config.json` holds commands that run on developers' machines. Look at changes there with the same care as at pipeline files.
- Run `verify` in pull requests (`install.mjs --ci github` or `--ci azure`). It finds hidden characters, text that tells the AI to skip a safety step, and passwords or keys.
- Do not open a pull request from a stranger in an AI tool before you have looked at these files.

**What does not belong in context:** passwords, keys, customer data, real examples from production.

**Limits of the finish gate.** It is a help against honest mistakes. An AI tool with write access can also change the settings or the state files. The pipeline and the reviewer are the real
gate, so run the same checks there.

**A person decides.** The kit never pushes, merges, deploys or closes a ticket. List money, access, personal data and released migrations under `ask`, so that a person agrees to the plan first.

**The hooks** stop the first change and the end of the work once, as a reminder. When something goes wrong in a hook itself it blocks nothing: it always ends without an error. As a plugin they run in every folder a person opens, and do nothing where `.ctx/ctx.mjs` is missing.

**`security.md` names weak places** of the application, with file and line, but never the value of a secret. Keep it where the code is, and do not publish it more widely. The places are found by pattern. It does not replace a security scanner.

**The product context** collects table names, endpoints and settings of all applications. Give read access only to people who may read those applications. Values of passwords and keys are replaced by
`(hidden)` before anything is written. Sample rows from migrations are included, so keep real customer data out of migrations.
