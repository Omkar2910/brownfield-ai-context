# Teams that already have a setup

Nobody has to start again. Install the kit on a branch, then look at what is already there. The install adds its own files and one block in `AGENTS.md`, and
leaves everything else alone:

```
node install.mjs <repo> && cd <repo> && node .ctx/ctx.mjs adopt
```

`adopt` lists the AI files in the repo (`AGENTS.md`, `CLAUDE.md`, Copilot instructions, Cursor rules, skills, agents, other Markdown for AI) and what is wrong in
them: commands that do not exist, moved paths, renamed classes. Rules that contradict each other are for a person to spot.

## Three ways to join

| The team has | Do this |
| --- | --- |
| Nothing | Install, then "set up the context kit in this repo" |
| Own instructions and skills | Keep them. The kit adds one block to `AGENTS.md` and three skills with names that start with `ctx-`. Repair what `verify` finds |
| A full framework or plugin of their own | Use only the helper: call `impact`, `check` and `done` from their own workflow, and delete the three `ctx-` skills |

The last way is fine. The helper is the part worth sharing. If a team's own flow does better on its own closed tickets, take the idea into the kit.

**Two flows at once is the thing to avoid.** If the team's own skill also answers "do this ticket", the AI tool picks one by chance. Keep one, and say which in `AGENTS.md`.

## Apps with many screens and many documents

Some teams keep a Markdown file per screen or component. Before you keep it, ask what it says that the code does not.

| Content | Where it belongs |
| --- | --- |
| Props, inputs, folder layout | Nowhere. The code says it, and `components <words>` finds the component |
| Which component to use for what | One rules file for the whole app, under 100 lines |
| Spacing, colour, type | The theme or token file. Name that file in `AGENTS.md`. Better still, a lint rule |
| Why a screen behaves in an odd way | A fact, with the screen's folder in `applies` |
| Designs | A link in the ticket. The open points go to the designer |

Move one area at a time. `verify` tells you which of the old documents are already wrong, and those are the first to go.

If the documents are read by people too, leave them where they are and leave them out of `AGENTS.md`.
