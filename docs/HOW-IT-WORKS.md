# How it works

```mermaid
graph LR
  subgraph app["Each application repository"]
    code["Code"] -->|ctx catalog| cat["Made from the code<br/>application, architecture, api, screens, events,<br/>data, config, security, operations, testing, health"]
    ref["Reference pages<br/>.ctx/pages"] -->|parts and order| cat
    code -->|"AI tool explains,<br/>with file and line"| cat
    code -->|"AI tool writes,<br/>people confirm"| man["Written<br/>rules, traps, patterns,<br/>glossary, decisions, flows"]
  end
  nb["Repositories next to it"] -->|read directly| ctx
  cat -->|ctx refresh, or a pipeline| pc[("product context<br/>overview of all applications")]
  pc --> ctx
  cat --> ctx["ctx start, find, impact<br/>only the matching lines"]
  man --> ctx
  ctx --> ai["Claude Code or Copilot<br/>fifteen skills"]
  ai -->|change| code
  ai --> gate["ctx check, ctx done"]
  cat --> rd["ctx readiness<br/>stamp and twelve topics"]
  man --> rd
```

## Where things live

| Place | Holds | Who changes it |
| --- | --- | --- |
| Kit repository | Program, installer, plugin with fifteen skills, four agents and hooks | Central team |
| Application repository | `docs/catalog/`: thirteen pages made from the code, and one for each table in `data/`. A page without content is not written | The program fills the lists, in the same change as the code. The AI tool writes the parts between `written` and `/written`: the program never changes them |
| | `docs/catalog/features/`: a page about one feature that is hard to understand | The AI tool |
| | `.ctx/pages/`: how each page is built | The installer. A team may change them |
| | `docs/catalog/`: `rules.md`, `traps.md`, `patterns.md`, `glossary.md`, `decisions.md`, `flows.md` | The AI tool writes, people confirm. `.ctx/rules.json` remembers the code behind each row |
| | `docs/catalog/readiness.md` | `ctx readiness`, on request |
| | `.ctx/config.json`, `.ctx/reviews.json` (who checked which page), `AGENTS.md` | The team |
| | `.ctx/facts/` | Optional: rules with a date when they must be looked at again |
| | `.ctx/ctx.mjs`, `.ctx/lib/` | The installer. It is a copy, so people without the plugin have it too |
| Product context, a folder or repository | `product.md` with links and pictures, `catalog/<application>/connections.md`: endpoints, events and tables that others use, with commit and date. Traps, words, decisions and flows of the whole product | `ctx refresh` or a pipeline. The written pages: people |

Two repositories that lie next to each other read each other directly, also changes that are not committed yet. The connections in the product context are for the overview, and for people who opened only one repository.
`start` says when they are older than 30 days. Nobody edits them: `refresh` replaces them.

**What an answer covers.** `start` and `impact` name the applications they looked at, and those from `product.applications` that are missing. `application.md` lists the kinds of files that were not read, for example
tables declared in XML. When no word of a request points at a place, `start` says `WEAK MATCH`, and the AI tool asks before it changes anything.

**Who writes what on a page.** Each page has a reference page in `.ctx/pages/`. It lists the parts in their order, and says for each who fills it. The program can show which blocks there are and who calls whom. It cannot say what a block is for, or why something is odd: the AI tool writes that from the code, with file and line.
`save` checks the places and remembers the code behind them. When that code changes, `start`, `done` and `pages` name the explanation that may no longer be true.

**Long pages.** A page over 20 KB is saved in parts. Each table has a file of its own, such as `data/orders.md`. The page itself says which part holds what.

## The path of a change

```mermaid
sequenceDiagram
  actor Dev as Developer
  participant AI as AI tool
  participant K as ctx
  Dev->>AI: the request, such as a story
  AI->>K: start
  K-->>AI: rules, traps, decisions, flows, likely files, catalogue lines, other applications
  AI->>Dev: open questions with options, for risky work a one-page plan
  Dev-->>AI: answers and a yes
  AI->>AI: change and test
  AI->>K: check (tests, catalogue updated)
  AI->>K: done (proof for each point)
  K-->>AI: NOT FINISHED with a list, or READY FOR REVIEW
  Dev->>Dev: pull request, with the updated pages in it
```

## What loads when

| When | What | Size |
| --- | --- | --- |
| Always | Names and descriptions of fifteen skills, a few lines in `AGENTS.md` | Small |
| A skill starts | That skill. `ctx-bug`, `ctx-refactor` and `ctx-screen` also read the steps in `ctx-story` | One or two pages |
| `start`, `find`, `impact` | Matching lines only, at most 20. Explanations are named, not printed | A few hundred tokens |
| Never by itself | Whole catalogue pages, `product.md` | People read these |

`start` ranks the lines and files with BM25, a plain text search that gives rare words more weight. Files of earlier commits with a similar message move up, so good commit messages help. Everything the program does is repeatable: the same question gives the same answer.

## The three hooks

| Hook | Does | Speaks |
| --- | --- | --- |
| Start of a chat | In a folder above several repositories, tells the AI that they use the kit and which command fits what | There. Inside a repository `AGENTS.md` does this. In Claude Code also after a long chat was shortened: it names the open work and the command that brings back what was agreed |
| Before the first change | Stops the first change once and reminds the AI to look up the context. The second try goes through | Once per chat |
| At the end | Holds the end back once when code changed and `done` has not passed | Once per state of the files |

With files instead of the plugin, the first of these is missing: it is for a folder above the repositories, where files are not loaded. The other two stop the work on purpose, once each. When something goes wrong in a hook itself, it lets the work go on. In repositories without the kit the plugin's hooks say nothing. They find the repository from the file that is changed, so it does not matter in which folder the tool was started. If a policy switches hooks off, the skills still ask for the same steps.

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
  f -->|the code there changes| g["flagged in impact, done<br/>and verify"]
  g --> b
```

The program finds the places and checks them, without AI. It never writes a rule. `ctx save` remembers the cited line and the two code lines above it, because the condition usually stands there.
When the code only moved, `check` corrects the line numbers. When it changed, someone has to read it and name the rule: `ctx save O-02`. A rule nobody confirmed is always shown as such.
Traps, patterns, glossary, decisions and flows work the same way. The glossary is also checked against the rules: a number that does not exist, a rule that speaks about something else, one word with two meanings.

## Commands of the program

The skills run them. You can too: `node .ctx/ctx.mjs <command>`.

| Command | Does |
| --- | --- |
| `start <text>`, `find <words>`, `impact [files or table.column]` | Look up what fits the work |
| `catalog`, `refresh [--new <folder>]` | Make the pages new: here, or in all open repositories |
| `pages` | For each page: what is written, what is missing, where the code changed since |
| `doctor` | Is the kit set up correctly here? What to fix, and how |
| `workspace` | Several repositories in one folder: writes `AGENTS.md` there |
| `impact <table>` | One table: columns, the methods that change it and what they leave out, its rules, who else reads it |
| `feature <endpoint or words>` | One feature from the endpoint to the tables: steps, rules, events, tests, who calls it |
| `note <text>`, `resume [title]` | Remember what was agreed for this piece of work, and go on with it in a new chat. Kept on this computer |
| `share` | Write the file for teams that call this application: `docs/shared/<application>.md` |
| `external [file or folder]` | Add or renew the file of another team's service. Alone: list them, with age and what no longer fits |
| `start --bug` | The same as `start`, with the last changes of the likely files |
| `names <kind> "<text>"` | Branch and title of the pull request, as the team has agreed |
| `health` | Files that are large and change often, and whether a test names them |
| `doctor`, `doctor --share`, `doctor --join <folder>` | Is the set-up right? Write counts of this computer to a file. Read the files of a team as one page |
| `report [--days <n>]` | What was used on this computer: lookups, skills, pages, hooks, errors, finished work |
| `evaluate [n]`, `evaluate --ask "<command>"` | Finished changes looked up again. Questions with agreed answers, with and without the kit |
| `patterns` | A draft of the patterns list from all open repositories: which library or way the code uses for each purpose |
| `rules [folder]`, `save [ids]` | Places where the code decides something. Check the written pages and remember their code |
| `review [page] [--by <name>]` | Which pages a person checked, or record that one was checked |
| `verify`, `readiness [--numbers]` | Do pages and code fit? How ready is the application? |
| `check`, `done -` | Run checks and tests, and prove that the work is finished |

## A rule with a date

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

- It reads Java, Kotlin, C#, TypeScript, JavaScript and Python, SQL, Liquibase and Entity Framework migrations, Hibernate mappings and Apache OFBiz entities in XML, tables in Cassandra and MongoDB classes, an export of the database, RAML and OpenAPI contracts, and common settings files. What it could not read is listed in `docs/catalog/application.md`.
- Events, reports and access rules marked with your own annotations must be named once in `.ctx/config.json`. The program points at annotations that look like them.
- It does not see addresses built while the program runs, SQL that is put together in code, or calls that a proxy renames. "No user found" is not proof.
- Business rules are searched where code refuses, checks, calculates, compares dates or changes a state. A rule that is only the absence of a check is found by reading, not by the program.
- `impact <table.column>` and "Retest there" follow names and code links. They say where to look, not that something breaks.
- A picture shows the strongest links and says how many it left out.
- `done` proves that checks ran. It cannot prove that a test is a good one.
- On a clear task in one well-tested repository a strong AI model alone is often as good. The kit pays off where changes cross applications and rules are unwritten.
