# Find the business rules in the code

The form of the page `docs/catalog/rules.md`, with an example, is in `.ctx/pages/rules.md`.

A business rule is a decision that somebody in the business could explain or change: who may do what, when something is refused, limits, calculations, states and their order.
Not a rule: null checks, address and format checks of a request, technical errors, logging.

1. `node .ctx/ctx.mjs rules` shows the files where the code decides something. `rules <file or folder>` shows the places. Start with the files at the top, one part of the application at a time.
2. Open each place and read around it. Follow it to the test and to the text the user sees. Open the test before you name it. Say also what happens when nothing is sent, if the code treats that differently. Read settings too: a rule can be switched off there.
3. Write one row per decision, in words a business person understands. Say what happens, not how the code does it. Several places can belong to one rule.
4. Look for what does not fit: a check in one place that is missing in another, a rule in the screen but not in the service, a value that is saved but never used, a request that is silently ignored. Do not call it a mistake. Make it a question.
5. `node .ctx/ctx.mjs save` checks every place, prints the code line behind each new one, and remembers the code there. Compare each line with your rule. Correct what it lists. Go on until each refusal is in a rule or under "Checked, not a rule".
6. Ask the person the open questions now, at most four at a time, the ones with money, access or personal data first. The options of the table are the choices, your suggestion first, and "I don't know" is one of them. Use the choices of your tool: `AskUserQuestion` in Claude Code, `askQuestions` in Copilot in VS Code. No such tool: a numbered list, and wait for the answer.
   Save each answer as described below. Tell them how many rules nobody has confirmed.

## After an answer
Their choice is the yes: do not ask again. Set the status of every rule with this question, with the date and their name from `git config user.name`, and tell them which name you wrote. Then take the question out of the table. "I don't know" leaves both as they are. If they want something else than the code does, offer to start the change with `ctx-story`. What they add that the code cannot show, such as the reason, goes into `decisions.md` or `traps.md`.
