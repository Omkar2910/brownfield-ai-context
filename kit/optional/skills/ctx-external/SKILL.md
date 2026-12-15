---
name: ctx-external
description: Context from outside your repos - a service you call but do not own (another team's service, a vendor product) or a reference document your code must follow (a partner's file format, a regulation, a vendor guide). Takes the files you have (any format, any size), keeps them as the reference, writes a short context pack from them plus your own our-usage page, registers it, keeps it up to date, and shares it; or publishes your own service's pack for the teams that call it. Use when someone gives you a context file or document, when a story calls a service that is not one of your repos, or when another team asks how to call yours.
---

# ctx-external: context from outside your repos

A **context pack** is what something outside your repos tells your agents, kept as plain files:

```
<name>/
├── pack.json      name, kind, version, owner, source, (reviewedBy)
├── README.md      what it is, how to use it, what never to do   ← read first
├── api/           its OpenAPI / AsyncAPI contract (services)
├── pages/         only when the README would pass ~80 lines
├── sources/       OURS: the files we were given, kept exactly as they came: the reference
└── our-usage.md   OURS: how our code calls or follows it, naming our classes and config
```

Two kinds:
- **service** (the default): another team's service or a vendor product your code calls.
- **reference**: a document your code must follow but does not call: a partner's file format, a
  regulation, a vendor's integration guide, another team's library rules.

Everything but `our-usage.md` and `sources/` is a read-only copy of what the owner publishes (or, until they
do, what you wrote from their files). The checks skip it: its names live in the owner's code. They do check
`our-usage.md`, which names our code.

Modes: `create <name>` (you have a file, or a story needs it), `share <name>` (give a pack you wrote to
another team or product), `publish` (you own the service), `update <name>`.

## Where the files go

The person gives files of any size or format: a ten-line note, a Markdown page, a PDF or Word document, an
OpenAPI or AsyncAPI file, a wiki export, an email they pasted. They go in the pack's `sources/` folder:

| Who uses it | Folder |
| --- | --- |
| Several repos of this product (workspace) | home repo: `context/external/<name>/sources/` |
| One repo, no product workspace | that repo: `docs/context/external/<name>/sources/` |
| Several products in the organisation | the organisation context repo: `external/<name>/sources/` (a copy goes to each product's home repo, as above) |

`node .ai-kit/context-tools.cjs external <name> --new` creates the folder and says where it is. If the
person attached the file in the chat instead, save it there yourself, unchanged. Never edit a file in
`sources/`; a newer version replaces the old one.

**A file dropped straight into `context/external/`** (or `docs/context/external/`), with no folder: the chat
start note and `next` point it out. Read it, say in one line what you think it is (which service or document,
and which repos use it), confirm the name with the person, run `external <name> --new`, and move the file into
that `sources/` folder (`git mv` if it is committed). Then carry on with `create`.

## create <name>

1. **What and where.** Ask in one message: is it a service you call, or a document your code follows
   (reference)? Who uses it (one repo, several repos of this product, several products)? Do you have files
   for it? Propose the folder from the table above, run `external <name> --new`, and tell the person:
   "Put your files in `<folder>/sources/` (any format), or attach them here; say done when they are in."
   No files at all: carry on from the contract, the code and the person (step 3).
2. **Look for a published pack first:** the organisation context repo (`external/<name>/`), the provider's
   repo (`build/context-pack/<name>/` after `context-tools pack`), or ask the user. If one exists, copy it,
   set `"source"` to where it came from, and go to step 5.
3. **Read the files in `sources/` first,** then fill the gaps, most trusted first. Check each text file for
   passwords, keys or tokens (`external <name>` warns on text files; ask the person about PDFs and Word
   documents) and have them removed before anything is committed.
   **A short file that already says what callers need** (a page or two, clear rules): use it as the README
   nearly as it is, with the template's headings and the names in backticks, rather than rewriting it.
   Other sources:
   - the provider's API contract (OpenAPI, AsyncAPI): ask for the file or attach it; copy it into `api/`;
   - the provider's documentation the user gives you (attached or pasted). Do not fetch internal addresses
     you were not given;
   - the provider's repo, if it is open in the workspace: its `AGENTS.md` and pages marked
     `audience: consumers`. Take only what callers need, never its internals (its classes, its tables);
   - our code that calls it today (client classes, configuration, error handling): this is `our-usage.md`;
   - the user, and the provider team: ask for what none of the above says.
4. **Write the pack** from `references/`: `pack.json` (`"kind"`, `"source": "hand-written"`, `"sources"`: the
   files it was written from, `"version"`: the API or document version we use), `README.md`, `pages/` only when
   the README would pass ~80 lines. For a **reference**, the README says what our code must follow and when
   to read it (for example "when you change the partner export"); each rule names the source file and page it
   comes from. Name the provider's
   endpoints, fields, events and error codes in backticks (`POST /permissions/check`, `permission`,
   `CIAM-403`). A fact you could not confirm goes under `## Unverified — confirm with <owner>`.
   Never copy secrets, tokens, passwords or environment hostnames beyond the setting name.
5. **Write `our-usage.md`** (`references/our-usage.md`): which of our repos call or follow it and through which
   classes (`PermissionClient.check`), our settings (`ciam.base-url`, timeouts), what we cache and for how
   long, what we do when it fails. Name our code in backticks: the names check keeps this page true.
6. **Register it.**
   - Product workspace: add it to the home repo's `catalog.json` under `"external"`:
     `{ "name", "description", "owner", "pack": "context/external/<name>", "source", "version", "calledBy": [...] }`,
     add its name to the `"calls"` of each repo that calls it (a **reference** is not called: list the repos
     that follow it in `"calledBy"` only), run `node scripts/hub.mjs map`.
   - In the `AGENTS.md` "where to look" of each calling repo (or the home repo's), one line:
     `Calling <name>: read context/external/<name>/README.md first.` For a reference, say when:
     `Changing the partner export: read context/external/partner-file-format/README.md first.`
7. **Check:** `node .ai-kit/context-tools.cjs external <name>` (no warnings) and `... names` (every name
   in `our-usage.md` exists).
8. **Ask the owner to review it.** When the provider team confirms the pack, add
   `"reviewedBy": "<team>", "reviewedAt": "<date>"` to `pack.json`. Until then say it is unreviewed.

## share <name> (a pack you wrote, for another team or product)

1. Check it is ready: `external <name>` shows no warnings, the Unverified list is short, and nothing in
   `sources/` is confidential to your team (ask; leave out what is, and say so in the README).
2. Copy the folder without `our-usage.md` (that page names your code, not theirs) to where the others read
   it: the organisation context repo, `external/<name>/`, by a pull request the person raises; or straight
   into the other product's home repo, `context/external/<name>/`.
3. Tell the person what the receiving team does: add it to their `catalog.json` `"external"` with
   `"source"` pointing at the shared copy, write their own `our-usage.md`, and run `external <name> --sync`
   when it changes. In your own catalogue, point `"source"` at the shared copy too, so everyone updates from
   one place.
4. When the owner of the service takes it over, they publish it (below) and the shared copy follows theirs.

## publish (the provider: your service, called by others)

1. Mark the pages callers need with `audience: consumers` in their frontmatter, and write
   `docs/context/consumers/README.md` from `references/README.md` if there is none (how to call it,
   permissions, errors, limits, versioning policy). Keep internals out of those pages.
2. Optional `.ai-kit/pack.json`: `{ "name", "owner", "api": ["src/main/resources/openapi/<file>.yaml"] }`
   (without `api`, contracts named `*openapi*`, `*swagger*`, `*asyncapi*` are taken).
3. `node .ai-kit/context-tools.cjs pack [--version <v>] [--out <dir>]`: it copies those pages and contracts,
   drops anchors, refuses anything that looks like a secret, and writes `pack.json` with the version
   (from `--version`, `pom.xml` or `package.json`) and the commit.
4. Show the result to the user. They publish it where callers get it: a pull request to the organisation
   context repo (`external/<name>/`), on each release that changes the API or the rules.

## update <service>

1. `node .ai-kit/context-tools.cjs external <name>`: compares the copy with its source and says what
   changed; `--sync` updates it (keeps `our-usage.md`).
2. Read what changed (`git diff` on the pack folder). For each renamed or removed endpoint, field, event or
   rule, search our repos for it and list the code and pages that use it.
3. Update `our-usage.md` and our pages; `names` must report nothing missing. Code changes become a story.

## When a story calls it

`/ctx-story-start` reads the pack README (and the pages for the endpoints the story uses) of every external
service in the repo's `"calls"`, and `our-usage.md`. The plan names which pack version it relied on.
