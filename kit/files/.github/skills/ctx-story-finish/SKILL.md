---
name: ctx-story-finish
description: Finish a story before opening a pull request - run tests, check every scenario has a test, verify against the OpenSpec change, check and refresh context, save what was learned about the area, and draft the PR description. Use when asked to "finish the story", "wrap up", "prepare the PR" or after the build is done.
---

# Story finish

Goal: a pull request a reviewer can approve quickly, with specs, code and context in agreement.

**Story across several repos:** run these steps once per repo that changed, producer first (services,
then UIs). Each repo gets its own PR with its own change folder and context fixes. Each PR description
links the other PRs and says which must merge first.

## Steps
1. **Tasks.** If there is an OpenSpec change, open `openspec/changes/<change-id>/tasks.md`;
   otherwise use the plan agreed earlier in the conversation. List anything unfinished and ask the
   user whether to finish it or move it to a follow-up.
2. **Tests.** Run the full suite once (`tests.full` in `.ai-kit/workflow.json`, otherwise the test command in
   AGENTS.md); skip it only if it already ran green after the last change. Fix failures caused by this change;
   report others. For a bug, the acceptance checks are in `ctx-story-start` `references/work-types.md`.
   Then go through every scenario in the change's delta specs (or every acceptance check in
   `docs/stories/<story-id>/plan.md` without OpenSpec) and name the test that covers it. List any that
   have no passing test, or say why the check is manual.
3. **Impact.** If the code map exists, run `graphify update .` and then `graphify affected "<ClassName>"`
   for each class this change modified. For each dependent, confirm it is covered by a test or not
   affected. Add an "Impact" list to the PR description.
4. **Verify.** Run `openspec validate <change-id>` in the repo, then go through each requirement and
   scenario in the change's delta specs (and `design.md` if there is one) and state where the code and a test
   cover it. If OpenSpec's verify skill is installed (`openspec-verify-change`), you may follow it instead.
5. **Context.** Run `node .ai-kit/context-tools.cjs check --base <base>` (in a product workspace, the
   home repo's copy with `--repo <repo>`), where `<base>` is
   the branch this PR targets (run `git branch -r` if unsure; for example `origin/main` or
   `origin/develop`). If the check says the base does not exist, run `git fetch` and try again.
   For each finding, follow the `ctx-update` skill. Context edits go in this same PR.
   Then run `pages-for` on the files this PR changed and confirm each context page it names was either
   updated in this PR or is still true. `pages-for` also names product pages (the home repo's flows and
   platform rules) when the story changed something another repo relies on: an event, an endpoint, a field.
   For each, draft its change and tell the user it needs a PR in the home repo (or the product hub), linked
   from this one. A reviewed page you changed keeps counting as reviewed only if its reviewer checks it in
   this PR and runs `review` in their own terminal; otherwise set it back to `status: draft`.
6. **Promote what this story taught (only if it applies).** Ask: did understanding an area take a lot of
   tracing (many files read, a flow across UI, API, service and database, or a wrong first guess), and
   does `docs/context/` have no page for it? If yes, and the area will be changed again, offer to turn
   what was verified about the area (from `design.md` if there is one, the plan and the code you read)
   into `docs/context/<area>.md` using
   `references/area-page.template.md`: under ~150 lines, every step naming the code it describes in
   backticks (class and method, endpoint, event, table and column), rules only when the code or a test
   shows them, everything else under "Unverified". The page is a draft for the area's owner to review in
   this PR. Add one line for it to AGENTS.md "Where to
   look". If the area already has a page, update only the lines this story changed. If neither applies,
   skip this step and say so.
7. **PR title and description.** If `.ai-kit/conventions.json` exists (here or in the home repo), get the
   title from `node .ai-kit/context-tools.cjs conventions name --type <type> --id <id> --summary "<what
   changed>"` and check the branch with `conventions check-branch`; if the branch name is wrong, tell the
   user before they push (renaming a branch is easy before the PR exists). Draft the description from the
   change folder (or, without OpenSpec, from the agreed plan and the diff):
   - The work item link the command printed (for example `AB#48213`), on its own line, so the PR is linked
     to the work item; in a story across repos, every PR links the same work item
   - Story id and one-line summary
   - What changed, grouped by area
   - Requirements and scenarios or acceptance checks covered, with the test that proves each
   - Link to `design.md` or `plan.md`, if there is one
   - Context files updated, and why
   - Impact (dependents checked) and how it was tested
   - Link to `openspec/changes/<change-id>/` if there is one
8. **Hand over.** Show the description and the list of changed files. Suggest a review before the pull
   request: `/ctx-pr-review` in a new chat, so the reviewer has no memory of this one. If the story pack
   has a "Story set", mark this story done there and name the next one: its branch (from this branch if it
   needs this code before it is merged, otherwise from the usual base branch) and its plan. The user decides how to commit,
   push and open the PR. If the user asks you to do it, use the terminal for git and the Azure DevOps
   tool (if connected) for the pull request, and show each command before running it.
9. **Archive.** With OpenSpec, once reviewers have approved the PR and the person says so, run
   `openspec archive <change-id> -y` in that repo (see `ctx-story-start` `references/openspec.md`) and
   push it as the last commit of the same PR, so the specs in `openspec/specs/` change together with the
   code (no second PR to the main branch). If the team prefers archiving after merge, do that instead.
10. **Learn, with guardrails** (`learning` in `.ai-kit/workflow.json`; `off` skips this). Look back over the
   story for corrections a person made to the agent, review findings that were accepted, and terms added in
   the "Decisions" table. Draft at most `maxPerStory` (default 3) lessons, each as `ctx-learn` would write it:
   one line, the reason, the code it names, and the file it would go in. Show them together and ask, for each,
   **keep / change / drop**. Save only the ones the person keeps, through `/ctx-learn`. Never save a lesson
   from your own guess, from one odd case, or one that contradicts an existing rule or an organisation rule:
   name the conflict instead. A lesson about this story only is not saved.

## Finish
End your reply with this block, filled in:
- **What changed:** code, tests, context pages and change-folder files in this PR, grouped, as links.
- **Checks:** tests (passed / failed), scenarios without a test, verify result, `context-tools check`
  (errors, warnings), dependents checked.
- **Next:** the user's own steps: review the diff, commit, push, open the PR with the drafted description;
  after approval, ask me to archive the OpenSpec change as the last commit. For a multi-repo story, which repo is next.
