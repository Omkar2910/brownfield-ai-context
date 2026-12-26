# Many repos, databases and data lineage

## Services and micro frontends

Each repo describes only itself: `map --write` saves what it serves, what it calls, its tables and its message topics. Put the maps of a product in one
folder and point `map.org` to it. See [org/README.md](../org/README.md) for the pipeline steps.

From then on:
- `who-uses "PUT /orders/{id}"` lists the callers in every mapped repo, with file and line.
- `start` names the repo that decides about a ticket's rules, and the file to read there.
- `done` stops when a changed endpoint has callers in another repo that nobody looked at.
- `join` lists calls that no repo answers and tables that several repos write to.

A micro frontend that loads another one at run time is not a call the map can see. Write that link down as a fact in both repos.

**It is worth keeping the other repo on disk.** The map says where to look. The rule itself is in the code there.

## Tables

`who-uses <table>` lists the entities, queries and migrations that name the table, and the endpoints that can reach them through the code. This covers most questions
of a developer: what breaks if I change this column.

It does not cover stored procedures, reports, exports, or jobs outside the mapped repos.

## When to use a data catalog

| Question | Use |
| --- | --- |
| Which code uses this table? | The map |
| What does this column mean, for the business? | A fact. If a data catalog already holds it, link to it |
| Which reports and pipelines use this column? | A data catalog such as OpenMetadata, if a data team runs one |
| Where did this value come from, across systems? | The same catalog. Code maps cannot answer this |

Do not start a catalog for the sake of AI coding. It is a product with its own team. If you have one, let the AI tool read it through the catalog's own MCP server, read only,
and keep its content out of the repo.

## When to use MCP

| Content | Best way |
| --- | --- |
| Rules, commands, words | Files in the repo |
| What is linked to what | The helper, as a command |
| Tickets, designs, a catalog, logs | MCP or the tool's own connector, read only at first |

Each MCP server adds tool descriptions to every chat, so connect few and switch off what a repo does not need.

## When a code graph is worth it

A strong model searches a normal repo well by itself. Consider an index or graph product when a repo passes a few hundred thousand lines and developers report that the
AI misses places, then compare it on your own closed tickets before you buy.
