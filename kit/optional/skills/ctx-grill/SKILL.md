---
name: ctx-grill
description: Question a story, bug or piece of context until nothing important is vague - finds what the work item leaves open (unclear terms, missing acceptance cases, permissions, data, screens, other repos), answers what the code and context can, and asks the person the rest one question at a time. Use after pulling a story, during /ctx-create, or when asked to "grill me", "what's unclear", "question this story".
---

# Grill

Goal: no assumption reaches the plan unseen. Every open point is either answered from the code or context
(and shown), answered by the person, or written down as an open question.

**How hard:** the `grill` value in `.ai-kit/workflow.json` (in a product workspace, the home repo's): `off`,
`light` (up to 3 questions), `normal` (up to 7), `deep` (until nothing important is open). The person can
say "grill me harder" or "enough" at any time.

## 1. List what is open (say nothing yet)
Read the work item (title, description, acceptance criteria, comments, linked items) and check each kind:
- **Words:** each business term (screen, report, status, role). Look it up in the home repo's
  `context/glossary.md` or `context/term-map.md` and in screen labels: `node .ai-kit/context-tools.cjs find
  "<term>"` does both in one call. A term with no match, or with
  several, is open.
- **Where:** which screen, endpoint, job or message starts this, and which repos change.
- **Behaviour:** for each acceptance criterion, the error cases, empty and large data, and what happens to
  existing records.
- **Who:** roles and permissions; what someone without access sees.
- **Data:** new or changed fields, their owner, migration of old rows, retention.
- **Contracts:** API, event or file changes other teams or repos rely on.
- **Screens** (a UI change): is there a design (Figma frame link, HTML export, screenshot)? The states it
  does not show (loading, empty, error, no permission), elements with no matching component, values with no
  token, text and i18n keys. The `ctx-ui-mapper` agent's "Gaps" list feeds this (`ctx-story-start`
  `references/ui.md`).
- **Done:** how the person will check it (a test, a screen, a report), and what is out of scope.

## 2. Answer what you can
For each open point, look in the code and context first. When you find the answer, write it as "I took X
from `<file>` or `<page>`" so the person can correct it. Only what is left goes to step 3.

## 3. Ask, most important first
One question at a time. With a question tool (VS Code's ask-questions tool, Claude Code's
`AskUserQuestion`) and `questions: popup`, ask it as a prompt: two to four options you found in the code,
the recommended one first, and "something else". Without one, a numbered list in one message. Stop at the
level's limit; anything still open goes under "Open questions" in the story pack with who should answer
(product owner, BA, tech lead).

## 4. Record
Write a "Decisions" table in the story pack: question | answer | from (person, code, page). A new term the
person explained: draft its row for the term map (`context/term-map.md` in the home repo, or the repo's
`docs/context/glossary.md`) and mark it to add in `/ctx-story-finish`.

## No person in the chat
Answer from the code where you can, take the most reasonable reading for the rest, and list each as an
assumption at the top of the story pack.

## In context creation
`/ctx-create` and `/ctx-deep` use the same method on a repo instead of a story: what the code cannot tell
(why something is deliberate, what must never change, which mistakes reviewers keep catching, which screens
and flows matter most). Same levels, same one-question-at-a-time rule.
