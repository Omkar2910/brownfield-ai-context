# How `docs/catalog/traps.md` is built

What looks right but is wrong. The AI tool writes the rows from the code, a person confirms them. What `Where`, `Status` and the ids mean stands in [README.md](README.md).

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
