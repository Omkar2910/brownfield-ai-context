# Work types

Read only the section for the type of the work in hand. The flow stays the same six steps (`ctx-dev`); each
type changes what step 1 looks for, what the plan must contain and what the finish shows. Work out the type from
the work item (its type field, a "Found In" field, tags) and its words; if it is unclear, say which you took.

| Type | Typical words | Branch kind (`conventions type`) |
| --- | --- | --- |
| Feature | story, add, new, allow, show | feature |
| Bug | bug, defect, broken, error, wrong | bugfix (QA, UAT) or hotfix (production) |
| Security fix | vulnerability, CVE, permission, exposed, injection | from the work item; usually bugfix or hotfix |
| Performance | slow, timeout, faster, load, memory | from the work item; usually maint or feature |
| Refactor | refactor, clean up, extract, rename, tech debt | maint |

## Feature
The default. Acceptance checks come from the work item (AC1, AC2…). The plan names a test per check.

## Bug
Goal: fix the cause, not the symptom, with a test that proves it and nothing else in the change.
- **Step 1:** get steps to reproduce, expected and actual result, environment, "Found In", logs. Work out the
  kind with `node .ai-kit/context-tools.cjs conventions type --work-item-type Bug --found-in <value>`
  (production → hotfix, QA or UAT → bugfix). Base branch: a hotfix usually from the release or main branch, a QA
  bug from the sprint or develop branch, a bug in a story in progress from that story's branch. Search for the
  symptom (error text, endpoint, screen, field) and read what `pages-for` names, known traps first.
- **Step 2:** ask, in the budget, only for what you need to reproduce it.
- **Step 3, instead of a full plan:** reproduce it with the smallest failing test closest to the bug (unit, or
  integration when it lives between layers). Run it: it must fail for the reported reason. If you cannot
  reproduce it, say so, list what you tried and ask for data or logs; never fix what you could not reproduce.
  Then the root cause in a few lines: what goes wrong, where (`Class.method`), why, and whether it was
  **missing knowledge** (a rule no page had, or a page that was wrong) or a **code mistake**. Search for the
  same pattern elsewhere and list other places it could hit. The plan is: the cause, the smallest fix, the
  reproduction test, what else it could affect, and what you will not fix now.
- **Step 4:** the bug is usually tiny or small. A production hotfix always waits for the person's yes, whatever
  `review.plan` says.
- **Step 5:** the smallest change that makes the test pass. No refactoring, no unrelated changes.
- **Step 6:** missing knowledge → offer the `ctx-learn` line that would have prevented it; a wrong page → fix
  it in this branch. The pull request title is `hotfix: <id> …` or `fix: <id> …` from `conventions name`; the
  description adds the root cause, the reproduction test, the risk, and for a hotfix the branches it must be
  merged back into. Acceptance checks for `ctx-story-finish`: "the reproduction test passes" and "the reported
  steps now give the expected result".

## Security fix
- **Step 1:** name the attack in one line (who can do what they should not). Read the organisation's security
  rules (`security.framework`, or `docs/context/security.md` / `SECURITY.md`) and the security pages
  `pages-for` names.
- **Step 3:** the first test shows the attack succeeding today (denied case, injection, missing check). The
  plan says where else the same pattern occurs.
- **Step 6:** `ctx-security` always runs its deep pass. Do not put exploit details in the pull request title.

## Performance
- **Step 1:** what is slow, where, how slow, and the target. Find how it is measured: `perf.commands` in
  `workflow.json`, otherwise ask once.
- **Step 3:** the plan names the measurement and the target; tests keep behaviour the same.
- **Step 5:** run the measurement **before** the first change and **after** the last; keep the numbers.
- **Step 6:** the pull request shows before and after, how it was measured, and any trade-off (memory, cache
  staleness).

## Refactor
- **Rule:** no change in behaviour. If behaviour must change, it is a feature or a bug, not a refactor.
- **Step 3:** first make sure tests cover the code being moved; where they do not, write characterisation tests
  that pin today's behaviour, and run them green before any change. Small steps, each with the tests green.
- **Step 6:** the completion review checks that no public behaviour, API, event or table changed. Pages that
  name moved or renamed code are updated in the same branch (`check` shows them).
