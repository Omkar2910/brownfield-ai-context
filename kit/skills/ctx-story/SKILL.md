---
name: ctx-story
description: Build or change something in this codebase, from the request to a change that is ready for review - a user story, a ticket number, a new field, a new feature, a changed text or rule, a small daily task, a missing test. Use it first, before reading code, whenever the application should do something it does not do today, also when the request is short or vague ("we need a new field here", "users should be able to export this", "do 4711"). Finds the right files, confirmed rules and other applications affected. Not for something that is broken or too slow (ctx-bug), a clean-up without new behaviour (ctx-refactor), mainly a screen from a design or picture (ctx-screen), or a question whether something can be changed or removed (ctx-impact).
---

# Story

No `.ctx` folder in the repository? Then it does not use the kit yet. Do the work as usual, without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

The request can be a ticket, a detailed spec or one sentence. The seven steps are always the same, how much you do in each depends on the risk: a text change needs a minute, a change to money, access or a table needs all of it. `ctx-bug`, `ctx-refactor` and `ctx-screen` use the same steps.

Several repositories are open? Run the commands in the folder of the repository you change. **Going on with work from another chat?** `node .ctx/ctx.mjs resume` first: it has the request, what was agreed and which files changed. Do not ask again.

## 1. Brief
- A ticket number: read title, text, acceptance criteria and comments through the connection of your tool. No connection: ask for the text. No ticket is fine.
- Write down in two to five lines what must be true afterwards, what must not change, and which kind it is: feature, bug, refactoring, daily work.
- Nothing in the request can be tested, such as "improve the customer page"? Look up first, say what is there today, and ask what should be different.

## 2. Look up
`node .ctx/ctx.mjs start -` with the full request on standard input. It prints the rules, known traps, patterns, decisions, flows, likely files, catalogue lines and other applications that fit. Read all of it: do not shorten it with `head`.

- **Confirmed lines are binding.** "Not confirmed" says what the code does today, not that it is right.
- **"Explained in"** names a part of a page, such as "Where new code goes" in `architecture.md`. Read that part before you plan.
- **Files are pointers.** Read the code itself. `find <words>` shows more. Do not read whole catalogue pages.
- **One feature that exists already:** `node .ctx/ctx.mjs feature "POST /orders"` shows its steps, tables, rules, events and tests in one answer.
- **A word means more than one thing** (under "Words"): ask which one.
- **`MISSING`**, or an application whose code is not on this computer: it goes into your plan and into the last message.
- **"Not complete"** names files that the program could not read. Open the ones that fit the request before you say that something does not exist, is not used or is not protected.
- **`WEAK MATCH`:** the program does not know what the request is about. Do not plan on its list.
  - The glossary explains the word: use that meaning, and say so in your first message ("I read blocked as LOCKED").
  - Look for the thing under another name: `find` with the names on a screen or in a message.
  - Still not clear: ask the person with choices which screen, which message, which step. When they say what the word means, offer a row in `glossary.md`.

## 3. Agree
List what the request and the code leave open: exact result, empty or wrong input, existing data, who is allowed, other applications. Settle each from the code if you can.

- **Ask only what would change the result:** at most four questions in one message, each with two to four options, your suggestion first, "I don't know" last, and what the code does today. Use the choices of your tool: `AskUserQuestion` in Claude Code, `askQuestions` in Copilot in VS Code. No such tool: a numbered list, and wait for the answer.
- **Nobody can answer:** take the safest reading and record it as `ASSUMED`.
- **Write a one-page plan and ask for a yes** (go ahead, change something, stop) when `start` says a person must agree, when a business rule changes, or when another application has to change too. Follow `references/plan.md`. Otherwise go on.
- **Keep what was agreed**, so that a new or shortened chat still knows it: `node .ctx/ctx.mjs note "Agreed: empty means unknown"`. The same after each finished step of a longer plan.

## 4. Change
- On the main branch? Make a branch first. `node .ctx/ctx.mjs names feature "<number and title>"` prints its name, when the team has agreed on names.
- Follow the code next to your change.
- **Before you change a table, endpoint, event or shared class:** `node .ctx/ctx.mjs impact <files>`. A table: `impact <table>` shows the methods that change it, what each of them leaves out, its rules and who else reads it. A new column belongs in most of those methods. `impact <table.column>` shows where a column ends up.
- **Which library or way?** "How this team does it" in the lookup says it. It says nothing: use what the code next to yours uses, or ask with choices. Never add a second library for the same purpose without a yes: `impact` and `done` stop at it.
- Something you want to build differently from the approved plan: ask before, not after.

## 5. Look around
`node .ctx/ctx.mjs impact` on the finished change. Open what it lists if it could be affected. "Retest there" goes into the pull request. Then keep the written pages true:

- The code behind a rule, trap, decision, flow or an explanation on a page changed: read what is written there, correct it and run `save <id>`.
- You repaired a trap: take it out. You finished a row under "To be repaired": set it to `done`.
- Every new place that refuses something is named in a rule.
- The person decided about a rule in this work: the row says what the code does now, with the status `confirmed`, the name from `git config user.name` and the date. Other rows with the same question keep it.

## 6. Prove
`node .ctx/ctx.mjs check`, or `check -- <command>`. It also updates `docs/catalog`.

| Kind | Proof |
|---|---|
| Feature | A test for each thing that must be true |
| Bug | The new test fails on the old code: `check --before -- <test command>`. Then it passes on the new code |
| Refactoring | Tests that record today's behaviour, written and run before the change, pass unchanged afterwards |
| Upgrade | The same, with the ecosystem's own migration tool first |
| Daily work | The closest existing test |

## 7. Hand over
```
node .ctx/ctx.mjs done - <<'EOF'
KIND bug
AC the total is never negative => src/order/total.spec.ts
ASSUMED an empty amount counts as zero
LEFT src/order/export.ts - prints the stored total, not affected
EOF
```
In PowerShell `<<` does not work. Write the same lines to a file outside the repository and give its name: `node .ctx/ctx.mjs done <file>`.

It answers `NOT FINISHED` with a list, or `READY FOR REVIEW` with text for the pull request. Never say the work is done without `READY FOR REVIEW`. An edit after a check means the check has to run again. After two failed repair rounds on the same point, stop and tell the person.

Finish with a short message: `NOT TESTED` first when it is there, then what changed, what you assumed, what to look at first. A person corrected you, or something looked right and was wrong? Offer to save it with `ctx-rules`. Do not push, merge or close a ticket yourself.

## Only when it applies

| | Read |
|---|---|
| Screens and components | `references/screens.md` |
| A screen and a service, in one or two repositories | `references/screen-and-service.md` |
| Other applications are affected | `references/other-applications.md` |
| A person had to agree first, or several repositories changed | Ask the `ctx-reviewer` agent for a fresh review |

**Then suggest one next step, and wait:** a review with `ctx-review`. It has had one: the push and the pull request, which the person starts.
