# Running OpenSpec yourself

Read this only when `openspec` is `on` in `.ai-kit/workflow.json`. The person never types an OpenSpec command:
you run each step and stop only where `ctx-story` says the person approves. Run every `openspec` command inside the repo that changes
(`cd <repo>` first; in a product workspace never in the home repo). Producer repos first; a consumer's change
points at the producer's specs and `design.md` for the API instead of restating it.

## Which way to drive it (first match)
1. **OpenSpec's own skill** (OpenSpec 2.x installs them, usually for every project on the machine):
   `openspec-propose`, `openspec-apply-change`, `openspec-archive-change`, `openspec-update-change`. Load the
   skill and follow it, giving it the change id, the repo and the story text. Skip any question it would ask
   that step 3 of `ctx-story` already answered.
2. **OpenSpec 1.x prompt files** (the opsx propose, apply and archive prompts in `.github/prompts/`, or
   its opsx folder in `.claude/commands/`, here or in the home repo): read the file and follow it the same way.
3. **The CLI directly** (always works with OpenSpec 2.x; check with `openspec --version`), below.

## Propose (plan)
1. `openspec new change <change-id>` (skip if `openspec/changes/<change-id>/` exists). The change id is the work
   item number, then a verb, in kebab-case (`48213-add-report-export`).
2. `openspec status --change <change-id> --json`. For each entry in `artifacts` with `"status": "ready"`, in
   order: `openspec instructions <artifact-id> --change <change-id> --json`, then write the file at its
   `resolvedOutputPath` following its `instruction` and `template`, from the story, the answers and the code. Repeat
   `status` until `isPlanningComplete` is true (proposal, delta specs, design when the change needs one, tasks).
3. Tasks put each test before its code and name the test (class and method, or file and case).
4. `openspec validate <change-id>` and fix every error.
5. Show the plan as links and wait for the person's yes (`planStop` applies as in `ctx-story`).

## Apply (build), after the plan is approved
1. `openspec instructions apply --change <change-id> --json` lists the tasks and the files to read.
2. Task by task: write the test, run it and see it fail, write the code, run the tests, then tick the task
   (`- [x]`) in `tasks.md`. Re-run the command when unsure; stop when `remaining` is 0.
3. A request that changes the plan: update the change's documents first (the `openspec-update-change` skill, or
   edit them and validate again), get a yes, then code.

## Archive, only when the person says so
After the pull request is approved: `openspec archive <change-id> -y`, committed as the last commit of the same
pull request (the person commits). Never archive before approval.

## If a command fails
Show the error in one line. An unknown command or JSON field means another OpenSpec version: use way 1 or 2
above. Still stuck: tell the person the one command to run, and carry on after it.
