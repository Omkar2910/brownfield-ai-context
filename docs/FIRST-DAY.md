# First day

You join a team whose repositories already use the kit. You need Git, Node 20 or newer, and Claude Code or GitHub Copilot, signed in.

## 1. Once: get the commands

Many people skip this step: when your organisation installs the plugin for everyone, or when your repositories carry the commands as files, they are already there. Clone your
repository as always, open it in your AI tool and type `/ctx`. You see four commands? Go to step 2.

Otherwise, once per person. `<kit>` is the address of the kit repository. Your team tells you.

| Tool | Do this |
| --- | --- |
| Claude Code | In a terminal: `claude plugin install ctx --marketplace <kit>` |
| Copilot in VS Code | Command palette, **Chat: Install Plugin from Source**, paste `<kit>`. Older versions need the setting `chat.plugins.enabled` |
| Copilot command line | `copilot plugin marketplace add <kit>` and then `copilot plugin install ctx@ctx-kit` |

## 2. Say what you want

In your own words. You do not have to know the commands:

| You write | What starts |
| --- | --- |
| "the order page is slow, fix it", "need a new field here", a ticket number | `ctx-work`: finds the right files and rules, asks what the code cannot answer, changes, tests, ends with `READY FOR REVIEW` |
| "what does this repo do", "why does this fail", a pasted error | `ctx-explain`: an answer with file and line |
| "show me the big picture", "draw the data model" | `ctx-architecture`: a picture made from the code |
| "extract the business rules", "which rules does this app have" | `ctx-discover` writes them down with file and line, and asks you what the code cannot say. Later questions are answered from that page |
| "write down the known traps", "write the glossary", "which libraries do we use", "write down the main flows" | `ctx-discover`: writes the rows with their place in the code, you confirm them |
| "remember: we never delete orders", "refresh the context" | `ctx-discover`: saves the rule after your yes, or makes the pages new in all open repositories |
| "how ready are we for AI" | `ctx-discover`: the readiness page, and the smallest next steps |

The tool chooses by itself, so it can also choose wrongly or not at all. Then type the command in front of your sentence: `/ctx-work the order page is slow`.

You read the change and push it, as always. The catalogue files in the change are updated by the kit: commit them too.

## Skills and agents
A skill holds the steps. An agent is who carries them out. You can work with the skills alone.

| Agent | For | Claude Code | Copilot in VS Code |
| --- | --- | --- | --- |
| `ctx-dev` | A story from start to finish, following `ctx-work` | Start with `claude --agent ctx-dev` | Choose it in the agent list of the chat |
| `ctx-analyst` | Reads a large application and returns rules and questions | The skill starts it. By hand: `@agent-ctx:ctx-analyst` | The skill starts it, or write "use the ctx-analyst agent" |
| `ctx-reviewer` | Fresh review of a finished change | The skill asks for it on risky work. By hand: `@agent-ctx:ctx-reviewer` | The same, or choose it in the list |

Installed as files instead of the plugin, the names are without `ctx:`. Do not call `ctx-dev` with `@`: it then works in the background of your chat and cannot ask you anything.

## Good to know

| Question | Answer |
| --- | --- |
| Something does not work | `node .ctx/ctx.mjs doctor` says what is not right and how to repair it |
| It says `WEAK MATCH` | The words of your request are not in the code. Say which screen or message you mean. A word your team uses belongs into `glossary.md` |
| Several repositories open at once? | Fine with the plugin. Run `node .ctx/ctx.mjs workspace` once, so that the tool also knows them when you open the folder above. The commands are there once, and the hooks look at the repository of the file that is changed |
| I do not see the commands | Without the plugin they load when the repository itself is opened. For the folder above, run `node .ctx/ctx.mjs workspace` once: it copies them there |
| The tool says "look up the context" before the first change | That is the edit hook. It speaks once per chat |
| I corrected the AI | Say "save this as a rule". It shows you the text and asks before it writes |
| Links to other applications are missing | Open their repositories next to yours: they are read directly. Or ask for the product context of your product. `node .ctx/ctx.mjs sync` says whether it can be reached |
| The pages are behind the code | `start` says so, and uses the code as it is now. `node .ctx/ctx.mjs refresh` makes the pages of all open repositories new |
| Who checked this page? | It says so at the top, with what is different since then. `node .ctx/ctx.mjs review` lists all pages |
| Where can I look around myself? | `docs/catalog/architecture.md`, with pictures from the outside to the inside. One table: `docs/catalog/data/<table>.md`. Screens: `components.md` and `styling.md`. In VS Code open the preview (Cmd or Ctrl, Shift, V) |
| What did it look up? | `node .ctx/ctx.mjs report` |
