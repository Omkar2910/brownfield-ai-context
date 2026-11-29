---
type: external-usage
status: draft
owner: <our team>
verified: []
---
# How we call <service-name>

Pack version relied on: <x.y>. Pack: `README.md` next to this page.

| Our repo | Calls it through | For |
| --- | --- | --- |
| <repo> | `<OurClient.method>` | <what> |

- Settings: `<our.config.key>` (base URL), timeout `<n>` ms, retries `<n>`.
- Caching: we cache `<what>` for `<n>` s in `<OurCache>` (the pack allows at most <n> s).
- On failure: `<OurClient.method>` <what we do>, matching the pack's rule.

## Unverified
