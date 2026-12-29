---
name: ctx-readiness
description: Say how ready this application is for work with AI tools and whether the context really helps, with evidence and the smallest next step, and have a person check a page. Use it for "how ready are we", "is this repository ready for AI", "what is missing in the context", "review the context pages", "write our ten questions", "does the kit help us", "the AI gave a wrong answer", or when a manager asks for the state of an application. Not for faults in the code (ctx-health).
---

# Readiness

No `.ctx` folder in the repository? Then the answer is short: not ready, nothing is described yet. Offer to set it up (`ctx-setup`). It lies in the kit's folder: when it is not in your list, ask for that folder and follow `kit/skills/ctx-setup/SKILL.md` there.

## How ready is the application?
1. `node .ctx/ctx.mjs verify`, then `readiness`. It writes `docs/catalog/readiness.md`: a suggested rating per topic, with what is there and what is missing. Never change a rating by hand to look better.
2. Tell the person the stamp, the three lowest topics, and the smallest step for each. Offer to do them. A missing explanation on a page: `ctx-detail-pages`.
3. A topic reaches "strong" only when a person looked at its page. Go through the page with them: show five lines and the code behind each, and correct what is wrong. After their yes: `node .ctx/ctx.mjs review <page> --by "<their name>"`. Never say it for them.

## Does the context help?
- **Does it lead to the right files?** `node .ctx/ctx.mjs evaluate` looks up the last 40 finished changes again and counts how often it names files that were really changed. It uses no AI and takes up to a minute. Read out the number and what was not found. Words that the team uses and the code does not: offer them for the glossary (`ctx-rules`).
- **Are the answers right, and better than without the context?** Ten questions with answers the team agreed on: `references/ten-questions.md`.

## A wrong answer
Find the first step that failed, and repair that one:
1. Was there a lookup at that time? `report`. No: `doctor`, or the wrong skill started.
2. Run `start` with the same words again. The right file or rule is there: go on with 4.
3. `find` with a word from the code. On no page: the program cannot read it, or a person has to write it. On a page, but not found: the words differ, so add them to the glossary.
4. `verify`. An old page: `catalog`. A wrong rule: correct it (`ctx-rules`).
5. It was right and shown, and the answer is still wrong: tell the person, and note it for the people who look after the kit.

Then add the question to the ten.

**Then suggest one next step, and wait:** the one repair that lifts the lowest topic.
