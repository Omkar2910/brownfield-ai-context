# How it works

```mermaid
graph LR
  subgraph app["Each application repository"]
    code["Code"] -->|ctx catalog| cat["docs/catalog<br/>pages and pictures"]
    facts[".ctx/facts<br/>rules people confirmed"]
    code -->|"ctx rules: places,<br/>AI writes, people confirm"| rules["docs/catalog/rules.md<br/>business rules"]
  end
  cat -->|pipeline after a merge| pc[("product context<br/>one Git repository<br/>links between applications")]
  pc -->|fetched by the kit| ctx
  cat --> ctx["ctx start, find, impact<br/>a few matching lines"]
  facts --> ctx
  rules --> ctx
  ctx --> ai["Claude Code or Copilot<br/>/ctx-work and three more"]
  ai -->|change| code
  ai --> gate["ctx check, ctx done"]
```

## Where things live

| Place | Holds | Who changes it |
| --- | --- | --- |
| Kit repository | Program, installer, plugin with four skills, three agents and hooks | Central team |
| Application repository | `docs/catalog/` | The program, in the same pull request as the code |
| | `docs/catalog/rules.md` | The AI tool writes, people confirm. `.ctx/rules.json` remembers the code behind each rule |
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
  AI->>Dev: open questions with options, for risky work a one-page plan
  Dev-->>AI: answers and a yes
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

`start` ranks the lines and files with BM25, a plain text search that gives rare words more weight. Files of earlier commits with a similar message move up, so good commit messages help. Everything the program does is repeatable: the same question gives the same answer.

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

## Business rules

```mermaid
graph LR
  a["ctx rules<br/>places that refuse, check,<br/>calculate, change a state"] --> b["AI reads only these places<br/>and writes rules.md"]
  b --> c{"Clear why?"}
  c -->|yes| d["status: code"]
  c -->|no| e["open question<br/>with options"]
  e -->|a person answers| f["confirmed, name and date"]
  d -->|a person says yes| f
  f -->|the code there changes| g["flagged in impact, done<br/>and the pipeline"]
  g --> b
```

The program finds the places and checks them, without AI. It never writes a rule. `ctx rules --save` remembers the cited line and the two code lines above it, because the condition usually stands there.
When the code only moved, `check` corrects the line numbers. When it changed, someone has to read it and name the rule: `ctx rules --save O-02`. A rule nobody confirmed is always shown as such.

## A rule only people know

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

What the code cannot show, such as a reason or a law. One rule per file. `verify` checks its date, names and paths. When a machine can check the rule itself, write a test instead.

## What it cannot do

- It reads Java, Kotlin, C#, TypeScript, JavaScript and Python, SQL, Liquibase and Entity Framework migrations, tables in Cassandra and MongoDB classes, RAML and OpenAPI contracts, and common settings files. What it could not read is listed in `docs/catalog/application.md`.
- Events, reports and access rules marked with your own annotations must be named once in `.ctx/config.json`. The program points at annotations that look like them.
- It does not see addresses built while the program runs, SQL that is put together in code, or calls that a proxy renames. "No user found" is not proof.
- Business rules are searched where code refuses, checks, calculates, compares dates or changes a state. A rule that is only the absence of a check is found by reading, not by the program.
- `impact <table.column>` and "Retest there" follow names and code links. They say where to look, not that something breaks.
- A picture shows the strongest links and says how many it left out.
- `done` proves that checks ran. It cannot prove that a test is a good one.
- On a clear task in one well-tested repository a strong AI model alone is often as good. The kit pays off where changes cross applications and rules are unwritten.
