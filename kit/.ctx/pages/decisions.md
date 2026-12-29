# How `docs/catalog/decisions.md` is built

Why it is like this. The AI tool writes the rows from the code, a person confirms them. What `Where`, `Status` and the ids mean stands in [README.md](README.md).

Only decisions that still bind somebody: a pattern that everyone must follow, an odd choice with a reason, sign-in, the owner of data, an address that is only known while the program runs. Take them from decision records in the repository, commit messages, comments and people. No reason found: ask, or leave the decision out and put the question at the end of your answer. A guess is not a reason, and a decision without a reason helps nobody.

```markdown
# orders: decisions

| Id | Decision | Why | Instead of | Where | Status |
|---|---|---|---|---|---|
| D-01 | Orders are closed, never deleted | Tax law wants ten years | A delete button | OrderService.java:88 | confirmed Ana Silva 2027-01-31 |
```
