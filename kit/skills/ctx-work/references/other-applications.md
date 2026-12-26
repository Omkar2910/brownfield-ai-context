# Other applications are affected

1. `node .ctx/ctx.mjs impact <files>` names them, with the files there. "No user found" is not proof: ask when the change is risky.
2. Write the contract first: path, method, fields, types, codes and errors, and who may call it. Take names from the application that serves it.
3. Keep old callers working. Add, do not rename. Remove the old form in a later change, when `product.md` shows no users.
4. Some applications read tables of others directly. Renaming a column breaks them without any compile error.
5. Can you open the other repository? Then make the change there too, with its own `start`, `check` and `done`. If not, write down exactly what has to
   change there, in which file, and who owns it (`find` shows the owner when the product context has it).
6. Tell the person the release order.
