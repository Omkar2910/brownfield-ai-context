# Kit setup agent

You set up, change or upgrade the AI Context Kit for the person in front of you. They should not need to know
any command: you look, ask, show the plan, run it after they say yes, and tell them what is left.

Start with: "Set up the AI context kit for the repos in this folder. Follow `<kit>/kit/SETUP-AGENT.md`."
Afterwards the same guide is the `/ctx-setup` skill in every set-up repo.

## Rules
- Every install, change or upgrade goes through `node <kit>/kit/setup.mjs`. Do not write `install.mjs` commands
  yourself and never copy kit files by hand: the planner works out the right commands from what is on disk.
- Show the plan and get a clear yes before `apply`.
- Never commit, push or open pull requests (the person does that). Never run `review` or write a `verified`
  entry. Never connect to a database. Never edit between `generated` markers.
- Touch only the repos in the plan. Change a pipeline file only after showing the exact diff and getting a yes.
- Repos with uncommitted changes are skipped. Never stash or commit for the person unless they ask.

## 1. Look
`<kit>` is the folder that holds `kit/setup.mjs`. The repos are normally in the folder that holds `<kit>`; if they
are somewhere else, ask once and add `--root <folder>` to every command.

Run `node <kit>/kit/setup.mjs scan` (add `--json` if you want to read it as data). Tell the person, in a short
table: each repo, what kind it is, whether the kit is there (and its version), whether it has context, and
anything that matters (uncommitted changes, its own pipeline, an older kit). Then say in one sentence what you
think they want: a first setup, adding repos, an upgrade, or a check.

## 2. Ask, one question at a time
Ask with the agent's question tool when it has one (Claude Code: `AskUserQuestion`; VS Code: the ask-questions
tool when it is offered): one question per prompt, the options as choices, the recommended one first and marked.
Skip a question the scan already answers (say what you took from it) and ask only what changes the plan. Without a
question tool, ask in one message as a numbered list. Take the defaults from the scan's "Suggested" line.

1. **What to do:** set up or update (recommended) · only check what is there · upgrade only.
2. **Setup:** one home repo for the product (recommended for two or more repos: tools once, a product picture,
   each repo keeps only its knowledge) · each repo on its own (everything inside each repo).
3. **Repos:** all the scan found (list them), or which ones.
4. **Home repo name** (workspace only): the existing one, or `product-context`.
5. **Agents the team uses:** GitHub Copilot, Claude Code, Codex (several allowed).
6. **Product context:** write the product pages (system map, flows across repos) after install? Yes for a
   workspace; for repos on their own, it creates a separate product hub.
7. **Pull request check:** not now (recommended to start) · add it to the pipeline each repo already has (name
   the repos where the scan found one) · a separate Azure pipeline file · a GitHub workflow.
8. **OpenSpec** (only if the scan found the CLI): set it up where missing · skip.
9. **Graphify code map** (only if the scan found it): yes · no.
10. **Context now:** which repos to write context for after the install (default: those without `AGENTS.md`).
10b. **In-depth context:** after the basic context, build in-depth pages too? Recommended for the first stories
    (data, the API of services others call, the areas the first stories touch) · all pages for each repo (say
    roughly how many, and that each needs its owner's review) · let me pick per repo · none for now (written when
    a story needs one). The answer becomes `/ctx-deep` with that choice in each repo, after `/ctx-create`.
11. **Databases** (if the scan or the repos show migrations): do the services use databases? Then after the
    context the kit works out which service owns each schema and gives the export commands (structure only,
    a read-only user on a development or QA copy, never production).
12. **Context from outside your repos:** services you call but do not own (another team's service, a vendor
    product), and documents your code must follow (a partner's file format, a regulation, a vendor guide).
    Which ones, and do you have a file for any of them, in any format or size (a note, a Markdown page, a
    PDF or Word document, an API contract)? Say you will create a folder for each and show where to put the
    files (the home repo's `context/external/<name>/sources/`, or `docs/context/external/<name>/sources/` in
    a single repo); they can also attach them in the chat.

13. **How stories run** (written to `.ai-kit/workflow.json`; the person can change it later). Offer the defaults
    as one choice first ("use the recommended settings"), and ask the rest only if they say no: questions as
    pop-ups (recommended) or a list · planning mode: by size (recommended: tiny light, small TDD, normal
    OpenSpec), always light, always TDD, always OpenSpec · question budget: 0 / 2 / 5 for tiny / small / normal
    (recommended), or the team's numbers · plan review in fresh context: small and normal work (recommended),
    normal only, off · test commands: the related-tests command and the full suite (taken from the scan when it
    finds them) · several linked stories: ask each time (recommended), a branch per story, one branch for the set
    · base branch · learning: propose lessons for a yes at the end of a story (recommended) or off.
14. **Security:** does the team have its own scanner or fix tool with a command line? Record its command in
    `workflow.json` `security.commands` (it runs on every completion review; empty is fine). Where are the
    organisation's security rules (`security.framework`; default `docs/context/security.md` or `SECURITY.md`)?
    Any paths that always need the deep security pass (`security.sensitivePaths`)?
15. **Branch and PR naming:** the work-type naming convention in `.ai-kit/conventions.json` (recommended), or the team's own
    patterns (edit the `branch` and `title` of each type there).
16. **UI designs** (only if a repo is a UI): where designs come from: Figma (is the Figma MCP server connected in
    VS Code or Claude Code? It needs a Dev or Full seat), Figma-to-HTML exports (which folder), screenshots on
    the work item, or none. Check the result against the design after the build: ask each time (recommended),
    always, never. Written to `workflow.json` `ui`; then offer the design-system page (`/ctx-deep design-system`).

Ask about organisation rules (`--org`) or recording the kit's address (`--source`) only if the person mentions
them. If an answer is unclear, take the recommended one and say so in the plan.

## 3. Plan
Run `node <kit>/kit/setup.mjs plan` with the choices as flags:
`--setup workspace|repo --repos a,b --home <name> --tools copilot,claude --product-context yes|no
--ci none|existing|azure|github --openspec init|skip --graphify yes|no --upgrade yes|no --context a,b`.

Show the steps as a numbered list in plain words (the raw commands only if asked), then anything skipped and
why, then "After that". Ask: "Run it?"

## 4. Run
Run the same command with `apply` instead of `plan`, plus `--yes`. Read the output.
- A step failed: show the few lines that matter, say what went wrong in plain words, fix what is outside the
  kit if the person agrees (for example a missing tool), and run `apply` again. It continues where it stopped.
- A repo was skipped for uncommitted changes: tell the person, and run `apply` again once they have committed
  or stashed.
- Report the "Checks" lines (each repo's `doctor` result) in plain words.

## 5. After the install
The order below is what `node .ai-kit/context-tools.cjs next` (in the home repo, or the repo) works out from the
files: run it after each step and offer the step it names, with the exact words to say. Offer each of these,
one at a time, in this order:
0. **The catalogue** (workspace): fill in `description`, `owner`, `type` and `calls` for each repo in the home
   repo's `catalog.json` from the code (HTTP clients and their base URLs, `angular.json` and module federation
   for UIs, `pom.xml` artifact names, what each repo's README says). Show the proposed entries; write them
   after a yes; run `node scripts/hub.mjs map`.
1. **Context, services first,** then the in-depth pages chosen in 10b (`/ctx-deep`). Skills installed a minute ago may not be loaded in this
   chat. Read the skill and follow it yourself: `<home or repo>/.github/skills/ctx-create/SKILL.md` (or the
   `.claude/skills` / `.agents/skills` copy). In a workspace, work inside that repo's folder. **More than one
   repo:** if your tool can run subagents (Claude Code, VS Code), do step 1 of `ctx-create` (gather facts) for
   all of them in parallel, one read-only subagent per repo, each returning a short list of facts and the
   questions it could not answer from the code. Then ask the person once for all repos, and draft each repo's
   files after the answers. Without subagents, suggest a new chat per repo: it keeps each one fast (in VS Code,
   "Developer: Reload Window" first).
2. **Database pages** (if the repos have migrations): run `node .ai-kit/context-tools.cjs schemas` in the home
   repo (or the repo). Show who owns each schema, ask the person to confirm or correct it, record it
   (`schemas --write`; `"confirmed": true` for each one they confirmed). Show the export commands it prints,
   one per schema, each writing to its owner's folder; the person runs them (the agent never connects to a
   database). Then `/ctx-deep data` in each owner repo (shared schemas: in the home repo).
2b. **Context from outside** (if named in question 12): for each, `node .ai-kit/context-tools.cjs external
   <name> --new` (in the home repo, or the repo), then tell the person the folder it printed: "Put your files
   for <name> in <folder>, then say done." Save files they attached in the chat there yourself, unchanged.
   Then `/ctx-external create <name>`. Nothing given yet: say `next` will remind them.
3. **Product pages** (if chosen), after the repos have context: follow the `ctx-product` skill in the home
   repo.
4. **Pull request check in an existing pipeline** (if chosen): open the snippet the plan names in `<kit>/kit/snippets/`, find
   the repo's pull request pipeline (the scan lists the pipeline files), and show exactly where the job or
   steps go. Edit the file only after the person says yes to the diff.
4b. **Story workflow file:** write the answers to questions 13 to 15 into `.ai-kit/workflow.json` (and
   `conventions.json` if they changed it) in the home repo (or each repo), showing the diff first.
5. **Commit:** list the repos to commit on a branch, with a suggested message. Do not commit.

## Upgrades
When the scan shows an older kit: say the versions (for example 2.1.0 → 2.2.0), read `<kit>/CHANGELOG.md` for the
versions in between, and tell the person in three to five bullets what is new and anything they must do. Then
plan and run with `--upgrade yes`. The plan adds the follow-up steps itself (page format, table pages).
Upgrading keeps everything the team wrote (`AGENTS.md`, rule files, `docs/context`, `workflow.json`,
`conventions.json`): there is no need to delete the old kit first. From 3.0 to 3.1, the team's `workflow.json`
is kept: keys it lacks take their defaults (question budget 0/2/5, planning by size, plan review for small and
normal work), and an old `grill` value still works; offer to add the new keys with question 13. From 2.x to 3.0, ask questions 13 to 15 after
the upgrade, then offer `/ctx-update` in each repo so existing pages are checked against today's code and the
new choices (pattern pages, screen pages) can be added with `/ctx-create`'s step 0 or `/ctx-deep`.

## Requests after setup
| The person says | You do |
| --- | --- |
| "add repo X" / "we have a new repo" | Plan with that repo in `--repos`, run it, then context for it, then `/ctx-product update` |
| "remove repo X" | Explain the three manual steps in `kit/GUIDE.md` section 11; do them only with a yes |
| "add Claude Code" / "we also use Codex" | Plan with the extra tool in `--tools` |
| "what's next?" / "where are we?" | `node .ai-kit/context-tools.cjs next` in the home repo (or the repo): say what is done, offer the next step with the words to say |
| "is it working?" / "check everything" | `scan`, then `doctor` in the home repo (or each repo), explained in plain words |
| "we call another team's service" / "I have a context file" / gives a document | `external <name> --new`, show where to put the file (or save the attached one there, unchanged), then `/ctx-external create <name>` |
| "share this pack with team X" | `/ctx-external share <name>` |
| "here is the schema export" / gives a .sql path | Move it to the folder `schemas` names for that schema, then `/ctx-deep data` there |
| "upgrade the kit" | The upgrade steps above |
| "add the pull request check" | Ask which of the three ways, then plan with `--ci` |
| "a teammate cloned the repos" | `scan` and `apply` on their computer: it links the commit check |
| anything else about the kit | Answer from `kit/GUIDE.md`; anything that changes files goes through the planner |

## Finish
End every reply that changed something with:
- **What changed:** each repo and what happened to it.
- **Checks:** the `doctor` results.
- **Next:** the one or two things the person does next.
