---
name: ctx-story-start
description: Start any piece of work - a story, bug, security fix, performance fix or refactor. Reads the work item, finds what it touches in every repo open in the window with one search, sizes it, asks only what the code cannot answer, gathers only the context it needs, shows the pack in the chat, plans in the mode the size calls for (light, TDD or OpenSpec) and gets a fresh-eyes review of the plan before any code. Offers the related stories too, each with its own branch and pull request. Use when asked to "start story <ID>", "fix bug <ID>", "plan this story", "do these stories together", "pick up <work item>" or "plan this with OpenSpec".
---

# Story start

Goal: give the planning step exactly the context this story needs, in every repo it touches, and
nothing global. The user reads the result in the chat; files are only a copy for the next steps.

**No person in the chat** (a cloud or background agent working from an assigned work item): do not wait
for answers. Take the most reasonable reading, write every assumption and open question at the top of
`context.md`, stop after the plan (step 9) and hand the plan back for approval. Never start code on a
normal-size story without an approved plan.

**Team choices:** read `.ai-kit/workflow.json` (in a product workspace, the home repo's) for how to ask
questions, the question budget, the planning mode, plan review and branching for several stories. A missing key
takes the default in its note; `ask`: ask the person.

**Work type:** feature, bug, security fix, performance or refactor. Decide it in step 2 and read only that
type's section of `references/work-types.md`: it changes what you look for, what the plan holds and what the
finish shows. A bug follows the same steps with a reproduction and a root cause in place of a full plan. With `questions: popup` and a question tool (VS Code's ask-questions tool, Claude Code's
`AskUserQuestion`), ask each question as its own prompt with options, recommended first.
The `ctx-dev` agent runs this skill for you; typing `/ctx-story-start` works too.

## Steps
1. **See what is open, and what the user asked for.** List the repos in this window (each workspace
   folder that is a git repo; a window can hold one UI and several services). For each, note in one
   line: has `openspec/`? has `graphify-out/graph.json`? A folder with `catalog.json` and
   `scripts/hub.mjs` is the product context hub: note it, it is not a repo to change.
   **Scope from the prompt:** if the user named repos ("in report-service and report-ui"), search only
   those plus what they directly call. If they said they are not sure, or named none, search every
   repo in the window. Never ask for scope up front; ask only in step 5 if the search leaves it unclear.
2. **Get the story.** If an Azure DevOps or Jira tool is connected, read the work item (title,
   description, acceptance criteria, linked items). Otherwise ask the user to paste it.
   Restate it in 3–5 lines and list acceptance criteria as numbered checks (AC1, AC2…).
   **Related stories.** If the work item has **Related** links to other stories (user stories or backlog
   items; leave out ones that are closed, done or removed), show them in one short table: id, title, state,
   assigned to, and in one line what each changes. Then ask: **just this story** (the default, and the usual
   case), **all of them**, or **pick**. Never take a related story on your own, and do not search, plan or
   create anything for one until the user has chosen it.
   A related story already in progress or assigned to someone else is shown but not offered unless the user
   says so. With no person in the chat, take just the named story and list the others in the pack. Without a
   work item tool you cannot see links: if the user names several ids or pastes several stories, treat them
   the same way. More than one story chosen: follow "Several stories" below.
   Decide the work type here (see "Work type" above). Do not ask questions yet: search first (steps 3 to 5),
   so the code and the context answer what they can.
3. **Find what it touches, in every repo.** Search each repo the story could involve, not just the
   first one that answers.
   - **Repos with a code map:** run the map's command line against that repo's own map, so the answer
     is never from the wrong repo:
     `graphify query "<story topic>" --budget 1000 --graph <repo>/graphify-out/graph.json`
     then, for each class you expect to change,
     `graphify affected "<ClassName>" --graph <repo>/graphify-out/graph.json`
     (it lists callers, references and subclasses; if a name is ambiguous, repeat with the full id it
     lists). With a single repo open, the graphify MCP tools (`query_graph`, `get_neighbors`) work too.
     If the map's report says it is older than HEAD, run `graphify update <repo>` first (a few seconds).
     At most two queries per repo; stop when you have the files.
   - **Repos without one:** search for the endpoints, components, services and tables involved.
   - **Across repos:** match the UI's HTTP calls to the service's endpoints (path and method) to confirm
     which service each UI change depends on.
   - **Connections outside the window:** note outgoing calls from a repo you will change to a service
     that is not open (base URLs in config, HTTP or Feign clients, module federation remotes). If the
     product hub is open, run `node <hub>/scripts/hub.mjs impact <repo>` for each repo you will change:
     it lists the repos that call or load it, including ones that are not open.
   Keep 3–8 files per repo that matter, and the dependents that may need tests.
   - **A screen changes:** follow `references/ui.md` (read it only for UI stories): find the design, map it
     with `ctx-ui-mapper`, and add its UI spec to the pack.
4. **Collect relevant knowledge only,** from each repo that changes. Start with one command per repo,
   passing every file you kept in step 3:
   `node .ai-kit/context-tools.cjs pages-for <file> <file> ...`
   (in a product workspace, run the home repo's copy with `--repo <repo>`). It prints, for each file, the
   context lines anchored to it and the pages they are on, in that repo and in the home repo (flows across
   repos, platform rules). Those lines are the knowledge the people who know the code wrote about exactly
   these files, including what the code cannot show: an event name another service listens for, a call that
   must happen, what a status value means.
   - Read every page `pages-for` names, once. A flow page it names is required reading even if its title
     does not sound like the story.
   - Then add only what anchors cannot reach: specs in `openspec/specs/` for the domains touched (if any),
     the rule files that apply to those files, the table pages in `docs/context/data/tables/` for the tables
     the story reads or changes, and the API definitions it changes or calls.
   - Services the repo calls but does not own: for each one in its `"calls"` (`catalog.json`, `"external"`)
     or in a `context/external/<name>/` folder, read the pack's `README.md`, its pages for the endpoints the
     story uses, and `our-usage.md`. Its rules (permissions, failure handling, limits) bind the plan; the
     plan names the pack version it relied on. No pack for a service the story calls: say so, and offer
     `/ctx-external create <name>` before planning.
   - **No page covers an area the story changes** (nothing from `pages-for`, nothing in the index): say so in
     the pack ("No page covers <area>: planned from the code. /ctx-story-finish will offer to write one from
     what this story verifies."), and read the code more carefully there.
   - If `pages-for` names nothing for a part of the story, look in the index in AGENTS.md (and the home
     repo's AGENTS.md) for that topic and read only the page it points to.
   - Do not list or read whole context folders (`docs/context/`, the home repo's `context/`): a large product
     has dozens of pages, most unrelated, and reading them costs time and attention. Do not read
     `openspec/changes/archive/` or `docs/stories/` unless the user asks about past stories.
   The story pack lists what you read and why (named by `pages-for`, or by the index), so later steps use
   the pack instead of reading the pages again.
5. **Size it and order it.** Say which path you recommend; the user decides.
   - **Tiny** (one or two files in one repo, no API, data or permission change): no change folder.
     Failing test that shows the problem, fix, run the tests, then `/ctx-story-finish`.
   - **Small** (one repo, one layer or a small slice): one OpenSpec change (or one `plan.md`).
   - **Normal** (several layers, an API or data change, or more than one repo): one OpenSpec change
     **in each repo that changes**, all with the same change id.
   **Planning mode** follows the size (`planning: auto`, the default): **light** for tiny (plan in the chat,
   failing test, fix), **TDD** for small (`plan.md` from `references/plan.template.md` with each task's test
   first), **OpenSpec** for normal (an API or data change, several layers or several repos). A team setting of
   `light`, `tdd` or `openspec` wins; `ask` asks. Say the mode and the reason in one line, for example "one
   service method and its test: TDD"; do not ask unless the person wants another. They can always switch.
   Order the repos producers first: database and services before the UIs that call them. Put every repo
   in one of three groups: **changes**, **read only** (needed for a contract or an example, gets no
   change folder), **connected but not open** (calls or is called by a repo that changes).
   **Ask one question only when it is unclear:** the story matches code in more than one candidate repo,
   a repo you will change has a consumer or provider that is not open and the change touches that
   contract, or the user said they are not sure. Ask it with the groups in front of the user, e.g.
   "This changes report-service and report-ui. report-service is also called by admin-mfe, which isn't
   open, and the export endpoint is changing. Include admin-mfe (add it to the window), or is it
   unaffected?" Otherwise do not ask; carry on.
6. **Ask once.** Follow `ctx-grill`: answer from the code, the context and the work item first, then ask at
   most the `questionBudget` for this size (default 0 tiny, 2 small, 5 normal), most important first. What is
   still open (unclear rules, edge cases, data limits, permissions, which service owns a new field) goes in the
   pack as open questions, with who should answer.
7. **Show the pack in the chat** using `references/story-pack.template.md`. Always in the chat, whether
   or not OpenSpec is set up: it is what the user reads and clicks through. Link every file you name,
   with its path from the workspace, so it opens with one click. Keep it under ~150 lines.
8. **Save the change folders** (not for tiny stories).
   - Choose one change id for the whole story: lowercase kebab-case, the work item number first, then a
     verb (e.g. `48213-add-report-export`). Use the same id in every repo.
   - **Branch name**, if `.ai-kit/conventions.json` exists (here or in the home repo): work out the kind of
     work from the work item (its type, its "Found In" field for a Bug, a "Maintenance" tag; the field and
     tag names are in the file). Run `node .ai-kit/context-tools.cjs conventions type --work-item-type
     "<type>" --found-in "<value>" --tags "<tags>"`; if it says unknown, or you could not read the work
     item, ask the user once which kind it is. Then `conventions name --type <type> --id <id> --summary
     "<what changes>"` gives the branch name, the PR title and the work item link; use its change id too.
     If `createBranch` is `ask`, ask before creating the branch (`git switch -c <branch>`) in each repo that
     changes, from the branch the team starts work from. Never push. With `never`, show the name only.
   - For **each repo that changes and has `openspec/`**, in that repo's folder: run
     `openspec new change <change-id>` FIRST, then save `openspec/changes/<change-id>/context.md`: the full pack, with
     that repo's section first and the other repos' sections kept short, so a reviewer of this repo
     still sees the whole story and where the other half lives.
   - For a repo that changes but has **no `openspec/`**: say so plainly and ask whether to set it up now
     (`openspec init --tools github-copilot --no-copilot-cloud`; in a product workspace
     `openspec init --tools none`, because the home repo already has the OpenSpec commands) or plan that
     repo without OpenSpec (see step 9). Do not silently treat the whole story as
     "no OpenSpec" because one repo lacks it.
   - Then add one line to the chat per repo: the clickable path of each `context.md` you wrote.
9. **Hand over, one repo at a time, in the order from step 5.**
   - With OpenSpec, for each repo: **you run the OpenSpec steps yourself**, following
     `references/openspec.md` (read it only in OpenSpec mode). The person types no command. Plan the
     producer first; plan a consumer only after the producer's plan is approved, and point it at the
     producer's specs (and its `design.md`, if it has one) for the API instead of restating it. OpenSpec's
     own instructions decide the documents: `proposal.md`, the delta specs, `design.md` when the change
     needs one, and `tasks.md`. Run every `openspec` command inside the repo that changes (`cd <repo>`
     first), never in the home repo.
   - Without OpenSpec (small or normal story, in that repo): write one document,
     `docs/stories/<story-id>/plan.md`, from `references/plan.template.md`, and wait for approval before
     changing any code.
   - If the team has its own skill for a technical design or test scenarios in its house format, run it
     now, after the plan exists, and save its output next to the plan.
10. **Fresh-eyes review of the plan** (by default small and normal work; `review.plan` decides). Once the
   change's documents exist in a repo (or `plan.md` without OpenSpec), run the `ctx-reviewer` agent in **plan
   mode** before any code is written. It starts with no memory of this chat, so a plan that only makes sense to
   the person who wrote it gets caught. Run it as a subagent if your tool supports that (for example
   "run the ctx-reviewer agent in plan mode on change <change-id> in <repo>"); otherwise the user opens a new
   chat with that agent and gives it the mode and the change id. Show its table; the user decides what to
   change and approves the plan.

## Several stories
Each story keeps its own change id, plan, branch and pull request; only the search and the ordering are
shared.
- Run steps 3–5 once for all the chosen stories, so files that more than one story changes show up.
- **Order them:** a story another one builds on goes first (an endpoint before the screen that calls it, a
  column before the code that reads it); otherwise keep the order the user gave. Say which files more than
  one story changes: those merge in that order.
- Then steps 6–10 for each story, in that order: one pack, one change folder (or `plan.md`) and one plan
  review per story. Small stories can all be planned now; each is built, finished with `/ctx-story-finish`
  and raised as its own pull request before the next one starts.
- **Branching** (`branching` in `workflow.json`, or ask): **per-story** (the recommended default: one branch and pull
  request each, names from `.ai-kit/conventions.json`) or **one-branch** (the whole set on one branch and one
  pull request, named after the first story, every work item linked in the description). Recommend
  per-story when the stories could be released or reverted separately; one-branch when they only make sense
  together.
- Per-story: create only the first story's branch now. Each later branch is created when its turn comes: from
  the earlier story's branch if it needs that code before it is merged, otherwise from the usual base branch.
  One-branch: create it once; each story still gets its own plan and its own commits.
- Every pack in the set gets the "Story set" section from the template: the stories, the order, the shared
  files, and which ones are done.

## Staying on track
Later in the same chat, a request that is not part of this story (a bug found on the way, an unrelated fix
or refactor): say so in one line, and ask which the user wants: add it to the plan (it belongs to this
story), park the story (write in its `context.md` or `plan.md` where it stopped and what is next) and do the
other work on its own branch (a bug through these same steps, as work type bug), or note it for later. Never mix two pieces of work
in one pull request. A request that changes the plan (new behaviour, another screen or repo) updates the plan
first and needs a yes before code. Log every such request in the pack's "Changes during the story" table.

## Finish
End your reply with this block, filled in:
- **What changed:** the change folders and `context.md` files created, as links, per repo.
- **Checks:** the code map queries run per repo, and anything you could not find.
- **Next:** what happens next per repo, in order (for example "report-service: I write the OpenSpec change
  48213-add-report-export, then the plan review, then you approve").
