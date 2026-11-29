---
name: ctx-bug-start
description: Fix a bug reproduce-first - read the Bug work item, work out hotfix (found in production) or bugfix (QA or UAT) from the team's naming convention, reproduce it with a failing test, find the root cause with the context pages, propose the smallest fix, fix it, then /ctx-story-finish. Use for "fix bug <id>", "this is broken", "hotfix for <incident>", a QA or UAT defect, or a bug found in the middle of a story.
---

# Bug start

Goal: fix the cause, not the symptom, with a test that proves it and nothing else in the change. A bug
gets the same care as a story, in fewer steps: no full plan, but a reproduction and a root cause before code.

**No person in the chat** (a background agent working from an assigned bug): stop after step 6 and hand the
root cause and the proposed fix back for approval. Never push a hotfix on your own.

## Steps
1. **Get the bug.** From the work item if an Azure DevOps or Jira tool is connected, otherwise what the user
   pastes: steps to reproduce, expected and actual result, environment, "Found In", the story it belongs to,
   logs or screenshots. Ask once, in one message, for whatever is missing to reproduce it.
2. **Kind, branch and base.** If `.ai-kit/conventions.json` exists (here or in the home repo):
   `node .ai-kit/context-tools.cjs conventions type --work-item-type Bug --found-in <Production|QA|UAT>`
   (production → hotfix, QA or UAT → bugfix), then `conventions name --type <type> --id <id> --summary "<what
   the fix does>"` for the branch and the pull request title. Use the tool's output; do not write the names by
   hand. Ask which branch to start from: a hotfix usually
   starts from the release or main branch, a QA bug from the sprint or develop branch, or from the story's
   own branch when the bug is in a story still in progress. Propose the branch; create it after a yes. Never
   push.
3. **Find the code and read only its context.** Search for the symptom (the error text, the endpoint, the
   screen, the field). Run `node .ai-kit/context-tools.cjs pages-for <files>` (in a product workspace, the
   home repo's copy with `--repo <repo>`) and read what it names: known traps, the area page, table pages,
   the product flow when the bug crosses repos, the context pack when it involves a service you do not own.
   With a code map: `graphify affected "<Class>"`.
4. **Reproduce it with a failing test first.** Write the smallest test closest to the bug (unit, or
   integration when the bug lives between layers) that shows the actual, wrong behaviour. Run it: it must
   fail, for the reported reason. If you cannot reproduce it, say so, list what you tried, and ask for data,
   logs or the exact environment. Do not fix what you could not reproduce.
5. **Root cause.** In a few lines: what goes wrong, where (`Class.method`), why (which assumption broke),
   since when if it helps (`git log -S "<code>"`). Say whether it was **missing knowledge** (a rule no page
   had, or a page that was wrong or not read) or a **code mistake**. Search for the same pattern elsewhere and
   list other places it could hit.
6. **Propose, then wait.** Show: the root cause, the smallest fix, the test, what else the change could
   affect (`pages-for`, a product flow contract, a data migration), and anything you will not fix now. Wait
   for a yes. A production hotfix always waits; for a small QA bug the user may say "go".
7. **Fix.** The smallest change that makes the test pass. Run the whole test command from `AGENTS.md`. No
   refactoring and no unrelated changes in this branch: note follow-ups separately.
8. **Context.** If missing knowledge caused it, add the line that would have prevented it (the
   `ctx-learn` skill: one rule, naming the code). If a page said something wrong, fix the page in this
   branch.
9. **Finish with `/ctx-story-finish`.** It runs the tests and the context check and writes the pull request
   title (`hotfix: <id> ...` or `fix: <id> ...`) and description. Add to the description: the root cause, the
   reproduction test, the risk, and for a hotfix the branches it must be merged back into.

## A bug found in the middle of a story
If the story's own change caused it, fix it in the story (add it to the plan). If it was already there, say
so and offer: park the story (write in its story pack where it stopped and what is next), then fix the bug on
its own branch with these steps; or note it as a new Bug for later. Never mix the two in one pull request.

## Finish
End your reply with:
- **Bug:** id, kind (hotfix or bugfix), branch, root cause in one line, and whether it was missing knowledge
  or a code mistake.
- **Checks:** the reproduction test (failed before, passes now), the full test result, the context check.
- **Next:** review the diff, commit, push and open the pull request (the user does); for a hotfix, the
  merge-back.
