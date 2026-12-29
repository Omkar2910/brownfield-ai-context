# Several applications

## Repositories next to each other
They read each other directly, so `impact` knows the other side without any set-up. No repository for the whole product is needed.

1. They are opened together in one folder: run `node .ctx/ctx.mjs workspace` once. It writes `AGENTS.md` in that folder, so that the tool knows the repositories. `refresh` keeps it up to date.
2. Ask which other applications belong to the product, also those that are not here. Write their names into `product.applications` in `.ctx/config.json`. Then every answer says which of them it could not look at.

## A product context
For the overview of all applications, and for people who open only one repository. It is a folder or a Git repository with one short `connections.md` for each application: what it offers, uses and owns. It is not a copy of the pages.

| | Do |
|---|---|
| Not there | `node .ctx/ctx.mjs refresh --new <folder>`, for example `../product-context`. A folder inside an existing repository is fine |
| There | `node .ctx/ctx.mjs refresh`. It renews the pages of every open repository, and the connections of those whose main branch is clean. Say which it left out and why |

What people write once for the whole product stands there too: the patterns list, the words of the business, and the traps, decisions and flows that belong to several applications. The files have the same names as in a repository. A repository keeps only what is different in it.
