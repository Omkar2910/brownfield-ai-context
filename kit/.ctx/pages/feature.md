# How `docs/catalog/features/<name>.md` is built

One page about one feature that is hard to understand: many classes, several applications, or a mistake that comes back. Three to seven such pages are enough. A simple feature needs none, because `node .ctx/ctx.mjs feature <endpoint>` shows its way through the code at any time.

The name of the file is short and in the words of the business, such as `cancel-an-order.md`. The AI tool writes the whole page from the code. Each part ends with its status, and names file and line for what it says. Leave a part out when there is nothing to say.

```markdown
# Cancel an order

## What it does
A customer or a clerk stops an order that is not shipped yet. The stock is free again at once, the money goes back at night (OrderService.java:88).

Status: code

## Step by step
1. The dialog asks for a reason (cancel-dialog.component.ts:31).
2. `POST /orders/{id}/cancel` checks who asks (OrderController.java:64).
3. The order gets the state CANCELLED, and an event goes out (OrderService.java:93).
4. The warehouse frees the stock (warehouse: OrderCancelledListener, not in this repository).

Status: code

## States and rules
Which states allow it, and the ids of the rules in `rules.md`.

## Data
Tables and columns that change, in which order, and what happens when a step in the middle fails.

## Where to change what
| You want to | Change | Look out for |
|---|---|---|
| Add a reason | CancelReason.java:12, the texts, a migration | Reports group by it |

## What goes wrong here
Mistakes that were made before, with the commit or the trap in `traps.md`. Unknown reasons are "not known from the code".
```
