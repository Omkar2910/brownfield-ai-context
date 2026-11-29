# External services: context packs

Kit 2.6 · for developers and tech leads whose code calls services they do not own.

Your code calls services another team owns, such as an authorization service, a customer-identity service
or a notification service, and vendor products like an identity provider. Their code is not in your
workspace, so neither the agent nor the kit's checks can read it. This page explains how the kit handles
them. The owner publishes a short **context pack**, you keep one read-only copy, and your own notes on how
you call the service sit next to it.

## Contents

1. [What a context pack is](#1-what-a-context-pack-is)
2. [Where it lives](#2-where-it-lives)
3. [Creating a pack for a service you call](#3-creating-a-pack-for-a-service-you-call)
4. [Publishing a pack for a service you own](#4-publishing-a-pack-for-a-service-you-own)
5. [How a story uses it](#5-how-a-story-uses-it)
6. [Updating it, and what the checks do](#6-updating-it-and-what-the-checks-do)
7. [Example: an authorization service](#7-example-an-authorization-service)
8. [Commands](#8-commands)
9. [Limits](#9-limits)

## 1. What a context pack is

A pack is to knowledge what an API contract is to code: what a service promises the teams that call it.

```
ciam-service/
├── pack.json      name, version, owner team, source, reviewedBy
├── README.md      what it does, how to call it, rules for callers, errors   ← the agent reads this first
├── api/           its OpenAPI / AsyncAPI contract
├── pages/         more for callers when the README would get long: permissions, limits, events
└── our-usage.md   YOURS: how your code calls it, naming your classes and settings
```

A pack covers what callers need: endpoints, fields, events, permission names, what to do when the service
fails, limits, and error codes. It leaves out the provider's internals: its classes, its tables, how it
works inside.

Everything except `our-usage.md` belongs to the provider. You keep it as a read-only copy and change it only
by updating from its source. `our-usage.md` is yours. It records which of your classes call the service, the
settings, what you cache, and what you do when the service fails. It names your code in backticks, so the
names check keeps it true.

## 2. Where it lives

![A pack is published once, copied once per level, and read where it is called](docs/images/external-context-layers.png)

Keep one copy at the highest level that uses it, never one per repo:

| Who calls the service | Where your copy goes |
| --- | --- |
| Many products in the organisation (identity, authorization) | The organisation context repo, `external/<service>/` |
| Several repos of one product | The product's home repo, `context/external/<service>/` |
| One repo, no product workspace | That repo, `docs/context/external/<service>/` |

In a product workspace, the home repo's `catalog.json` lists the service under `"external"`, beside your own
repos:

```json
"external": [
  { "name": "ciam-service", "description": "Permission checks for users and services",
    "owner": "platform-team", "pack": "context/external/ciam-service",
    "source": "../org-context/external/ciam-service", "version": "1.4.0", "calledBy": ["orders-service"] }
]
```

`source` is where new versions come from: a folder holding a published `pack.json` (the organisation
context repo, or a provider repo's build output), or `hand-written` when your team wrote the pack.
`node scripts/hub.mjs map` adds an "External services" section to the system map, and `hub.mjs status`
shows each pack's version.

## 3. Creating a pack for a service you call

![Creating, publishing and updating a context pack](docs/images/external-context-flow.png)

Ask the agent: `/context-external create ciam-service`. It works through these steps:

1. **Where to put it.** It proposes the level from the table above and asks you to confirm.
2. **A published pack first.** If the provider has published one (in the organisation context repo, or as
   their repo's build output), it copies that and records the source.
3. **Otherwise, from the best sources it can get:**
   - the provider's API contract (attach the OpenAPI file);
   - the provider's documentation you give it (attached or pasted);
   - the provider's repo, if it is open in the workspace (only its caller-facing pages);
   - your own code that calls the service today, which becomes `our-usage.md`;
   - you, for anything none of these say.
4. **Writes the pack** from templates, naming the provider's endpoints, fields, events and error codes in
   backticks. Facts it couldn't confirm go under "Unverified — confirm with <owner>". It never copies
   secrets or credentials.
5. **Writes `our-usage.md`**: your client classes, settings, caching and failure handling.
6. **Registers it**: the `catalog.json` entry, the `"calls"` of each repo that calls the service, the system
   map, and one line in each calling repo's `AGENTS.md`: "Calling ciam-service: read its README first."
7. **Checks it**: `context-tools external ciam-service` and `context-tools names`.
8. **Asks the owner team to review it.** Once they confirm it, `pack.json` gets `"reviewedBy"`.

A hand-written pack is a good start. The aim is for the provider to publish it, so the knowledge comes from
the people who own the service.

## 4. Publishing a pack for a service you own

If other teams call your service, publish its pack so they don't each write their own:

1. Write `docs/context/consumers/README.md`: how to call it, permissions, errors, limits, versioning. Mark it,
   and any other page callers need, with `audience: consumers` in the frontmatter.
2. Optionally add `.ai-kit/pack.json` with `{ "name", "owner", "api": [<contract files>] }`. Without it,
   files named `*openapi*`, `*swagger*` or `*asyncapi*` are taken.
3. Run `node .ai-kit/context-tools.cjs pack --version 1.4.0 --out <dir>`. It copies those pages and
   contracts, drops anchors into your code, refuses anything that looks like a secret, and writes `pack.json`
   with the version and commit.
4. Publish the result where callers get it, usually a pull request to the organisation context repo
   (`external/<name>/`), whenever a release changes the API or the rules for callers. `/context-external
   publish` walks you through it.

## 5. How a story uses it

`/story-start` reads the catalogue. For every external service the story's repo calls, it reads the
pack's `README.md`, the pages for the endpoints the story uses, and `our-usage.md`. The pack's rules
(permissions, what to do on failure, limits) bind the plan, and the plan names the pack version it relied
on.

If a story calls a service that has no pack, `/story-start` says so and offers `/context-external create`
before planning.

Outside a story, the `AGENTS.md` line points the agent to the pack, and `pages-for` finds `our-usage.md`
through your class names.

## 6. Updating it, and what the checks do

| When | What happens |
| --- | --- |
| Any time | `context-tools external` lists each pack: version, owner, missing parts (`pack.json`, `README.md`, `our-usage.md`), a catalogue version that doesn't match, anything that looks like a secret, and whether the source has a newer version |
| The provider publishes a new version | `context-tools external ciam-service --sync` updates the copy (keeping `our-usage.md`) and records the version in `catalog.json` |
| The update renames or removes a field, event or endpoint your pages name | `names` lists each page and line still naming it, and so does the commit check on the update. The code change becomes a story |
| Your code that calls it changes | `our-usage.md` names your classes, so a commit that removes one warns, like any page |
| Always | The pack's own pages aren't checked against your code: their names and anchors point into the provider's code |

## 7. Example: an authorization service

A story: "Only users with the right permission may cancel an order." The orders service must ask the
organisation's authorization service. Without its pack, the agent has to guess:
- the permission name;
- the endpoint and its fields;
- what to do when the service is down;
- how long a decision may be cached.

Its pack (`context/external/ciam-service/README.md`) says:

```markdown
## How to call it
- `POST /api/v1/ciam/permissions/check` with `subjectId`, `permission`, `resourceId`; returns `allowed`.

## Rules for callers
- Permission names are `<domain>:<action>`: cancelling an order is `orders:cancel`.
- Never decide from the roles in the login token; always ask `permissions/check`.
- On a 5xx or a timeout over 800 ms, deny (fail closed).
- A decision may be cached for at most 60 seconds, per subject and resource.
```

and your `our-usage.md` says:

```markdown
- orders-service calls it through `PermissionClient.check`; base URL `ciam.base-url`, timeout 800 ms.
- `PermissionCache` keeps decisions for 30 seconds.
```

The plan from `/story-start` then calls `PermissionClient.check` with `orders:cancel`, denies on failure,
and tests both cases.

## 8. Commands

| Command | What it does |
| --- | --- |
| `/context-external create <service>` | Writes the pack and `our-usage.md` for a service you call, and registers it |
| `/context-external publish` | Publishes your own service's pack for its callers |
| `/context-external update <service>` | Updates the copy and fixes what the update made untrue |
| `node .ai-kit/context-tools.cjs external [<service>] [--sync]` | Lists packs and versions; updates from the source |
| `node .ai-kit/context-tools.cjs pack [--version <v>] [--out <dir>]` | Provider side: builds the pack |
| `node scripts/hub.mjs map` / `status` | The system map and status, with external services |

## 9. Limits

- **A hand-written pack is only as good as its sources.** Until the provider reviews it, treat it as your
  team's understanding, not the provider's promise. `pack.json` says whether it has been reviewed.
- **Updates come from a folder.** `--sync` reads a published pack from a path: the organisation context repo,
  or a provider repo cloned next to yours. Fetching from a package feed or a URL isn't built.
- **The organisation layer doesn't distribute packs yet.** `install.mjs --org` copies org rules but not
  `external/`. Until it does, copy an organisation pack into the home repo and set `source` to the org repo
  folder, so `--sync` keeps it current.
- **Meaning, not names.** As elsewhere in the kit, a rule that changes while every name stays the same (the
  cache limit drops from 60 to 30 seconds) is caught only by whoever reads the pack after the update.
