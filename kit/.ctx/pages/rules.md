# How `docs/catalog/rules.md` is built

What the business decided, as the code does it today. The AI tool writes the rows from the code, a person confirms them. The way to find the rules is described in the `ctx-rules` skill.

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
