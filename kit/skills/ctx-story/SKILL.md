---
name: ctx-story
description: Build or change something in this codebase, from the request to a change that is ready for review - a user story, a ticket number, a new field, a new feature, a changed text or rule, a small daily task, a missing test. Use it first, before reading code, whenever the application should do something it does not do today, also when the request is short or vague ("we need a new field here", "users should be able to export this", "do 4711"). Finds the right files, confirmed rules and other applications affected. Not for something that is broken or too slow (ctx-bug), a clean-up without new behaviour (ctx-refactor), mainly a screen from a design or picture (ctx-screen), or a question whether something can be changed or removed (ctx-impact).
---

# Story

No `.ctx` folder in the repository? Then it does not use the kit yet. Do the work as usual, without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

These seven steps are also the base of `ctx-bug`, `ctx-refactor` and `ctx-screen`, which say only what is different there.

The request can be a ticket, a detailed spec or one sentence. The steps are always the same. How much you do in each depends on the risk:
a text change needs a minute, a change to money, access or a table needs all of it. With several repositories open, run the commands in the folder of the
repository you change.

1. **Brief.** A ticket number: read title, text, acceptance criteria and comments through the connection of your tool. No connection: ask for the text. Write down in two to five lines: what must be true afterwards, what must not change, and which kind it is (feature, bug,
   refactoring, daily work). No ticket is fine.
   Nothing in the request can be tested, such as "improve the customer page"? Look up first, say what is there today, and ask what should be different.
2. **Look up.** Run `node .ctx/ctx.mjs start -` with the full request on standard input. It prints confirmed rules, business rules in the code, known traps,
   decisions, flows, likely files, catalogue lines and the other applications that are involved. Confirmed lines are binding. A rule that is "not confirmed" says what the code does today, not
   that it is right. Under "Words", a word can mean more than one thing: ask which one. Files are pointers, so read the code itself. Use `find <words>` for more. Do not
   read whole catalogue pages, and do not shorten the output with `head`.
   **`WEAK MATCH`** means the program does not know what the request is about. Then do not plan on its list. A word that the glossary explains: use that meaning, and say so in your first message ("I read blocked as LOCKED"). Look for the thing under another name (`find` with the names on a screen or in a message). Still not clear? Ask the person with choices:
   which screen, which message, which step. A bug that you cannot show is not repaired on a guess. When the person says what the word means, offer a row in `glossary.md`, so that the next lookup finds it.
   It also says which applications it looked at. `MISSING`, or an application whose code is not on this computer, goes into your plan and into the last message.
   One feature that exists already: `node .ctx/ctx.mjs feature "POST /orders"` shows its steps, tables, rules, events and tests in one answer.
   **Going on with work that was begun in another chat?** `node .ctx/ctx.mjs resume` first. It has the request, what was agreed and which files changed. Do not ask again.
3. **Agree.** List what the request and the code leave open: exact result, empty or wrong input, existing data, who is allowed, other applications.
   Settle each from the code if you can. Ask the person only what would change the result: at most four questions in one message, each with two to four
   options, your suggestion first, "I don't know" last, and what the code does today. Use the choices of your tool: `AskUserQuestion` in Claude Code, `askQuestions` in Copilot in VS Code. No such tool: a numbered list, and wait for the answer. If nobody can answer, take the safest
   reading and record it as `ASSUMED`.
   **Write a one-page plan and ask for a yes, again with choices (go ahead, change something, stop),** when `start` says a person must agree, when a business rule changes, or when another application has to change
   too. Follow `references/plan.md`. Otherwise go on.
   Save each answer and decision in one line, so that a new or shortened chat still knows it: `node .ctx/ctx.mjs note "Agreed: empty means unknown"`. The same after each finished step of a longer plan.
4. **Change.** On the main branch? Make a branch first. `node .ctx/ctx.mjs names feature "<number and title>"` prints the name, when the team has agreed on names. Follow the code next to your change. Before you change a table, endpoint, event or shared class, run
   `node .ctx/ctx.mjs impact <files>`. For a table: `impact <table>` shows the methods that change it, what each of them leaves out, its rules and who else reads it. A new column belongs in most of those methods. `impact <table.column>` shows where a column ends up.
   "How this team does it" in the lookup says which library or way to use. Use it. It says nothing, and you need a library or see two ways in the code? Use what the code next to yours uses, or ask with choices. Never add a second library for the same purpose without a yes: `impact` and `done` stop at it.
5. **Look around.** Run `node .ctx/ctx.mjs impact` on the finished change. Open what it lists if it could be affected. "Retest there" goes into the
   pull request. If the code behind a business rule changed, correct its row in `docs/catalog/rules.md` and run `save <id>`. The same for a trap, decision or flow it names.
   Did your change repair a trap, or finish a row under "To be repaired"? Take the trap out, or set the row to `done`.
   Cite every new place that refuses something. Did the person decide about a rule in this work, by an answer or a "Wanted"? Then the rule says what the code does now, and its status is
   `confirmed`, with the name from `git config user.name` and the date. Other rules with the same question keep it. A detail you built differently from the approved plan: ask before, not after.
6. **Prove.** Run `node .ctx/ctx.mjs check`, or `check -- <command>`. It also updates `docs/catalog`. How to prove it depends on the kind:

   | Kind | Proof |
   |---|---|
   | Feature | A test for each thing that must be true |
   | Bug | The new test fails on the old code: `check --before -- <test command>`. Then it passes on the new code |
   | Refactoring | Tests that record today's behaviour, written and run before the change, pass unchanged afterwards |
   | Upgrade | The same, with the ecosystem's own migration tool first |
   | Daily work | The closest existing test |

7. **Hand over.**

   ```
   node .ctx/ctx.mjs done - <<'EOF'
   KIND bug
   AC the total is never negative => src/order/total.spec.ts
   ASSUMED an empty amount counts as zero
   LEFT src/order/export.ts - prints the stored total, not affected
   EOF
   ```

   It answers `NOT FINISHED` with a list, or `READY FOR REVIEW` with text for the pull request. An edit after a check means the check has to run
   again. Never say the work is done without `READY FOR REVIEW`. `NOT TESTED` in that line is the first thing you tell the person. After two failed repair rounds on the same point, stop and tell the person.

Finish with a short message: what changed, what you assumed, what to look at first. If a person corrected you, or you fell into something that looked right and was wrong, offer to save it as a rule or a known trap with the
`ctx-rules` skill. Do not push, merge or close a ticket yourself.

**Only when it applies:** screens and components: `references/screens.md`. A screen and a service, in one or two repositories: `references/screen-and-service.md`. Other applications are affected: `references/other-applications.md`.
A change where a person had to agree first, or several repositories: ask the `ctx-reviewer` agent for a fresh review.

**Then suggest one next step, and wait:** a review with `ctx-review`. It has had one: the push and the pull request, which the person starts.
