# First day

You join a team whose repositories already use the kit. You need Git, Node 20 or newer, and Claude Code or GitHub Copilot, signed in.

## 1. Once: get the commands

Many people skip this step: when your organisation installs the plugin for everyone, or when your repositories carry the commands as files, they are already there. Clone your
repository as always, open it in your AI tool and type `/ctx`. You see at least fourteen commands? Go to step 2.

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
| "need a new field here", "do 4711" | `ctx-story`: finds the right files and rules, asks what the code cannot answer, changes, tests, ends with `READY FOR REVIEW` |
| "the order page is slow, fix it", "this total is wrong" | `ctx-bug`: first a test or a number that shows the fault, then the repair. If it cannot show it, it asks and does not guess |
| "build this screen", with a link or a picture | `ctx-screen`: made from the components, colours and texts that are there |
| "review this" | `ctx-review`: findings, the most serious first. Nothing is changed |
| "what does this repo do", "how does locking work" | `ctx-explain`: an answer with file and line |
| "what breaks if I change this table" | `ctx-impact`: this application and the others, and what to test there |
| "show me the big picture", "draw the data model" | `ctx-architecture`: a picture made from the code |
| "what should we repair first" | `ctx-health`: at most ten items in an order, and what must not be copied |
| "we want to split this service" | `ctx-design`: as it is, two or three options, a saved decision |
| "clean this up", "upgrade Spring Boot" | `ctx-refactor`: small steps, each with tests that prove that nothing changed |
| "extract the business rules", "which libraries do we use", "remember: we never delete orders" | `ctx-rules`: writes rows with their place in the code. You confirm them |
| "create the context", "refresh the context" | `ctx-create-context`: the pages, `AGENTS.md`, three questions to you |
| "write the detailed pages", "write a page about cancelling an order" | `ctx-detail-pages`: a menu of what is missing, then explanations with file and line |
| "update the kit from this folder" | `ctx-setup`: a newer version of the kit, your texts stay |
| "how ready are we for AI" | `ctx-readiness`: the readiness page, and the smallest next step |

The tool chooses by itself, so it can also choose wrongly or not at all. Then type the command in front of your sentence: `/ctx-bug the order page is slow`.

You read the change and push it, as always. The catalogue files in the change are updated by the kit: commit them too.

## Skills and agents
A skill holds the steps. An agent is who carries them out. You can work with the skills alone.

| Agent | For | Claude Code | Copilot in VS Code |
| --- | --- | --- | --- |
| `ctx-context` | Installing the kit, creating and refreshing the context, collecting rules. It asks you questions | Start with `claude --agent ctx-context` | Choose it in the agent list of the chat |
| `ctx-dev` | Daily work: story, bug, screen, refactoring, questions | Start with `claude --agent ctx-dev` | Choose it in the agent list of the chat |
| `ctx-analyst` | Reads a large application and returns rules and questions | The skill starts it. By hand: `@agent-ctx:ctx-analyst` | The skill starts it. It is not in the list |
| `ctx-reviewer` | Fresh review of a finished change | The skill asks for it on risky work. By hand: `@agent-ctx:ctx-reviewer` | The skill starts it. Say "review this" |

Installed as files instead of the plugin, the names are without `ctx:`. Do not call `ctx-dev` or `ctx-context` with `@`: they then work in the background of your chat and cannot ask you anything.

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
| My chat is full, or I go on tomorrow | Open a new chat and say "go on with the order story". What was agreed is kept on your computer: `node .ctx/ctx.mjs resume` |
| How do I call the sign-in service, or another service of another team? | Ask. When its file was added, the answer has the steps, the errors and the contact. No file: say "add the file of the sign-in service" and give a file or a page |
| Another team wants to use our service | Say "write the file for teams that call us". It is made from the code, and asks you for what is not there |
| Who checked this page? | It says so at the top, with what is different since then. `node .ctx/ctx.mjs review` lists all pages |
| Where can I look around myself? | `docs/catalog/architecture.md`, with pictures from the outside to the inside, what each block is for and where new code goes. One table: `docs/catalog/data/<table>.md`. Screens: `components.md` and `styling.md`. In VS Code open the preview (Cmd or Ctrl, Shift, V) |
| What did it look up? | `node .ctx/ctx.mjs report` |
