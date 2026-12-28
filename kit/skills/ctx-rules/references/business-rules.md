# Business rules from the code

A business rule is a decision that somebody in the business could explain or change: who may do what, when something is refused, limits, calculations, states and their order.
Not a rule: null checks, address and format checks of a request, technical errors, logging.

1. `node .ctx/ctx.mjs rules` shows the files where the code decides something. `rules <file or folder>` shows the places. Start with the files at the top, one part of the application at a time.
2. Open each place and read around it. Follow it to the test and to the text the user sees. Open the test before you name it. Say also what happens when nothing is sent, if the code treats that differently. Read settings too: a rule can be switched off there.
3. Write one row per decision, in words a business person understands. Say what happens, not how the code does it. Several places can belong to one rule.
4. Look for what does not fit: a check in one place that is missing in another, a rule in the screen but not in the service, a value that is saved but never used, a request that is
   silently ignored. Do not call it a mistake. Make it a question.
5. `node .ctx/ctx.mjs save` checks every place and remembers the code there. Correct what it lists. Go on until each refusal is in a rule or under "Checked, not a rule".
6. Ask the person the open questions now, at most four at a time, the ones with money, access or personal data first. The options of the table are the choices, your suggestion
   first, and "I don't know" is one of them. Use the choices of your tool: `AskUserQuestion` in Claude Code, `askQuestions` in Copilot in VS Code. No such tool: a numbered list, and wait for the answer.
   Save each answer as described below. Tell them how many rules nobody has confirmed.

## The page `docs/catalog/rules.md`

```markdown
# orders: business rules

## Life of an order

| Id | Rule | Where | Test | Status |
|---|---|---|---|---|
| O-01 | An order can be cancelled until it is shipped. | OrderService.java:88 | OrderServiceTest.java | confirmed Ana Silva 2027-01-31 |
| O-02 | Cancelling a paid order does not start a refund. | OrderService.java:93, 97 | none | ask Q1 |

## Open questions

| Id | Question | Today | Options |
|---|---|---|---|
| Q1 | Should cancelling a paid order start the refund by itself? | No, someone has to do it by hand. | A. Yes, at once. B. Yes, after a person agrees. C. No, as today. |

## Checked, not a rule

| Where | Why |
|---|---|
| OrderController.java:41, 66 | Form of the request |
```

- Ids stay forever. Never use one again. Add a `stateDiagram-v2` picture above the table when there are states.
- `Where` is the file name and the lines that decide. Two files with the same name: write more of the path.
- `Test` is a file that fails when the rule breaks, or `none`.

| Status | Means |
|---|---|
| `code` | The code does this. Nobody has said whether it is meant that way |
| `ask Q1` | A person has to say |
| `confirmed <name> <date>` | A person said yes, as it is. Example: `confirmed Ana Silva 2027-01-31` |
| `differs <name> <date>` | A person wants it differently. The row says what the code does today, then `Wanted: <what they want>`. The change is a piece of work of its own |

## After an answer
Their choice is the yes: do not ask again. Set the status of every rule with this question, with the date and their name from `git config user.name`, and tell them which name you wrote. Then
take the question out of the table. "I don't know" leaves both as they are. If they want something else than the code does, offer to start the change with
`ctx-story`. What they add that the code cannot show, such as the reason, goes into `decisions.md` or `traps.md`.
