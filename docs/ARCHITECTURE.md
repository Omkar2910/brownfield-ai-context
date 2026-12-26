# Architecture

## The idea

Current AI models find their way around code well. What they cannot find is not in the code: decisions, exceptions, who depends on this from outside,
and whether the work is really finished. So the kit has three parts, each used only at the moment it helps.

```
        1. KNOW                          2. SEE                           3. PROVE
  rules people confirmed         what else is involved              checks that ran on
  words users say                code links + Git history            exactly these files
  AGENTS.md under 100 lines      + maps of other repos               + a finish gate
        |                               |                                  |
        +------------ one helper program, .ctx/ctx.mjs, no AI -------------+
                                        |
                     three short skills that say when to call it
                                        |
                      Copilot, Claude Code, Codex: the tool you use
```

## How a ticket flows

1. **Start.** The helper reads the ticket. It returns the confirmed rules that apply, likely files, the repo on the other side of the calls, and
   whether a person has to agree first.
2. **Open points.** The AI reads the code, lists what is unclear, settles what it can, and asks the person one message with suggested answers.
   This step is fixed because models rarely ask by themselves [1].
3. **Build.** The AI works as it normally does.
4. **Look around.** `impact` compares the real change with code links, with what usually changed together in the past, and with other repos. It
   also finds old values that were replaced in one file and forgotten in another.
5. **Prove.** `check` runs the team's own commands and the tests that belong to the change. `done` wants one line of proof for each thing the ticket
   asked for. The result is text for the pull request: what was proven, what was assumed, what to look at first.

A person reviews and merges. The kit never does.

## High level: where things live

| Place | Holds | Owner |
| --- | --- | --- |
| Kit repo | Skills, helper, installer, tests | Central team |
| Each code repo | `AGENTS.md`, `.ctx/facts/`, `.ctx/terms.md`, `.ctx/config.json` | The team |
| Shared maps repo (optional) | One small JSON file per repo: what it serves and calls | Made by the pipeline |

Nothing is copied from one team to another. A rule lives in the repo it is about. A repo depends on the kit only through copied files, so a kit
problem cannot stop a build.

## Low level: the helper

| File in `.ctx/lib` | Job |
| --- | --- |
| `index.mjs` | Reads the code once and keeps the result inside `.git`. Java, Kotlin, C#, TypeScript, JavaScript, Python, SQL, Liquibase, HTML templates |
| `impact.mjs` | Two signals, code links and Git history. They overlap only partly, so both are used [2] |
| `map.mjs` | Endpoints, calls, tables and topics. Joins the maps of several repos |
| `search.mjs` | Finds files from the words in a ticket, the word list and the text on screens |
| `knowledge.mjs` | Loads facts and tests every line of context |
| `gate.mjs` | Chooses and runs checks, stores the result with an id of the exact file contents, decides if work is finished |
| `baseline.mjs` | When a check fails, runs it on the starting commit too, so old failures do not block and new ones cannot hide |

State is kept in `.git/ctx` on each machine. Nothing is sent anywhere.

**Settings** in `.ctx/config.json`: `checks`, `tests`, `slowTests` (left for the pipeline), `ask` (areas where a person must agree), `legacy` (code
nobody should copy), `ignore`, and `map` (name, address prefixes, folder with maps of other repos).

## A fact

```
---
rule: A cancelled order keeps its invoice.
owner: Ana Silva
confirmed: 2026-01-31
review_by: 2026-07-31
applies: src/order/**
expect: src/order/cancel.ts :: KEEP_INVOICE\s*=\s*true
---
Tax law needs the invoice for ten years. Example: order 1001 cancelled on 3 May, invoice stays, credit note is added.
```

One rule per file, so it can be found, checked, handed over and deleted on its own. The strongest form of a rule is still a test or a lint rule. When a
machine can check it, no text is needed.

## Design choices

| Choice | Why | Left out |
| --- | --- | --- |
| Short, confirmed context | Generated overviews of a repo cost more and do not raise success [3][4] | Generated architecture pages |
| Few, short skills | Two or three focused skills help. Large sets lower the result [5][6] | A team of role agents |
| Checks in code, not in prose | Written "always verify" rules are often skipped [7] | Long process instructions |
| Tests chosen from the change | A map from change to tests prevented more broken features than telling the AI to test first [8] | "Run everything, every time" |
| Fresh review only where risk is high | A separate reviewer pays off only when the work is beyond what the model does well alone [9] | A review agent on every ticket |
| Files, not a server | Works in every tool and offline, reviewed in a pull request. The helper can be put behind MCP later without changing the content | MCP server, graph database, vector search |
| Files, not a plugin | A repo then works the same for everyone who opens it. The folders already have plugin shape, so a plugin can carry them later | Plugin as the only way in |

## Tokens and speed

The kit adds a small amount to every chat: three skill descriptions and five lines in `AGENTS.md`. Everything else loads when needed. Most cost in
AI coding comes from the number of turns, not from the size of one file [10]. So the helper answers in one call what would take many searches,
prints short lists, and cuts long test output.

## Limits

- `impact` gives likely files. It misses some and lists some that do not matter.
- The map cannot see addresses built while the program runs, stored procedures, or calls renamed by a proxy. It says how many calls it could not read.
- `done` proves that checks ran and that each point has a proof. It cannot prove that a test is a good one. That is the reviewer's job.
- On a clear ticket in one well-tested repo, a strong AI model alone is often just as good. The kit earns its place where rules are unwritten, where a
  change crosses repos, and where many people with different habits share the code.
- Measure this in your own repos before you roll it out widely. See [Rollout](ROLLOUT.md).

The numbers in brackets refer to [Sources](SOURCES.md).
