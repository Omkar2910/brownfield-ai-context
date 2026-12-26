---
name: ctx-explain
description: Explain how something in this codebase works, with a file and line for every statement - a feature, flow, table, endpoint, event or error. Use for questions about the code when nothing has to be changed.
---

# Explain

1. Run `node .ctx/ctx.mjs start "<the question>"`, and `find <words>` for names in it.
2. Follow the code from where it enters (screen, endpoint, event, job) to where it ends (table, event, answer). Open each file. Do not stop at the first
   match, and do not use the catalogue as proof: it only shows where to look.
3. Other applications in the path: use the lines under "Other applications". If their code is not on this computer, say that this part was not read.

Answer in this order:
- **Short answer**, two or three sentences in plain words.
- **Step by step**, each step with `file:line`.
- **A picture** when there are more than three steps or more than one application: a Mermaid `sequenceDiagram` with at most 12 arrows. Only arrows you
  saw in the code.
- **Rules that apply**, with who confirmed them.
- **Not sure**: what you did not find or could not open.

Change no files. When the person asks to keep the explanation, put it in the pull request or wiki they name, not in `docs/catalog`.
