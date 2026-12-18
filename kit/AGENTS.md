# ctx kit

This folder is the ctx kit, not an application. Put it next to the repositories it is for and open it in your
coding agent to set up, upgrade or check the kit for them.

When the person asks to set up, install, upgrade or check the kit, to add a repo or an agent, or asks what to do
here, follow [SETUP-AGENT.md](SETUP-AGENT.md) from step 1. In that guide `<kit>` is this folder, and the repos
are in the folder that holds it.

- The same guide is the `ctx-setup` agent in GitHub Copilot, `/ctx-setup` in Claude Code and `$ctx-setup` in
  Codex. Saying "set up the kit" is enough.
- Every change goes through `node setup.mjs` in this folder. Do not edit, move or copy files in this folder while
  setting up.
- The setup writes to the repos next to this folder, outside the folder that is open, so the agent may ask for
  approval before it runs a command. That is expected.
- This file, `CLAUDE.md`, `.github/agents/ctx-setup.agent.md`, `.claude/skills/ctx-setup/` and
  `.agents/skills/ctx-setup/` only serve someone who opens this folder. The installer never copies them into
  repos.
