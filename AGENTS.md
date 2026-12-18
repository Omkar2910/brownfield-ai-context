# ctx kit

This folder is the ctx kit itself, not an application. People open it in their coding agent to set up, upgrade
or check the kit for the repositories in the folder around it.

## Setting up the kit
When the person asks to set up, install, upgrade or check the kit, to add a repo or an agent, or asks what to do
here, follow [kit/SETUP-AGENT.md](kit/SETUP-AGENT.md) from step 1. In that guide `<kit>` is this folder, and the
repos are normally in the folder that holds it.

- The same guide is the `ctx-setup` agent in GitHub Copilot, `/ctx-setup` in Claude Code and `$ctx-setup` in
  Codex. Saying "set up the kit" is enough.
- Every change goes through `node kit/setup.mjs`. Do not edit, move or copy files in this folder while setting
  up.
- The setup commands write to the repos next to this folder, which is outside the folder that is open. The agent
  may ask for approval before it runs them. That is expected.

## Changing the kit
- `kit/files/`, `kit/optional/`, `kit/hub-template/` and `kit/org-template/` hold templates that the installer
  copies into repos. The files at this folder's root (`AGENTS.md`, `CLAUDE.md`, `.github/agents/ctx-setup.agent.md`,
  `.claude/skills/ctx-setup/`, `.agents/skills/ctx-setup/`) only serve someone who opens this folder. They are
  never installed.
- Run `bash tools/test-kit.sh` after a change.
- Teams across the organisation read this repository, so write every document in it for any team.
