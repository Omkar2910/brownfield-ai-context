# How `docs/catalog/patterns.md` is built

How this team does it. The AI tool writes the rows from the code, a person confirms them. What `Where`, `Status` and the ids mean stands in [README.md](README.md).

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
