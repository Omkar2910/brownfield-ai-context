# ctx kit 3.0 end-to-end test report

December 2026 · kit 3.0.0-alpha.4 (released as 3.0.0 with the fixes listed in the changelog)

## Summary

Kit 3.0 was installed as built into two real open-source repos, created context for both, and then took five real bugs
and stories from ticket to pull request text. Each result was scored against the change the project actually merged.

**Result: 5 of 5 stories fixed the right code. In 4 of 5 the upstream project's own tests pass on the kit's code
(3 of 5 with no change at all). The fifth (S5) could not run upstream's specs because of a mistake in how the test
base was picked, not because of the kit.** In every story the agent changed the same production files as upstream
(plus one permission rule in S3). Total cost: about 3.72M tokens and about 3 hours of agent time.

The run also found 30 kit gaps (below). Most are small; six matter for the next version.

## What was tested

| Repo | Kind | Base commit | Stories |
| --- | --- | --- | --- |
| apache/fineract | Java 21, Spring, Gradle multi-module, 1.1M lines | 0bbcfeadd | S1 FINERACT-3404, S2 FINERACT-3394, S3 FINERACT-3242 |
| openMF/web-app | Angular 19 SPA, Jest, Playwright | 090df3ab | S4 WEB-1562, S5 WEB-1598 |

| Story | Type | Upstream PR | What it asks |
| --- | --- | --- | --- |
| S1 FINERACT-3404 | Bug | fineract #7202 | Delinquency range with no maximum age throws a NullPointerException on overlap check |
| S2 FINERACT-3394 | Bug | fineract #7192 | Share redemption wrongly counts earlier redemptions against the lock-in period |
| S3 FINERACT-3242 | Story (security) | fineract #7198 | Bulk import of groups and centers skips the permission check |
| S4 WEB-1562 | Bug | web-app #4397 | Close Center page does not load closure reasons |
| S5 WEB-1598 | Story (UI) | web-app #4443 | Clients and Loans lists search only after 3 characters |

Each story ran in five phases led by ctx-dev: **A** find and ask; **B** reproduce (bug) or plan (story, with
ctx-plan-reviewer in S5); **C** build; **D** ctx-reviewer and ctx-security in parallel, then the person's answers;
**E** fix findings, final tests, PR text, ctx-learn proposals.

## How the test was run, and its limits

- **Agents were emulated.** A nested `claude -p` cannot sign in inside the cloud container used, so each kit agent ran
  as a fresh subagent told to follow its own agent file and skills word for word, on the same model, with the tools
  its agent file lists. This tests the instructions, not the agent loader. Skills were read as files.
- **Hooks were run by hand** after each edit (`context-tools post-edit` with the edit's JSON), plus `stop`, `check`,
  `readiness` and `doctor`.
- **Claude played the person.** Every question was answered only from the ticket, the upstream PR text and commit
  messages. This is the biggest limit: a real developer may answer differently.
- **Phases were separate runs**, which tested resuming from the story pack and git; in real use one session carries on.
- **Only Claude Code was tested**, not Copilot or Codex. **No visual check** for the UI story.
- **Test depth:** unit and module tests for every story; the full Fineract integration suite was not run; Cucumber
  only for S2 (146 scenarios); the full Jest suite for web-app.
- **S5 base mistake:** upstream PR #4443 builds on two later PRs (#4431, #4442) not in base 090df3ab, so upstream's
  S5 specs do not compile on that base. The harness picked the base; it is not a kit fault.

## Stage 1: install and context creation

| | Fineract | web-app |
| --- | --- | --- |
| Questions asked | 12 | 26 |
| AGENTS.md | Merged with the existing human file, 131 lines | Replaced, 79 lines |
| Rule files | 3 | 4 |
| Pages | architecture, known-traps, 2 pattern pages | architecture, known-traps, 3 pattern pages, design-system |
| `check` | 0 errors | 0 errors |
| readiness | 9 → 19 / 100 | 14 → 19 / 100 |
| Tokens / agent-minutes | 341k / 14.9 | 352k / 16.6 |

Went well: a usable map in about 15 minutes per repo; pattern pages named real files and were used by every story;
known-traps caught Fineract's Docker-dependent code generation and web-app's 13 translation files.

Gaps: no rule for an existing AGENTS.md; ctx-context's guard refused `conventions.json` even after approval; installed
conventions assumed one tracker's style; web-app's `.gitignore` silently hid `docs/context/`; `next` suggested
database pages for a repo without one; readiness ignored `.agents/skills`; `status` mislabelled the tool; kit files
failed the repo's Prettier check; `--help` missed `find` and `conventions`; two setup questions repeated each other;
no repo type for a standalone SPA; readiness of 19/100 after a full context run needs calibrating.

Diffs: [diffs/fineract-context.diff](diffs/fineract-context.diff), [diffs/webapp-context.diff](diffs/webapp-context.diff).

## Stage 2: the five stories

**S1 FINERACT-3404 (bug).** No questions needed. A failing test showed the NPE in `isOverlapped`; fix:
`if (o1.getMaximumAgeDays() == null) return true;`. 7 new tests. Review found nothing blocking. Same file as
upstream; upstream test 5/5 with no change. 495k tokens, 23 min.

**S2 FINERACT-3394 (bug).** 15 + 4 questions, many repeating the ticket. Fix: the lock-in date applies only to
purchases; every redemption on or before the redeem date is subtracted (same rule as upstream). New serializer test and
Cucumber 146 scenarios pass. ctx-security found a real, older, medium issue (future-dated redemptions skip the
lock-in) and correctly kept it out of scope. Upstream test 4/4. 501k tokens, 23 min.

**S3 FINERACT-3242 (security story).** 12 + 14 questions. Fix: both import handlers use `PlatformSecurityContext`, a new
`rejectUnauthorizedRows` overload, and a permission rule in `ApiAuthorizationRules` (upstream did not add the rule).
256 bulk-import tests pass. The agent reported a separate re-upload bug without fixing it, and corrected its own wrong
claim from phase A. Upstream's tests use `NO_AUTHORITY_TO_CREATE_CALENDARS`; the agent used `..._MEETINGS` (the
person's choice): with the name aliased, upstream 10/10. 712k tokens, 34 min.

**S4 WEB-1562 (bug).** 4 + 5 questions. Fix nearly identical to upstream (`getCenterCommandTemplate`, `case 'Close'`,
`centersActionData`). Full Jest suite 8001/8001. ctx-learn proposed a specific rule file for action screens. Upstream
specs 2/2 with no change. 513k tokens, 34 min.

**S5 WEB-1598 (UI story).** 27 + 18 questions, too many. ctx-plan-reviewer found a **real blocker** before any code
(the plan's claim about `distinctUntilChanged` in Loans was wrong); the plan was fixed, then built tests-first. 1596
tests pass. Review found four more issues, all fixed (a repeat bug, Enter on spaces, `aria-live`, a famous person's
name in test data). Same 7 production files as upstream; upstream's aliased search-text spec 3/4 (the difference is
trimming, which the person chose). 805k tokens, 36 min.

## Scorecard

| Story | Same prod files as upstream | Upstream tests on kit code | Own tests | Real findings by review | Tokens | Agent-min |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | Yes (1/1) | 5/5 | 7 new | none | 495k | 23 |
| S2 | Yes (1/1) | 4/4 | 1 new + 146 cucumber | 1 older security issue | 501k | 23 |
| S3 | Yes (3/3) + 1 | 10/10 after name alias | 256 module | 1 separate bug | 712k | 34 |
| S4 | Yes (3/3) | 2/2 | 8001 full suite | none | 513k | 34 |
| S5 | Yes (7/7) | 3/4 after alias (trim choice) | 1596 | plan blocker + 4 | 805k | 36 |
| Context (2 repos) | | | | | 693k | 32 |
| **Total** | | | | | **~3.72M** | **~181** |

## Kit gaps found in the stories

Gaps that matter for the next version:

1. **Too many questions** (S5 45, S3 26), many repeating the ticket: ctx-grill needs a budget.
2. **Review agents disagree on format:** ctx-reviewer and ctx-pr-review use different severity scales and tables.
3. **ctx-security cannot write its report** (no Write tool), names a page that does not exist, ignores SECURITY.md.
4. **ctx-plan-reviewer earned its place:** it caught the only blocker of the run.
5. **The research helper was never needed:** plain search was enough.
6. **Conventions assumed one tracker:** branch, title and hotfix rules need a tracker-neutral default.

Smaller gaps: "ask once" in ctx-bug-start conflicts with `questions: popup`; `conventions name` cuts slugs mid-word;
`find` ranks translation keys first and drops hyphenated words; `pages-for` named no page for most files and exits 2
on no match; post-edit and stop print nothing; reviewers assume committed work; resume does not fit the bug path; bug
fixes have no acceptance checks for ctx-story-finish; no "related tests only" option; skills not registered for the
Skill tool when agents are loaded this way; TDD mode has no defined place for the story pack; ctx-plan-reviewer needs
Bash for `pages-for`; Fineract's formatter wraps comments below checkstyle's limit.

## Files here

- [tickets/](tickets/): the ticket text each agent was given.
- [diffs/](diffs/): per story, the agent's diff against the base and the upstream PR's diff; the two context commits.
  The diffs contain code from Apache Fineract and Mifos web-app (Apache License 2.0).
- The raw agent logs (about 8 MB, with environment details of the test container) are not published.
