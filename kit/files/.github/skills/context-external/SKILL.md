---
name: context-external
description: Context for a service you call but do not own (another team's service, such as an authorization or customer-identity service, or a vendor product). Creates its context pack (README, API contract, rules for callers) and your own our-usage page, registers it, keeps it up to date; or publishes your own service's pack for the teams that call it. Use when a story calls a service that is not one of your repos, or when another team asks how to call yours.
---

# context-external: context packs for services you do not own

A **context pack** is what a service tells the teams that call it, kept as plain files:

```
<name>/
├── pack.json      name, version, owner, source, (reviewedBy)
├── README.md      what it does, how to call it, what never to do   ← read first
├── api/           its OpenAPI / AsyncAPI contract
├── pages/         only what callers need: permissions, errors, limits, events, data it returns
└── our-usage.md   OURS: how our code calls it, naming our classes and config
```

Everything but `our-usage.md` is a read-only copy of what the provider publishes (or, until they do, what you
wrote from their contract and docs). The checks skip it: its names live in the provider's code. They do check
`our-usage.md`, which names our code.

Modes: `create <service>` (you call it), `publish` (you own it, others call it), `update <service>`.

## create <service>

1. **Where it goes.** Ask, with this default:
   - several products in the organisation call it (identity, authorization, notification services): the
     organisation context repo, `external/<name>/`, and from there each product (`install.mjs --org` copies
     org content; until that covers packs, copy it into the home repo as below and name the source);
   - several repos of this product call it: the home repo, `context/external/<name>/`;
   - one repo, no product workspace: `docs/context/external/<name>/`.
2. **Look for a published pack first:** the organisation context repo (`external/<name>/`), the provider's
   repo (`build/context-pack/<name>/` after `context-tools pack`), or ask the user. If one exists, copy it,
   set `"source"` to where it came from, and go to step 5.
3. **Collect, most trusted first:**
   - the provider's API contract (OpenAPI, AsyncAPI): ask for the file or attach it; copy it into `api/`;
   - the provider's documentation the user gives you (attached or pasted). Do not fetch internal addresses
     you were not given;
   - the provider's repo, if it is open in the workspace: its `AGENTS.md` and pages marked
     `audience: consumers`. Take only what callers need, never its internals (its classes, its tables);
   - our code that calls it today (client classes, configuration, error handling): this is `our-usage.md`;
   - the user, and the provider team: ask for what none of the above says.
4. **Write the pack** from `references/`: `pack.json` (`"source": "hand-written"`, `"version"`: the API
   version we use), `README.md`, `pages/` only when the README would pass ~80 lines. Name the provider's
   endpoints, fields, events and error codes in backticks (`POST /permissions/check`, `permission`,
   `CIAM-403`). A fact you could not confirm goes under `## Unverified — confirm with <owner>`.
   Never copy secrets, tokens, passwords or environment hostnames beyond the setting name.
5. **Write `our-usage.md`** (`references/our-usage.md`): which of our repos call it and through which
   classes (`PermissionClient.check`), our settings (`ciam.base-url`, timeouts), what we cache and for how
   long, what we do when it fails. Name our code in backticks: the names check keeps this page true.
6. **Register it.**
   - Product workspace: add it to the home repo's `catalog.json` under `"external"`:
     `{ "name", "description", "owner", "pack": "context/external/<name>", "source", "version", "calledBy": [...] }`,
     add its name to the `"calls"` of each repo that calls it, run `node scripts/hub.mjs map`.
   - In the `AGENTS.md` "where to look" of each calling repo (or the home repo's), one line:
     `Calling <name>: read context/external/<name>/README.md first.`
7. **Check:** `node .ai-kit/context-tools.cjs external <name>` (no warnings) and `... names` (every name
   in `our-usage.md` exists).
8. **Ask the owner to review it.** When the provider team confirms the pack, add
   `"reviewedBy": "<team>", "reviewedAt": "<date>"` to `pack.json`. Until then say it is unreviewed.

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

`/story-start` reads the pack README (and the pages for the endpoints the story uses) of every external
service in the repo's `"calls"`, and `our-usage.md`. The plan names which pack version it relied on.
