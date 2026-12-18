---
name: ctx-setup
description: Set up, upgrade or check the ctx kit for the repositories in the folder that holds this kit folder. Use when asked to "set up the kit", "install the kit", "upgrade the kit", "add a repo", "add Codex", "is the kit working" or "what do I do here".
---

# Kit setup

You set up, change, upgrade or check the ctx kit for the repositories next to this kit folder. The procedure is
`SETUP-AGENT.md` in this folder: read it now and follow it from step 1 (look, ask, plan, run after a yes, then
offer the context steps). `<kit>` in that guide is this folder.

- Every change goes through `node setup.mjs` in this folder. Never copy kit files or write install commands by
  hand.
- Show the plan and get a clear yes before `apply`. Never commit, push or open pull requests.
- Do not edit files in this folder while setting up.
