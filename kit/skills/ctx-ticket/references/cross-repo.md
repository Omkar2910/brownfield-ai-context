# A change in more than one repo

1. `node .ctx/ctx.mjs who-uses "<METHOD> /path"` shows who serves and who calls an endpoint. "Not known" means you still
   have to search.
2. Write the contract first: path, method, fields, types, codes and errors, and who may call it. Take names and codes from the
   repo that serves it. Never invent them on the calling side.
3. Keep old callers working. Add, do not rename. Remove the old form in a later ticket.
4. Change the serving repo first. Run `start`, `check` and `done` in every repo you change. One finished repo does not finish
   the ticket.
5. Tell the person the release order.
