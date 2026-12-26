# How it works

```mermaid
flowchart LR
  subgraph app["Each application repository"]
    code["Code"] -->|ctx catalog| cat["docs/catalog<br/>pages and pictures"]
    facts[".ctx/facts<br/>rules people confirmed"]
  end
  cat -->|pipeline after a merge| pc[("product context<br/>one Git repository<br/>links between applications")]
  pc -->|fetched by the kit| ctx
  cat --> ctx["ctx start, find, impact<br/>a few matching lines"]
  facts --> ctx
  ctx --> ai["Claude Code or Copilot<br/>/ctx-work and three more"]
  ai -->|change| code
  ai --> gate["ctx check, ctx done"]
```

## Where things live

| Place | Holds | Who changes it |
| --- | --- | --- |
| Kit repository | Program, installer, plugin with four skills, reviewer and hooks | Central team |
| Application repository | `docs/catalog/` | The program, in the same pull request as the code |
| | `.ctx/facts/`, `.ctx/config.json`, `AGENTS.md` | The team |
| | `.ctx/ctx.mjs`, `.ctx/lib/` | The installer. It is a copy, so pipelines and people without the plugin have it too |
| Product context repository | `product.md` with links and pictures, `catalog/<application>/` copies. Optional `facts/` for rules of the whole product | Pipelines |

A copy of the product context is kept in `.git/ctx/product` and refreshed when it is older than four hours. When it cannot be reached, the kit says so and how old the copy is.

## The path of a change

```mermaid
sequenceDiagram
  actor Dev as Developer
  participant AI as AI tool
  participant K as ctx
  participant P as Pipeline
  Dev->>AI: /ctx-work and the request
  AI->>K: start
  K-->>AI: rules, likely files, catalogue lines, other applications
  AI->>Dev: open questions, with suggested answers
  AI->>AI: change and test
  AI->>K: check (tests, catalogue updated)
  AI->>K: done (proof for each point)
  K-->>AI: NOT FINISHED with a list, or READY FOR REVIEW
  Dev->>P: pull request
  P->>P: verify: does the catalogue fit the code?
  P->>P: after the merge: publish to the product context
```

## What loads when

| When | What | Size |
| --- | --- | --- |
| Always | Names and descriptions of four skills, five lines in `AGENTS.md` | Small |
| `/ctx-work` is used | That skill | One page |
| `start`, `find`, `impact` | Matching lines only, at most 20 | A few hundred tokens |
| Never by itself | Whole catalogue pages, `product.md` | People read these |

`start` ranks the lines and files with BM25, a plain text search that gives rare words more weight. Everything the program does is repeatable: the same question gives the same answer.

## The three hooks

| Hook | Does | Speaks |
| --- | --- | --- |
| Start of a chat | In a folder above several repositories, tells the AI that they use the kit and which command fits what | Only there. Inside a repository `AGENTS.md` does this |
| Before the first change | Reminds the AI to look up the context | Once per chat |
| At the end | Reminds it when code changed and `done` has not passed | Once per state of the files |

With files instead of the plugin, the first of these is missing: it is for a folder above the repositories, where files are not loaded. They never block when something goes wrong in a hook. In repositories without the kit the plugin's hooks say nothing. If a policy switches hooks off, the pipeline is the check that counts.

## `ctx done`

It refuses when a point has no proof, no test passed on exactly these files, a test was switched off, an old value is left in another file, a person had to agree first, or something was taken away
that another application uses: an endpoint, a field in an answer, an event, a column. For a bug it wants to see that the new test fails on the old code. Each refusal can be answered with a reason,
which then appears in the pull request.

## A rule

```
---
rule: A cancelled order keeps its invoice.
owner: Ana Silva
confirmed: 2026-01-31
review_by: 2026-07-31
applies: src/order/**
words: cancel, invoice
expect: src/order/cancel.ts :: KEEP_INVOICE\s*=\s*true
---
Tax law needs the invoice for ten years.
```

One rule per file. `verify` checks its date, names and paths. When a machine can check the rule itself, write a test instead.

## What it cannot do

- It reads Java, Kotlin, C#, TypeScript, JavaScript and Python, SQL and Liquibase migrations, and common settings files. What it could not read is listed in `docs/catalog/application.md`.
- Events, reports and access rules marked with your own annotations must be named once in `.ctx/config.json`. The program points at annotations that look like them.
- It does not see addresses built while the program runs, stored procedures, or calls that a proxy renames. "No user found" is not proof.
- A picture shows the strongest links and says how many it left out.
- `done` proves that checks ran. It cannot prove that a test is a good one.
- On a clear task in one well-tested repository a strong AI model alone is often as good. The kit pays off where changes cross applications and rules are unwritten.
