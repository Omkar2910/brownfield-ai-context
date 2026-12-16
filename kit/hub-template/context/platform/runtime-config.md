---
type: Context Page
status: draft
dimension: operations
owner: "<platform team>"
verified: []
---
# Platform rules: runtime configuration

> Template. Replace with your platform's real rules. Keep each rule short and give the reason. The home
> repo's `AGENTS.md` sends the agent here for any story that adds or changes a config property, an
> environment variable, a profile, a feature flag or where a secret comes from.

- **Where config comes from, in order:** <for example: the config server (`<config-repo>/config/<service>.yml`),
  then environment variables, then application.yml in the service>. A value set in a later place wins.
  Why: the same build runs in every environment; only config changes.
- **New property:** add it with a safe default in the service's own config file and document it in
  <the config repo, or the service's docs/context/operations.md>. Never read a property that has no default in
  local runs.
- **Environment variables** are named `<SERVICE>_<GROUP>_<NAME>` in upper case. UIs get runtime values from
  <for example assets/env.json served by the shell>, never from values baked in at build time.
- **Secrets** (passwords, keys, tokens) come only from <the secret store>, never from a config file, a default
  or a log line.
- **Feature flags** are read through <the flag client>, default off, and removed in the story after the
  feature is fully on.
- **Profiles:** <list them, for example local, dev, prod>; code never checks the profile name to
  change behaviour, it reads a property instead.
