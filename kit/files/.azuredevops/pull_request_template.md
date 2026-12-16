## Story
<!-- Work item link (e.g. AB#48213) and one-line summary. Title: <prefix>: <id> <what changed>, e.g.
     feat: 48213 Export reports to Excel (feat, hotfix, fix, maint; see .ai-kit/conventions.json).
     Promotion between sprint and release branches: promote: feature_20 to release_20 -->

## What changed
<!-- Grouped by area. ctx-story (step 7) drafts this text. -->

## Plan and checks
- Acceptance checks: <!-- AC1 ... each with the test that covers it, or why it is manual -->
- Assumptions: <!-- what the agent decided without asking; a reviewer can correct them -->
- Review: <!-- "No review: not a sensitive change", or the ctx-reviewer / ctx-security findings and what was done -->
- OpenSpec change (only with openspec: on): `openspec/changes/<change-id>/`

## AI context (same-PR rule)
- Context read: <!-- the context files the agent opened, from its plan -->
- Context impact: <!-- a page this change makes untrue (flow step, contract, platform rule, a page pages-for listed), or "none" -->
- [ ] No context change needed
- [ ] The context files are updated in this PR
- [ ] `node .ai-kit/context-tools.cjs check` shows no errors (the pull request check runs it too)

## Testing
<!-- How it was tested: related tests while building, the full test command once at the end -->

<!-- Reviewers: tag comments where an AI agent got something wrong with #agent-miss -->
