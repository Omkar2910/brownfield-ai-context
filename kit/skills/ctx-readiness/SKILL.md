---
name: ctx-readiness
description: Say how ready this application is for work with AI tools, with evidence for each topic and the smallest next step, and have a person check a page. Use it for "how ready are we", "is this repository ready for AI", "what is missing in the context", "review the context pages", or when a manager asks for the state of an application. Not for faults in the code (ctx-health).
---

# Readiness

No `.ctx` folder in the repository? Then the answer is short: not ready, nothing is described yet. Offer to set it up (`ctx-create`).

1. `node .ctx/ctx.mjs verify`, then `readiness`. It writes `docs/catalog/readiness.md`: a suggested rating per topic, with what is there and what is missing. Never change a rating by hand to look better.
2. Tell the person the stamp, the three lowest topics, and the smallest step for each. Offer to do them.
3. Topics reach "strong" only when a person looked at the page. Go through a page with them: show five lines and the code behind each, correct what is wrong. After their yes: `node .ctx/ctx.mjs review <page> --by "<their name>"`. Never say it for them.

**Then suggest one next step, and wait:** the one repair that lifts the lowest topic.
