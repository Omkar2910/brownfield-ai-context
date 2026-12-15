---
type: external
audience: consumers
status: draft
owner: <provider team>
verified: []
---
# <service-name>

<One sentence: what it does for callers.> Owner: <team>, contact <channel>. API version: <x.y>.

## How to call it
- `<METHOD /path>` with `<field>`, `<field>`; returns `<field>`. Contract: `api/<file>.yaml`.
- Authentication: <how callers authenticate, e.g. a service token from the identity provider>.

## Rules for callers
- <Rule naming the endpoint or field, e.g. "Ask `POST /permissions/check`; never decide from token roles">.
- <What to do when it fails, e.g. "On a 5xx or a timeout, deny (fail closed)">.
- <Limits: timeouts, rate limits, what may be cached and for how long>.

## Errors
| Code | Meaning | What the caller does |
| --- | --- | --- |
| `<CODE>` | <meaning> | <action> |

## Versioning
<How breaking changes are announced; how long an old version keeps working.>

## Unverified — confirm with <owner>
