# One shared folder for many repos

This folder answers "who else uses this?" across repos. It is plain files, so any Git host works.

```
org-context/
  maps/<repo>.json     one per repo, made by `map --write`
```

1. Create a repo for it and add the `maps` folder.
2. In each code repo, on every merge to the main branch, run `node .ctx/ctx.mjs map --write` and copy `.ctx/map.json` to
   `maps/<repo>.json`.
3. In each code repo, set `map.org` in `.ctx/config.json` to the place where this folder is checked out, for example `../org-context`.
4. Once a day, run `node .ctx/ctx.mjs join maps`. It lists calls that no repo serves and tables that several repos use.

`map.name` must be different in each repo. If a proxy adds a path in front of an endpoint, list it in `map.prefixes`. A leading `/api` or
`/v1` is handled without it.

**What the map cannot see:** addresses built while the program runs, stored procedures, and calls through a proxy that renames paths. The
map says how many calls it could not read. "Not known" is never proof that nothing uses it.
