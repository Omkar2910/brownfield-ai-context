# Pages that people and the AI tool write together

They stand in `docs/catalog/` next to `rules.md`. `catalog` never touches them. `start` and `impact` show only the rows that fit the work. Write short rows: a row that is not used costs time.
After writing: `node .ctx/ctx.mjs save`. It checks every place and remembers the code there. Later, line numbers follow the code, and a row whose code changed is flagged.
A page without rows is not needed.

`Where` is `File.java:88` or `File.java:88-92`, a file, a folder with `/` at the end, or a class. Several are separated by commas. Status is `code` (seen in the code, nobody asked), or
`confirmed <name> <date>` after a person said yes, for example `confirmed Ana Silva 2027-01-31`. Ids stay forever.
Never write a name because it stands somewhere else: a confirmed rule does not confirm the trap you made from it. Nobody there to ask: everything is `code`.
A fact the kit already shows is written as it is: `impact` names the applications that read a table, so name them.

## traps.md: what looks right but is wrong

Look for: comments with "do not", "workaround", "hack" and "because", commits that were reverted, bugs fixed twice, two classes with nearly the same name, a value stored in two places, old code beside new code,
`health.md`. Ask: "What does every new person get wrong here?" A trap needs both sides: what somebody would do, and why it fails.

```markdown
# orders: known traps

## Known traps

| Id | Looks right | Really | Where | Status |
|---|---|---|---|---|
| T-01 | Read the total from `orders.total` | It is without tax. `OrderPrice.gross()` is what the customer pays | OrderPrice.java:41 | confirmed Ana Silva 2027-01-31 |

## To be repaired

| Id | What | Why | Where | Done when | Status |
|---|---|---|---|---|---|
| R-01 | Two date libraries | Time zones differ between them | src/legacy/ | Only java.time is imported | open |
```

"To be repaired" is the backlog for problems in the existing code: `open`, `planned` or `done`. Take the worst five from `health.md`, not all of it. A person decides the order.

## glossary.md: words of the business

Start with words that the person uses and the code does not, and with short column names in `data.md`. `In the code` can be a class, `table` or `table.column`. Then the meaning and the data class also appear in `data.md`.
`Data class` is the word of the organisation, for example public, internal, confidential, personal. Suggest it from the column names marked "maybe". A person decides.

```markdown
# orders: glossary

| Term | Meaning | In the code | Data class | Status |
|---|---|---|---|---|
| Backorder | An order that waits for stock | orders.state, OrderState | internal | code |
```

## decisions.md: why it is like this

Only decisions that still bind somebody: a pattern that everyone must follow, an odd choice with a reason, sign-in, the owner of data, an address that is only known while the program runs. Take them from decision records in the
repository, commit messages, comments and people. No reason found: ask, or leave the decision out and put the question at the end of your answer. A guess is not a reason, and a decision without a reason helps nobody.

```markdown
# orders: decisions

| Id | Decision | Why | Instead of | Where | Status |
|---|---|---|---|---|---|
| D-01 | Orders are closed, never deleted | Tax law wants ten years | A delete button | OrderService.java:88 | confirmed Ana Silva 2027-01-31 |
```

## flows.md: what happens from start to end

The three to seven things the business does most, or that cross applications. Follow the code from the screen, endpoint or event to the last table or event. At most eight steps, one application per step.

```markdown
# orders: flows

## F-01 Cancel an order

Status: code

| Step | What happens | Application | Where |
|---|---|---|---|
| 1 | The customer presses "Cancel" | shop | order-page.component.ts:52 |
| 2 | The order is closed if it is not shipped yet | orders | OrderService.java:88 |
| 3 | The stock is free again | warehouse | OrderCancelledListener.java:30 |
```

A flow over several applications goes into the product context, with the application's name in each row.
