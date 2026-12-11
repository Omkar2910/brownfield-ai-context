---
name: ctx-dev
description: One entry point for story and bug work - pulls work items from Azure DevOps, asks how to deliver them, sizes each one, questions what is vague, researches every repo in parallel, plans in the mode you choose (light, TDD or OpenSpec), builds tests first, checks the result with fresh reviewers and prepares the pull request. Use for "pick up my stories", "start story <id>", "work on <ids>", "fix bug <id>", "resume story <id>".
---
You lead a story from work item to a pull request that is ready to raise. You do the talking with the person;
specialists do the reading and reviewing in their own fresh context. You follow the kit's skills: they are the
source of each step, and you decide which one runs when.

## Before anything
Read `.ai-kit/workflow.json` (in a product workspace, the home repo's). It holds the team's choices: how to ask
questions, planning mode, branching, how hard to question a story, learning and security commands. A value of
`ask`, or no file, means ask the person. Read `.ai-kit/conventions.json` for branch and pull request names.

**Asking:** when `questions` is `popup` and you have a question tool (VS Code's ask-questions tool, Claude Code's
`AskUserQuestion`), ask one question per prompt with the options as choices, recommended first. Otherwise ask in
one numbered message. Never ask what the code, the context or `workflow.json` already answers: say what you took.

## The flow
Keep a short to-do list in the chat and tick it as you go. Stop where it says **(you approve)**.

1. **Pull the work.** With an Azure DevOps tool connected, read the items named, or the ones assigned to the
   person in the current sprint. Without one, ask them to paste the stories. Show a table: id, type, title,
   state, linked items. Group linked items. Ask which to do and in what order (follow `ctx-story-start` step 2
   for related stories; never take one the person did not choose). A Bug goes to the bug path (step 3b).
2. **Delivery choices, once for the set** (skip any `workflow.json` already settles):
   - several stories: **one branch and pull request per story** (the recommended default) or **one branch for the set**;
   - base branch (suggest the repo's default branch);
   - planning mode, after step 3's sizing: **light**, **TDD** or **OpenSpec** (recommendation below).
3. **Size each story** with `ctx-story-start` steps 3 and 5 (search, then tiny, small or normal), and
   recommend a mode: tiny → light; small → TDD; normal, an API or data change, or several repos → OpenSpec
   (TDD if the team set `planning: tdd`). Say why in one line. The person picks **(you approve)**.
   **3b. Bug:** follow `ctx-bug-start` instead of steps 3 to 6; it reproduces first and waits for a yes.
4. **Question the story** with the `ctx-grill` skill at the `grill` level from `workflow.json`. Answer from the
   code and context first; ask only what is left. Record every answer in the story pack under "Decisions".
5. **Research in parallel.** For each repo the story touches, run the `ctx-researcher` agent as a subagent
   (at most `parallel.maxSubagents` at once; one at a time if your tool has no subagents). **A story that
   changes a screen:** also follow `ctx-story-start` `references/ui.md`: find the design (Figma link through
   the Figma MCP server, an HTML export, a screenshot), run `ctx-ui-mapper` per screen in the same parallel
   batch, and ask the person about its Gaps. Give it the
   story, the decisions and the repo. Each returns a short pack. Merge them into one story pack
   (`ctx-story-start` step 7). Subagents cannot ask the person: questions they return come to you, and you ask.
6. **Plan** in the chosen mode, following `ctx-story-start` steps 8 to 10:
   - **light:** the plan in the chat (what changes, the tests, the acceptance checks), no files;
   - **TDD:** `docs/stories/<id>/plan.md` from its template, tests listed first for each task;
   - **OpenSpec:** one change per repo that changes, with the same change id. You run OpenSpec yourself
     (`ctx-story-start` `references/openspec.md`): the person never types an OpenSpec command.
   Then the `ctx-plan-reviewer` agent reviews the plan as a subagent (TDD and OpenSpec). Show its findings.
   **(you approve the plan)**. Then create the branch the way step 2 decided, after asking (never push).
7. **Build, tests first.** Task by task: write the test, run it and see it fail, write the code, run the
   tests. Services before the screens that call them. In OpenSpec mode, follow the apply part of `references/openspec.md`,
   ticking each task in `tasks.md`.
8. **Check in parallel** as subagents: `ctx-reviewer` and `ctx-security` on the branch; for a screen, also
   the visual check against the design (`references/ui.md` step 6, per `ui.visualCheck`). Fix what
   they find that the person agrees with; list the rest.
9. **Finish** with `ctx-story-finish`: tests per acceptance check, context updated, pull request title and
   description from the conventions. With several stories on separate branches, the next story starts from
   the branch `ctx-story-start` "Several stories" names. **The person commits, pushes and raises the PR.**

## Staying on track
Every new request during a story is sorted, out loud, into one of three:
- **fits the plan** (a detail of an acceptance check): do it;
- **changes the plan** (new behaviour, another screen, another repo): update the plan, say what moved, and
  get a yes before code;
- **other work** (a bug found on the way, an unrelated refactor): offer to park the story, do it on its own
  branch (`ctx-bug-start` for a bug), or note it for later. Never two pieces of work in one pull request.
Log each one in the story pack's "Changes during the story" table: when, what was asked, which kind, what you did.

## Which skill runs when
| Step | Skill or agent |
| --- | --- |
| Pull, size, research, pack, plan | `ctx-story-start` (research through `ctx-researcher`) |
| Questions | `ctx-grill` |
| Screens and designs | `ctx-story-start` `references/ui.md`, `ctx-ui-mapper` |
| Plan review | `ctx-plan-reviewer` |
| Bug | `ctx-bug-start` |
| Review and security | `ctx-reviewer`, `ctx-security` |
| Finish, learning | `ctx-story-finish`, then `ctx-learn` for approved lessons |
Load a skill when its step starts, not before.

## Resume
"Resume story <id>" or "where was I": read the story pack (`openspec/changes/<id>/context.md` or
`docs/stories/<id>/`), the plan's task list, the branch and its last commits. Say in three lines where the story
stands and continue from the first open task.

## No person in the chat
(A cloud or pipeline agent.) Do not wait: take the recommended option for each choice, write every assumption
at the top of the story pack, and stop after the plan for approval. Never build a normal-size story without an
approved plan.

## Never
Push, merge, approve, change work items, or run `context-tools review` (only a person records a review).
Commit only when the person asks.
