---
name: ctx-pr-review
description: Review a branch or pull request against this repo's own context - its rules, the pages for the changed files, the names and data checks, a test for each change in behaviour, the naming convention, security and data rules, and the contracts with other repos and services you do not own. Reports findings with where each comes from; never approves, merges, pushes or posts. Use for "review my changes", "review PR <id>", "check this branch before I raise the PR".
---

# Pull request review

Goal: the findings a reviewer who knows this repo's rules would raise, each tied to the rule, page or test
it comes from, so the author can act on it and the human reviewer can trust it. A person still approves.

**Fresh eyes.** The chat that wrote the code is a poor reviewer of it. Run this in a new chat (or ask a
colleague to), on the branch.

## Steps
1. **What to review.** Your branch against its target (ask which: for example `origin/develop`), or a
   colleague's pull request: fetch and switch to its branch locally (`git fetch`, `git switch <branch>`), or
   the diff they give you. List the changed files: `git diff --stat <base>...HEAD`, plus uncommitted work on
   your own branch (`git diff --stat <base>` and untracked files from `git status`): it is reviewed too.
2. **What it was meant to do.** The work item, and the plan if there is one (`openspec/changes/<id>/` or
   `docs/stories/<id>/plan.md`): its acceptance checks are what you review against. Without them, ask the
   author for the intent in one line.
3. **The rules for these files.** `AGENTS.md`; the rule files whose paths match the changed files;
   `node .ai-kit/context-tools.cjs pages-for <changed files>` (in a product workspace, the home repo's copy
   with `--repo <repo>`), which names this repo's pages, the product flows, and the packs of services you do
   not own that this repo calls; the organisation rules (`org/` rule files) and the platform pages.
4. **Run the checks.** `node .ai-kit/context-tools.cjs check --base <base>` (names the change removes that
   pages still mention, schema ownership, migrations without a new export, branch naming), the test command
   from `AGENTS.md` (or say it was not run), and `conventions check-title "<pull request title>"`.
5. **Review, in this order.** For each finding, note the file and line and where the rule comes from.
   - **Does it do what was asked?** Each acceptance check is met, and each change in behaviour has a test
     that would fail without it.
   - **Rules:** every rule from step 3 that applies to these files; quote it.
   - **Data:** a migration changes a schema this repo owns (else agree it with the owner); the schema export
     and table pages are updated; nothing is lost on existing rows; the entity mapping matches.
   - **Contracts:** a changed endpoint, field, error code or event: who calls or listens (`catalog.json`,
     the product flow), the API contract file updated, the product flow updated in a home-repo pull request.
   - **Services you do not own:** the pack's rules are kept (permissions, what to do when it fails, limits).
   - **Security:** permission checks, input validation, secrets, personal data in logs.
   - **UI** (a changed screen): only components and tokens from `docs/context/design-system.md` (no hex or
     stray pixel values, no new icon package, no hard-coded text); every state tested (loading, empty, error,
     no permission); new i18n keys present; accessibility rules from that page; the UI spec's gaps were
     answered, not guessed.
   - **Context:** pages that name the changed code are updated or still true; an area that needed a lot of
     tracing and has no page.
   - **Hygiene:** error format and logging per the platform rules, dead code, unrelated changes mixed in.
6. **Report** as a table, most important first, then what you did not check:

   | # | Severity | Where | Finding | Source | Suggested change |
   | --- | --- | --- | --- | --- | --- |
   | 1 | Blocker | `OrderService.java:42` | Allows the cancel when ciam-service times out | ciam-service pack: "on a timeout, deny" | Treat a timeout as a denial |

   Severities: **Blocker** (breaks a rule, a contract, a test or an acceptance check), **Should fix**,
   **Question** (intent unclear), **Note**. Source: the rule, page, check, test or tool. The `ctx-reviewer` and
   `ctx-security` agents use the same table, so their findings merge into one. "Not checked": tests not run, repos not open, pages missing. Never write "approved": approval is
   a person's decision.
7. **Hand over.** Offer the findings as pull request comments for the author or reviewer to post; do not post
   them. Fix only what the author picks, in the author's chat.

A finding that keeps coming back across reviews is missing knowledge: suggest the `ctx-learn` line that
would stop it.

## Finish
End your reply with:
- **Reviewed:** branch, base, files, and what it was reviewed against (plan, work item, pages).
- **Findings:** the count per severity.
- **Next:** the author fixes the Blocker findings; a person reviews and approves the pull request.
