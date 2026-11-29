# External context: context packs

Kit 2.9 · for developers and tech leads whose code calls services they do not own, or must follow documents
that come from outside the team.

Your code calls services another team owns, such as an authorization service, a customer-identity service
or a notification service, and vendor products like an identity provider. Their code is not in your
workspace, so neither the agent nor the kit's checks can read it. This page explains how the kit handles
them. The owner publishes a short **context pack**, you keep one read-only copy, and your own notes on how
you call the service sit next to it.

The same works for **reference documents** your code must follow but does not call: a partner's file format,
a regulation, a vendor's integration guide, another team's rules for its library. And it works from whatever
you have: a ten-line note, a Markdown page, a PDF, a Word document or an API contract.

## Contents

0. [Quick start: you have a file](#0-quick-start-you-have-a-file)
1. [What a context pack is](#1-what-a-context-pack-is)
2. [Where it lives](#2-where-it-lives)
3. [Creating a pack from what you have](#3-creating-a-pack-from-what-you-have), and [sharing it](#3b-sharing-a-pack-you-wrote)
4. [Publishing a pack for a service you own](#4-publishing-a-pack-for-a-service-you-own)
5. [How a story uses it](#5-how-a-story-uses-it)
6. [Updating it, and what the checks do](#6-updating-it-and-what-the-checks-do)
7. [Example: an authorization service](#7-example-an-authorization-service)
8. [Commands](#8-commands)
9. [Limits](#9-limits)

## 0. Quick start: you have a file

You have something about a service or a document from outside: a note someone sent, a PDF, an OpenAPI file,
a page you wrote yourself. Any format, any size.

| | |
| --- | --- |
| **You say** | `/ctx-external create ciam-service` (or "I have a context file for ciam-service") |
| **The agent asks** | Is it a service you call or a document you follow? Who uses it: one repo, several repos of the product, several products? |
| **It creates the folder and tells you where to put the file** | `context/external/ciam-service/sources/` in the home repo (`docs/context/external/ciam-service/sources/` in a single repo). Put the file there, or attach it in the chat and it saves it there for you |
| **The agent does** | Reads the file as the reference, checks it for passwords or keys, and writes a short `README.md` from it. A short, clear file is used nearly as it is. It also writes `our-usage.md` (how your code calls it), registers it in the catalogue, and adds one line to `AGENTS.md` |
| **You review** | The README and the "Unverified" list; then the owner team confirms it |

**Even simpler: just drop the file** into `context/external/` in the home repo (`docs/context/external/` in a
single repo) and open a chat. The chat-start note says a file is waiting, and the agent offers to turn it into
a pack: it reads the file, says what it thinks it is, confirms the name with you, makes the folder and moves
the file into `sources/`. Attaching the file in a chat with "here is the context for <name>" works too.

Your original file stays in `sources/` exactly as it came, as the reference the README cites. If you just
want the folder first: `node .ai-kit/context-tools.cjs external <name> --new`. Setup asks this too
(question 12), and `context-tools next` reminds you when a folder has files but no pack yet.

## 1. What a context pack is

A pack is to knowledge what an API contract is to code: what a service promises the teams that call it.

```
ciam-service/
├── pack.json      name, version, owner team, source, reviewedBy
├── README.md      what it does, how to call it, rules for callers, errors   ← the agent reads this first
├── api/           its OpenAPI / AsyncAPI contract
├── pages/         more for callers when the README would get long: permissions, limits, events
├── sources/       YOURS: the files you were given, kept exactly as they came
└── our-usage.md   YOURS: how your code calls it, naming your classes and settings
```

`pack.json` says which kind it is: `"kind": "service"` (the default: something your code calls) or
`"reference"` (a document your code follows: a file format, a regulation, a vendor guide). A reference has no
`api/`; its README says what your code must follow and when to read it, and each rule names the source file
it comes from.

A pack covers what callers need: endpoints, fields, events, permission names, what to do when the service
fails, limits, and error codes. It leaves out the provider's internals: its classes, its tables, how it
works inside.

Everything except `our-usage.md` and `sources/` belongs to the provider. You keep it as a read-only copy and change it only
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

## 3. Creating a pack from what you have

![Creating, publishing and updating a context pack](docs/images/external-context-flow.png)

Ask the agent: `/ctx-external create ciam-service`. It works through these steps:

1. **What and where.** It asks whether it is a service or a document, proposes the level from the table
   above, creates the folder, and tells you to put your files in its `sources/` (or attach them).
2. **A published pack first.** If the provider has published one (in the organisation context repo, or as
   their repo's build output), it copies that and records the source.
3. **Otherwise, from the best sources it can get:**
   - the provider's API contract (attach the OpenAPI file);
   - the files in `sources/` (read first), and anything you paste;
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

## 3b. Sharing a pack you wrote

Another team or product calls the same service: give them your pack instead of each team writing one.
`/ctx-external share ciam-service`:

1. Checks it is ready: no warnings, a short Unverified list, nothing in `sources/` confidential to your team.
2. Copies the folder **without** `our-usage.md` (it names your code, not theirs) to where they read it: the
   organisation context repo (`external/ciam-service/`, by a pull request you raise), or straight into the
   other product's home repo.
3. Tells you what they do: add it to their `catalog.json` with `"source"` pointing at the shared copy, write
   their own `our-usage.md`, and run `external ciam-service --sync` when it changes. Point your own
   `"source"` at the shared copy too, so everyone updates from one place.

When the team that owns the service takes it over, they publish it (section 4) and the shared copy follows
theirs.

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
   (`external/<name>/`), whenever a release changes the API or the rules for callers. `/ctx-external
   publish` walks you through it.

## 5. How a story uses it

`/ctx-story-start` reads the catalogue. For every external service the story's repo calls, it reads the
pack's `README.md`, the pages for the endpoints the story uses, and `our-usage.md`. The pack's rules
(permissions, what to do on failure, limits) bind the plan, and the plan names the pack version it relied
on.

If a story calls a service that has no pack, `/ctx-story-start` says so and offers `/ctx-external create`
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

The plan from `/ctx-story-start` then calls `PermissionClient.check` with `orders:cancel`, denies on failure,
and tests both cases.

## 8. Commands

| Command | What it does |
| --- | --- |
| `node .ai-kit/context-tools.cjs external <name> --new` | Creates the folder and says where to put the files you have |
| `/ctx-external create <name>` | Writes the pack and `our-usage.md` from your files (a service you call, or a document you follow), and registers it |
| `/ctx-external share <name>` | Gives a pack you wrote to another team or product |
| `/ctx-external publish` | Publishes your own service's pack for its callers |
| `/ctx-external update <service>` | Updates the copy and fixes what the update made untrue |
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
