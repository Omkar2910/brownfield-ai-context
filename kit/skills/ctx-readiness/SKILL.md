---
name: ctx-readiness
description: Say how ready this application is for work with AI tools and whether the context really helps, with evidence and the smallest next step, and have a person check a page. Use it for "how ready are we", "is this repository ready for AI", "what is missing in the context", "review the context pages", "write our ten questions", "does the kit help us", "the AI gave a wrong answer", or when a manager asks for the state of an application. Not for faults in the code (ctx-health).
---

# Readiness

No `.ctx` folder in the repository? Then the answer is short: not ready, nothing is described yet. Offer to set it up (`ctx-create`).

1. `node .ctx/ctx.mjs verify`, then `readiness`. It writes `docs/catalog/readiness.md`: a suggested rating per topic, with what is there and what is missing. Never change a rating by hand to look better.
2. Tell the person the stamp, the three lowest topics, and the smallest step for each. Offer to do them.
3. Topics reach "strong" only when a person looked at the page. Go through a page with them: show five lines and the code behind each, correct what is wrong. After their yes: `node .ctx/ctx.mjs review <page> --by "<their name>"`. Never say it for them.

## Does the context lead to the right place?
`node .ctx/ctx.mjs evaluate` looks up the last 40 finished changes again and counts how often the files that were really changed are named. It uses no AI and takes up to a minute. Read out the number and what was not found. Words that the team uses and the code does not: offer them for the glossary (`ctx-rules`).

## Ten questions
Questions of this application with answers the team agreed on. They show whether the answers are right, and whether they are better than without the kit.
1. Find ten with the person, about 45 minutes, once: two on how something works, two on what a change would break, two on business rules, two on what has to change for a new wish, one on the architecture, one that somebody new always asks. Take real ones from tickets and chats, not ones the pages already answer word for word.
2. For each, write what must be in the answer: three to five short points that stand in the code, such as a class, a table, another application. The person checks each.
3. Save them in `.ctx/questions.md`. Points are separated by `;`, other words for the same point by ` or `:

   | Id | Question | Must be in the answer | Status |
   |---|---|---|---|
   | Q-01 | Who may cancel an order that is paid? | OrderService; paid; supervisor or team lead | Ana Silva 2027-01-31 |

4. Ask before you run them: each question is two AI runs and costs money. `node .ctx/ctx.mjs evaluate --ask "claude -p"`, or `--ask "copilot -p {question}"`. The tool must be allowed to read files and to run the kit without asking, and nothing more: for example `claude -p --allowedTools "Read Grep Glob Bash(node .ctx/ctx.mjs:*)"`. Name one or two questions first to try it. It works in copies of the last commit, and nobody can read the answers there. The copy without the kit also has no Git history, because the pages of the kit are in it.
5. Read the answers with the person. A point can be right in other words, and a wrong sentence can stand next to a right word. Repeat it after a new version of the kit, or when the pages changed a lot.

## A wrong answer
Find the first step that failed, and repair that one:
1. Was there a lookup at that time? `report`. No: `doctor`, or the wrong skill started.
2. Run `start` with the same words again. The right file or rule is there: go on with 4.
3. `find` with a word from the code. On no page: the program cannot read it, or a person has to write it. On a page, but not found: the words differ, so add them to the glossary.
4. `verify`. An old page: `catalog`. A wrong rule: correct it (`ctx-rules`).
5. It was right and shown, and the answer is still wrong: tell the person, and note it for the people who look after the kit.
Then add the question to the ten.

**Then suggest one next step, and wait:** the one repair that lifts the lowest topic.
