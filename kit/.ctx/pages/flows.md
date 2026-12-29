# How `docs/catalog/flows.md` is built

What happens from start to end. The AI tool writes the rows from the code, a person confirms them. What `Where`, `Status` and the ids mean stands in [README.md](README.md).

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
