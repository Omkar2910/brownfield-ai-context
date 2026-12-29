# How `docs/catalog/glossary.md` is built

Words of the business. The AI tool writes the rows from the code, a person confirms them. What `Where`, `Status` and the ids mean stands in [README.md](README.md).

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
