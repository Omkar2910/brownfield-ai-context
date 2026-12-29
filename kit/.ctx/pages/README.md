# How the context pages are built

Each file here is the reference page for one page of the context. It says which parts the page has, in which order, who fills them, and shows an example. The program (`node .ctx/ctx.mjs catalog`) and the skills both work from these files.

| Kind of page | Filled by | Reference pages |
|---|---|---|
| The file that is read in every chat | The AI tool, then the team | [agents.md](agents.md) |
| Pages made from the code, with written parts | The program fills the lists. The AI tool writes the explanations | [application.md](application.md), [architecture.md](architecture.md), [data.md](data.md), [table.md](table.md), [api.md](api.md), [screens.md](screens.md), [security.md](security.md), [operations.md](operations.md), [testing.md](testing.md) |
| Pages made from the code only | The program | [events.md](events.md), [components.md](components.md), [styling.md](styling.md), [config.md](config.md), [health.md](health.md) |
| Pages with rows | The AI tool writes the rows, a person confirms them | [rules.md](rules.md), [traps.md](traps.md), [patterns.md](patterns.md), [glossary.md](glossary.md), [decisions.md](decisions.md), [flows.md](flows.md) |
| A page about one feature | The AI tool | [feature.md](feature.md) |

## Written parts
In a page made from the code, a written part has its place between two marks. In the file they are comments, so that nobody sees an empty part:

```markdown
<!-- written: What it is for -->
Takes orders from the shop and passes them to the warehouse (OrderController.java:41). It does not calculate prices: that is `pricing`.

Status: code
<!-- /written -->
```

- Write only between the marks. No heading: the program adds it. Everything outside is made new each time.
- Each statement names its place as `File.java:88`. At least one place in each part. Read the place before you name it.
- The last line is `Status: code`, or `Status: confirmed <name> <date>` after a person said yes to this text.
- What the code does not say is "not known from the code". Never a guess.
- Do not repeat a list of the program. Explain what it cannot show.
- Then `node .ctx/ctx.mjs save`. It checks each place, prints the code line behind each new one so that you can compare, puts the part where it belongs, and remembers the code. When that code changes, the part is named.

## Pages with rows
`start` and `impact` show only the rows that fit the work. Write short rows. A page without rows is not needed.

- `Where` is `File.java:88` or `File.java:88-92`, a file, a folder with `/` at the end, or a class. Several are separated by commas.
- `Status` is `code` (seen in the code, nobody asked), or `confirmed <name> <date>` after a person said yes, for example `confirmed Ana Silva 2027-01-31`.
- Ids stay forever.
- Never write a name because it stands somewhere else: a confirmed rule does not confirm the trap you made from it. Nobody there to ask: everything is `code`.
- A fact the kit already shows is written as it is: `impact` names the applications that read a table, so name them.
- After writing: `node .ctx/ctx.mjs save`. Later, line numbers follow the code, and a row whose code changed is named.

## Changing a page for your team
Edit the file here and commit it. You can add a written part, move a part, change its instructions, or take out a written part you do not want. Then run `node .ctx/ctx.mjs catalog`. A part that the program fills can be moved but not taken out, because the lookups read it. An update of the kit leaves edited files alone. To go back to the original, delete the file and run the installer again.
