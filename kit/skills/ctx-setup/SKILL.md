---
name: ctx-setup
description: Install the context kit in one or several repositories, update it to a newer version, or take it out. Use it for "set this up", "set up the kit", "install the kit from this folder", "update the kit", "remove the kit". It adds the program, the skills and the reference pages, and changes no code. The pages about the application are written afterwards by ctx-create-context.
---

# Install or update the kit

No `.ctx` folder in the repository means that the kit is not installed there. A `.ctx/manifest.json` names the version that is installed.

## 1. Find the installer
It is `install.mjs`, two folders above this file. Its version is in `.claude-plugin/plugin.json` next to it. In an unpacked zip that is `<kit folder>/kit/install.mjs`.
Not there? Then this skill was copied without the kit. Ask for the folder where the kit was unpacked.

The kit folder must lie **outside** the repositories, best next to them:

```
workspace/
  context-kit/     the unpacked kit, not part of any repository
  orders/          a repository of the team
  shop-web/        another one
```

## 2. Ask which repositories
One Git repository is open: that one. Several: ask with choices, all of them first. The kit's own folder is never one of them. Not a Git repository: say so, because the kit needs Git.

## 3. Show, then install
1. `node <install.mjs> <repository> [<repository> ...] --dry-run` writes nothing. Tell the person in three lines what will be added, changed and kept.
2. The repository has changes that are not committed? Say so, and let the person commit them first, so that the kit is a commit of its own.
3. After their yes: make a branch such as `chore/context-kit` in each repository, and run the command without `--dry-run`.

| Situation | Add |
|---|---|
| The kit came as a zip, or some people have no plugin | `--files`: skills, agents and hooks are copied into the repository, so everybody who pulls has them |
| Everybody can reach the kit's Git address | nothing: the repository names the plugin, and each person installs it once |
| Only one tool is used | `--tools claude` or `--tools copilot`. Without it both are set up |
| The folder above the repositories is opened as one workspace | `--workspace`: writes `AGENTS.md` there and copies the skills and agents to it, so that the tool knows the repositories and the commands |

It needs no pipeline and no server. Node 20 or newer and Git must be there.

## 4. Check
`node .ctx/ctx.mjs doctor` in each repository. Repair what it calls `FIX`. Then `git status`: only the kit's files, `AGENTS.md`, `CLAUDE.md`, `.gitattributes`, `docs/catalog/` and settings of the AI tools are new or changed. Show the list. Commit only when the person says so.

## Update
The same command with the newer kit. It keeps `.ctx/config.json`, everything that people wrote in `docs/catalog/`, the text of the team in `AGENTS.md`, and reference pages that the team changed. It says `kept` for each of its files that was edited here, and for a skill or agent of the team that has the same name: show those to the person. Then `node .ctx/ctx.mjs verify`.

## Take it out
`--remove`. Pages that hold text by people stay. `--force` deletes them too: only when the person asks for exactly that.

**Then suggest one next step, and wait:** after a first installation, create the context (`ctx-create-context`). It can start in this chat. Your tool does not list it yet? Read `../ctx-create-context/SKILL.md`, next to this folder. After an update: a new chat, so that the tool reads the new skills.
