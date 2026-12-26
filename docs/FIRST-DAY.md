# First day

You join a team whose repositories already use the kit. You need Git, Node 20 or newer, and Claude Code or GitHub Copilot, signed in.

## 1. Clone the repository you work in

As always. You do **not** clone the product context: the kit fetches it by itself, with the Git sign-in you already have.

## 2. Install the plugin, once

`<kit>` is the address of the kit repository. Your team tells you.

| Tool | Do this |
| --- | --- |
| Claude Code | In a terminal: `claude plugin marketplace add <kit>` and then `claude plugin install ctx@ctx-kit` |
| Copilot in VS Code | Command palette, **Chat: Install Plugin from Source**, paste `<kit>`. Older versions need the setting `chat.plugins.enabled` |
| Copilot command line | `copilot plugin marketplace add <kit>` and then `copilot plugin install ctx@ctx-kit` |

If your organisation does not allow plugins, the commands are files in the repository and this step falls away.

## 3. Check that it works

Open the repository in your tool and type `/ctx`. You see four commands. Then, in a terminal in the repository:

```
node .ctx/ctx.mjs sync
```

It prints "Product context is up to date". If not, it says which address you cannot open. Everything else still works, without the links to other applications.

## 4. Look around

- `docs/catalog/application.md`: what this application is, with its architecture picture. In VS Code open the preview (Cmd or Ctrl, Shift, V).
- Ask: `/ctx-explain What happens when a customer is locked?`
- Ask: `/ctx-architecture Who depends on this application?`

## 5. Your first piece of work

```
/ctx-work Support staff must see why a customer was locked
```

It looks up the context, asks you what the code cannot answer, makes the change, runs the tests and ends with `READY FOR REVIEW` and a text for the pull request. You read
the change and push it, as always. The catalogue files in the change are updated by the kit: commit them too.

## Good to know

| Question | Answer |
| --- | --- |
| Several repositories open at once? | Fine with the plugin. The commands are there once, and the hooks look at the repository of the file that is changed |
| I do not see the commands | Without the plugin they only load when the repository itself is opened, not its parent folder. Open the repository, or install the plugin |
| The tool says "look up the context" before the first change | That is the edit hook. It speaks once per chat |
| I corrected the AI | Say "save this as a rule". It shows you the text and asks before it writes |
| How do I call the reviewer? | Claude Code: `@ctx:ctx-reviewer` (as files: `@agent-ctx-reviewer`). Copilot: choose `ctx-reviewer` in the agent list, or write "use the ctx-reviewer agent" |
| What did it look up? | `node .ctx/ctx.mjs report` |
