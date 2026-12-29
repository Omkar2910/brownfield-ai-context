# Pages that people and the AI tool write together

They stand in `docs/catalog/` next to `rules.md`. `catalog` never touches them. `start` and `impact` show only the rows that fit the work. Write short rows: a row that is not used costs time.
After writing: `node .ctx/ctx.mjs save`. It checks every place and remembers the code there. Later, line numbers follow the code, and a row whose code changed is flagged.
A page without rows is not needed.

`Where` is `File.java:88` or `File.java:88-92`, a file, a folder with `/` at the end, or a class. Several are separated by commas. Status is `code` (seen in the code, nobody asked), or `confirmed <name> <date>` after a person said yes, for example `confirmed Ana Silva 2027-01-31`. Ids stay forever.
Never write a name because it stands somewhere else: a confirmed rule does not confirm the trap you made from it. Nobody there to ask: everything is `code`.
A fact the kit already shows is written as it is: `impact` names the applications that read a table, so name them.

## traps.md: what looks right but is wrong

Look for: comments with "do not", "workaround", "hack" and "because", commits that were reverted, bugs fixed twice, two classes with nearly the same name, a value stored in two places, old code beside new code, `health.md`. Ask: "What does every new person get wrong here?" A trap needs both sides: what somebody would do, and why it fails.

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

| Term | Other words | Meaning | Not the same as | Owner | In the code | Rules | Data class | Status |
|---|---|---|---|---|---|---|---|---|
| Backorder | waiting order, open order | An order that waits for stock | Open invoice | orders | orders.state, OrderState | B-03, warehouse/W-01 | internal | code |
```

Only the first, third and last columns must be filled. The others make the word lead somewhere:
- `Other words`: what people say in tickets, also when it is not exact. A request with one of them finds this row, and the names in the code are searched too.
- `Not the same as`: the word has two meanings, for example a locked customer and a locked account. Give each meaning a row and name the other one here. `save` asks for it.
- `Owner`: the application that decides about it. `In the code` and `Rules` belong to the owner. For another application write `payroll: PayoutJob` and `payroll/P-01`.
- `Rules`: read the text of each rule in `rules.md` before you write its number. `save` stops at a number that does not exist, and says `Look` when a rule names none of the words of the term. Then correct it.

Callers, readers, reports and screens are not written here. The program looks them up.
With several applications the list stands once in the product context, and a repository keeps only words that nobody else uses.

## patterns.md: how this team does it

One list for the product, in the product context folder. No such folder: in the repository. A repository that does something in another way on purpose has its own `patterns.md` with only that row: it counts more there.
1. `node .ctx/ctx.mjs patterns` prints a draft from all open repositories: for each purpose what the code uses, how often, and when it was last changed.
2. One way: write it down with status `code`. Two ways: ask the person with choices which one new code uses. The most common one is not always the wanted one. Write the other under `Not`.
3. Add what the draft cannot see: how errors are given back, how a list is loaded page by page, how translations are named. Only what reviewers really correct.

The rules of the linter and the formatter are not repeated here. New project without code: ask about the ten most used purposes, with two or three options each, and write the answers before the first feature.

```markdown
# Shop: how we do it

| Id | For | Use | Not | Technology | Words | Where | Status |
|---|---|---|---|---|---|---|---|
| P-01 | Excel files | FastExcel | Apache POI | Java | spreadsheet, export, download | invoices: InvoiceSheet.java | confirmed Ana Silva 2027-01-31 |
```

`Technology` decides who sees the row: Java rows do not reach an Angular application. `Words` are the words of a request that should bring the row up. A change that adds another library for the same purpose is stopped by `impact` and `done`, until a person agrees and the row is changed.

## decisions.md: why it is like this

Only decisions that still bind somebody: a pattern that everyone must follow, an odd choice with a reason, sign-in, the owner of data, an address that is only known while the program runs. Take them from decision records in the repository, commit messages, comments and people. No reason found: ask, or leave the decision out and put the question at the end of your answer. A guess is not a reason, and a decision without a reason helps nobody.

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
