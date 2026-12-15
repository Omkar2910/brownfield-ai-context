# Kit 4.0: the thin kit

Status: built as `4.0.0-alpha.1` on branch `ctx/thin`. It is under test against no kit; the result decides
whether it becomes the pilot kit.

## Why

In December 2026 we ran kit 3.1 and a plain agent with no kit on the same five stories: three Fineract
backend stories and two web-app UI stories. Each story was scored by the upstream tests of the real fix, which
the agent never saw.

| Story | Hidden tests, no kit | Hidden tests, 3.1 | Tokens, no kit | Tokens, 3.1 |
| --- | --- | --- | --- | --- |
| S1 | 5/5 | 5/5 | 97k | 299k |
| S2 | 4/4 | 4/4 | 95k | 295k |
| S3 | 6/10 | 8/10 | 191k | 639k |
| S4 | 2/2 | 2/2 | 79k | 287k |
| S5 | 53/62 | 56/62 | 147k | 504k |

No-kit figures are from run 1. A second run gave the same test results.

- The plain agent tied 3.1 on three stories at about a third of the tokens.
- 3.1's clear win (S3) came from one question to the person, about rows a meeting import cannot match. The
  plain agent never asked and chose a different behaviour.
- The 3.1 reviewer found no blockers in the plain agent's code.
- Neither arm asked anything unprompted.
- Most of 3.1's extra cost was fixed: about 90k tokens per phase for the story pack, the plan file, the plan
  review and separate sessions. Agents read 22 to 24 files before their first edit with or without the code map.

So 4.0 keeps what showed value (the right questions and a fresh-eyes review) and drops the fixed cost.

## What ships by default

| Part | What it does |
| --- | --- |
| `ctx-create` | Drafts or prunes `AGENTS.md`, under 100 lines. It asks a person what the code cannot show. |
| `ctx-story` | Runs the whole story in one chat (see below). |
| `ctx-learn` | Saves one confirmed lesson in the narrowest place. |
| `ctx-setup` | Installs and upgrades the kit. |
| `ctx-reviewer` agent | Fresh-eyes review of the finished diff. On by default for all but small stories. |
| `ctx-security` agent | Runs for security work and sensitive changes, including the team's own scanners. |
| `post-edit` hook | Names context lines tied to a file the agent edits. Fails open. |
| `context-tools.cjs`, git hook, PR check | Unchanged. |

Everything else from 3.x is in `kit/optional/` and is added with `install.mjs --with <names>` or
`--with all`: `ctx-dev`, `ctx-context`, `ctx-plan-reviewer`, `ctx-researcher`, `ctx-ui-mapper`,
`ctx-story-start`, `ctx-grill`, `ctx-story-finish`, `ctx-bug-start`, `ctx-pr-review`, `ctx-deep`, `ctx-update`,
`ctx-assess`, `ctx-external`, `ctx-onboard`. The session-start and stop hooks stay in the tool and are not
installed.

## The story flow (`ctx-story`)

1. **Read** the work item, `AGENTS.md` and the code, using the agent's own search. There is no pack file.
2. **Uncertainty ledger:** each unknown gets an impact level (high, medium or low) and a kind. Sensitive kinds
   are permissions, data or migrations, contracts, money and personal data.
3. **Ask:** high-impact and sensitive items are always asked. There is no cap on questions; they go in rounds
   of up to 5, and asking stops when nothing open would change the plan. Medium items become stated
   assumptions. Low items are decided by the agent.
4. **Plan** in 5 to 10 lines in the chat. It waits for a yes only for sensitive changes (`planStop`).
5. **Build** tests first. Related tests run while building and the full suite once.
6. **Review:** a fresh `ctx-reviewer` subagent sees only the work item and the diff. `ctx-security` also runs
   when the change is sensitive. In a tool without subagents, the review runs in a new chat.
7. **Finish** with the pull request text and up to 3 lessons to keep.

`workflow.json` keys: `questions`, `planStop`, `sensitivePaths`, `review`, `openspec`, `baseBranch`,
`learning`, `security`.

## How we test it

Thin kit vs no kit, 2 runs each, on S1 to S5 plus 5 harder upstream stories. A harder story must:

- be merged after June 2026;
- have upstream tests;
- be multi-layer, cross-repo, or leave a business rule open.

A simulated person answers from a brief written from the upstream PR before any run. All diffs are saved.

The thin kit passes if all four hold:

1. Its hidden-test total is at least no kit's, with no story worse.
2. Its median tokens are at most 1.3 times no kit's.
3. At least 2 of its questions change the code on the harder stories.
4. It has no more reviewer blockers than no kit.

The budget is about 8M tokens.
