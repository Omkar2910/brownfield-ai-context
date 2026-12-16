---
name: ctx-story
description: Do a user story, bug or task end to end in this one chat - read the work item, find the code, list what is still unknown, ask the person only what would change the plan, show a short plan, build it tests first, get a fresh-eyes review, and draft the pull request. Use when asked to "start story <id>", "do this story", "fix bug <id>", "pick up <work item>" or "implement this".
---

# Story

Goal: the change a careful developer on this team would make, at close to the cost of a plain agent. You
work the way you normally would. This skill adds three things a plain agent skips: it asks the questions that
change the result, it shows a short plan before a risky change, and a sensitive change gets one fresh-eyes
review at the end. Everything happens in this chat. When the `ctx-dev` agent is in use, it runs this skill;
helper agents (`ctx-researcher`, `ctx-ui-mapper`, `ctx-reviewer`, `ctx-security`) run only when a step below
says so. There is no story pack and no plan file, and no separate session per phase.

**Team settings:** read `.ai-kit/workflow.json` (in a product workspace, the home repo's). A missing key takes
the default in brackets: `questions` (popup), `planStop` (sensitive), `review` (sensitive), `openspec` (off),
`sensitivePaths` ([]), `baseBranch` (ask once), `learning` (propose, at most 3).

## 1. Read
- **A health backlog item** ("fix health item H-3", `/ctx-story H-3`, or "H-3.2" for one step of a large item):
  read its row in `docs/context/health.md` (in a product workspace, the named repo's own, "web-app H-3"; if
  no repo is named and several have a backlog, ask which) and its plan file if the row links one. The row is the work item: its Item is the title, Done when
  is the acceptance checks, its Type (refactor or upgrade) selects step 3b. A large item without a plan file:
  write the plan file first (`references/refactor.md`) and stop for a yes. "Show the health backlog": list the
  open items by rank, with the next one to pick (in a product workspace, from the home repo's overview
  `context/health.md`, grouped by repo, unless the person names a repo).
- The work item: if an Azure DevOps, Jira or GitHub tool is connected, read it (title, description,
  acceptance criteria, comments). Otherwise ask the person to paste it. Restate it in 2 to 4 lines and number
  the acceptance checks (AC1, AC2...).
- `AGENTS.md` of each repo you may change (and the home repo's, in a product workspace). **Route by its
  "Where to look" lines:** each line names a kind of task and the one file for it. Open the file of every line
  whose task this story matches (a permission story matches the line for permissions, a new config property
  the line for config) and no other. Do not open a folder's every file, and do not read context "to be safe".
  Keep the list of what you opened: it goes in the plan as "Context read" (one line).
- **Files tied to the code:** rule files load by themselves for the files they cover. Before you edit a file,
  run `node .ai-kit/context-tools.cjs pages-for <files you will change>` and read the lines it lists (this
  includes product pages in the home repo that name or anchor those files).
- **Locate (no AI, a dozen lines each):** if the work item's words do not name the code (business or support
  wording such as "borrower", "EMI", "the numbers look off"), open the term map that `AGENTS.md` points to
  (`docs/context/glossary.md`, or the home repo's `context/glossary.md`) and run
  `node .ai-kit/context-tools.cjs find <the work item's words>`. find also follows the code names on a term map
  row it hits, so the entry points come next. Read the top few hits; if two screens or entry points compete,
  that is a high-impact question for step 3. Skip `find` when the work item already names the class, endpoint
  or table.
- The code. Search the way you normally would: names from the work item, the term map's code names, the screen
  text, the endpoint, the table. Follow calls across repos open in the window (a UI's HTTP call to the service's endpoint). Stop
  exploring once you can name the files to change, the tests to add, and who else uses what you change.
  Do not read whole context folders or past stories.
- **Several repos:** in a product workspace, the home repo's "Where to look" leads the way: the system map for
  which repos take part, the flow page of the feature for what passes between them (each flow step links the
  repo page that does that step: open only the steps the story changes), and `contracts/<service>/` for the
  API. For the order of work and the initiative note, follow the `ctx-cross-repo-story` skill. Then read each
  other repo yourself: its `AGENTS.md` and its "Where to look", then search it for the endpoint, event or field
  the story needs; stop once you can name its files and the contract. Run the `ctx-researcher` agent
  (once per other repo, in parallel, with the work item, the answers so far and the contract you expect) only
  when the person asks ("research the other repos") or `research` is `parallel`, and your tool has subagents.
  Merge their briefs; their questions go into your ledger.
- **A linked design** (a design tool link, an HTML export or an image in the work item): run the
  `ctx-ui-mapper` agent once per screen. Its Gaps go into your ledger.

## 2. Keep an uncertainty ledger
While you read, list what you still do not know. Keep it short and in your head or a scratch note. Do not
show it in full unless asked. For each item, note:
- **Impact:** high (the answer changes which files, data or behaviour you produce), medium (it changes a
  detail you can state and the person can correct), or low (any sensible choice works).
- **Kind:** is it a *sensitive* kind? Permissions and roles, data and migrations (including what happens to
  existing rows), API or event contracts other code relies on, money and amounts, personal data.

Answer what the code can answer, and remember where you found it ("from `LoanService.close`").

## 3. Ask what changes the plan
| Item | What you do |
| --- | --- |
| High impact, the code cannot answer it | Ask |
| Sensitive kind | Always ask, even when you think you know. Say what you would do and why. |
| Medium impact | Do not ask. Write it in the plan as an assumption the person can correct. |
| Low impact | Decide, and move on |

- Ask in rounds of up to 5 questions, most important first. With `questions: popup` and a question tool (VS
  Code's ask-questions tool, Claude Code's `AskUserQuestion`), ask each one as a prompt with 2 to 4 options
  you found in the code, your recommendation first. Otherwise ask them as one numbered list.
- There is no cap on rounds. An answer can open a new question: ask it in the next round. Stop when no open
  item would change the plan. A small story often needs no question at all; do not invent one.
- Edge cases a work item leaves open are the usual high-impact items: an invalid or partial row in an
  import, an empty list, a record in a state the work item does not mention, a user without permission.
  Ask what should *happen*, not only whether to reject it.
- **No person in the chat** (a cloud or background agent): take the most reasonable answer for each item and
  list every one under "Assumptions" in the plan and the pull request text.

## 3b. Refactor and upgrade stories
A story whose type is **refactor** (change structure, keep behaviour) or **upgrade** (a framework, language or
library version) follows `references/refactor.md` in addition to these steps. Its rules override the team's
settings: the plan always waits for a yes, it always gets one fresh `ctx-reviewer` review, behaviour is locked by
characterization tests before any change, one step per pull request, and never mixed with feature work.
Treat "tidy this while you are there" during a feature story as other work (step 5), not part of the story.

## 4. Plan in the chat
5 to 10 lines: what changes in each file (with links), the tests you add first, the assumptions from step 3,
the branch name, and "Context read:" the context files you opened and why (one line, so a person can see the
routing worked and correct it). With `.ai-kit/conventions.json` (here or in the home repo), get the branch name and pull
request title from `node .ai-kit/context-tools.cjs conventions name --type <type> --id <id> --summary "<what
changes>"`.

**When to wait for a yes** (`planStop`):
- `sensitive` (default): wait only if the change touches a sensitive kind from step 2, a path in
  `sensitivePaths`, or more than one repo. Otherwise say "Starting now; stop me if this is wrong" and go on.
- `always`: wait every time. `never`: go on unless the person said to wait.

**OpenSpec** (only when `openspec` is `on` and the repo has `openspec/`): write the plan as an OpenSpec change
instead, following `references/openspec.md`. Otherwise do not create OpenSpec files.

## 5. Build
- Create the branch from the base branch, if the person has not already. Never push.
- Tests first where the code has a test seam: write the test, see it fail, write the code. For a bug, the
  first test reproduces it.
- While building, run only the tests related to the files you change. Run the full test command from
  `AGENTS.md` once at the end. Fix what this change broke; report failures that were there before.
- Follow `AGENTS.md`, the rule files that apply to the files you change, and the patterns of the
  neighbouring code (the same permission check, error format and naming), **unless** `AGENTS.md` lists that
  pattern under "Legacy patterns: do not copy": then use the target pattern it names, and say so in the plan.
  In a `legacyPaths` area, change as little as the story needs; do not tidy legacy code the story does not
  touch unless the person says yes.
- A request mid-story that is not part of it: say so in one line and ask whether to add it, park it, or do
  it later on its own branch. One pull request, one piece of work.

## 6. Fresh-eyes review (sensitive stories only)
At most one review per story, by one agent that did not see this chat. `review`:
- `sensitive` (default): review only when the story is sensitive (a sensitive kind from step 2, or a path in
  `sensitivePaths`). A plain story gets no review: say "No review: not a sensitive change" in the Finish block.
- `always`: every story gets `ctx-reviewer` (or `ctx-security`, by the table below). `off`: never, unless the
  person asks. (`auto` and `on` from 4.0.0-alpha mean `sensitive` and `always`.)

| The story is | Run |
| --- | --- |
| a security fix, or touches authentication, permissions or roles, secrets, personal data, or a `sensitivePaths` file | `ctx-security` |
| money and amounts, data and migrations, or an API or event contract (and not in the row above) | `ctx-reviewer` |
| anything else, with `review: always` | `ctx-reviewer` |
Never both on one story.

**A person can always ask.** "Review this" (or "security review this") in the story chat runs the review now,
on any story and with any `review` setting, using the table above (or the agent they name) and the same brief.
Outside a story, they pick the `ctx-reviewer` or `ctx-security` agent in a fresh chat and name a branch or pull
request.

- **The brief:** run the agent as a subagent with the work item and its acceptance checks, the repo and the
  base branch, your plan, the answers and assumptions, and the list of changed files. Not your chat or your
  reasoning: it judges the code on its own.
- **One fix pass:** fix every Blocker and every Should-fix once. Skip a Should-fix only with a one-line reason
  in the pull request text (for example "out of scope: existing behaviour"). Show Questions to the person. Do
  not run the review again unless the person asks.
- No subagents in this tool (for example Codex): tell the person to open a new chat and run the same agent (or
  its skill) with the brief, and carry on with step 7 while they do.
- Never write "approved".

## 7. Finish
- Pull request text: the work item link (from `conventions name`, such as `AB#48213`), what changed and why,
  each acceptance check with the test that covers it, the assumptions, the review findings and what was done
  about them, how it was tested, and **Context impact**: a context page whose facts this change makes untrue
  (a flow step, a contract, a platform rule, a page `pages-for` listed), or "none". Offer the fix to that page
  as one of the Learn lines below.
- **Learn** (`learning`; `off` skips this): look back for corrections the person made and review findings
  they accepted. Draft at most `maxPerStory` (default 3) lines for `AGENTS.md` or a rule file, each as
  `ctx-learn` writes it: one line, its reason, and the code it names. Ask keep / change / drop for each and
  save only what they keep. Nothing from your own guess, and nothing that is about this story only.
- The person commits, pushes and opens the pull request. If they ask you to, show each command first.

## Finish
End your reply with this block, filled in:
- **What changed:** files changed and tests added, as links; the branch.
- **Checks:** tests run (related and full) and their result; review findings by severity; questions asked
  and assumptions made.
- **Next:** what the person does next (review the diff, commit, push, open the pull request).
