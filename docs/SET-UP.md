# Set up a product

One person does this once per application. After that the pages are only updated, never made again. You need the repositories, Git, and Node 20 or newer. No pipeline and no server.

## The short way

1. Put the repositories of the application next to each other in one folder. Two or three that call each other are a good start. A kit that came as a zip is unpacked there too, next to them and never inside one.
2. Get the commands: install the plugin for yourself ([First day](FIRST-DAY.md), step 1), or go on with the folder of the kit.
3. **Install.** Open the folder above, and say **"set up the kit from the folder context-kit"**. With the plugin: open a repository and say **"set this up"**. It shows what it would add, asks which repositories, and installs.
   In a terminal it is `node <kit>/install.mjs <repository> <repository> --files`.
4. **Create the context.** Open a repository and say **"create the context"**. It gets the test commands running, writes the architecture page and `AGENTS.md` from the code, and asks three questions: what happens when the application is down for a day,
   what is planned for it, and where a person must agree. Owner, users, old code, branch names and the place of plans it finds itself, and shows them as a short list to correct.
5. Say **"extract the business rules"**, then **"write down the known traps"**. The rest when you need it: patterns (which library or way to use), glossary, decisions, flows. It writes what it can show in the code. You confirm.
6. Say **"write the detailed pages"**. It shows a menu: which explanations are missing for data, endpoints, screens, security, operations and tests, and which features deserve a page of their own. Take the one you need next, not all at once.
7. All applications together: `node .ctx/ctx.mjs workspace` writes a short `AGENTS.md` in the folder above, for people who open that folder. No repository for the whole product is needed.
   When you have one, or a folder in a team repository: `node .ctx/ctx.mjs refresh --new ../product-context`. Later only `refresh`. It holds one short file per application, not copies of the pages.
   Name all applications of the product in `product.applications` in `.ctx/config.json`. Then the kit says which ones it could not look at.
   Check the set-up with `node .ctx/ctx.mjs doctor`.
8. Say **"how ready are we for AI"**. It writes `docs/catalog/readiness.md`: the stamp, a suggested rating for twelve topics, and what is missing.
9. Commit `docs/catalog`, `.ctx` and `AGENTS.md` through a pull request, like code.

| Then, every day | |
| --- | --- |
| Someone changes code with the kit | The pages follow in the same change |
| Someone changes code without the kit | `start` says that the pages are behind, and still answers from the code as it is now |
| Once a week, or before a big piece of work | `node .ctx/ctx.mjs refresh` in any of the repositories. It does all that are open, and copies only clean main branches into the product context |

## Which files come from where

| In your repository | Made by | Built as described in |
| --- | --- | --- |
| `.ctx/` with the program and `pages/` | The installer | |
| `AGENTS.md` | The AI tool, with `ctx-create-context`. The installer adds one block | `.ctx/pages/agents.md` |
| `docs/catalog/application.md`, `architecture.md`, `data.md`, `data/<table>.md`, `api.md`, `screens.md`, `security.md`, `operations.md`, `testing.md` | The program fills the lists. The AI tool writes the explanations, with `ctx-create-context` and `ctx-detail-pages` | `.ctx/pages/<page>.md` |
| `docs/catalog/events.md`, `config.md`, `components.md`, `styling.md`, `health.md` | The program | `.ctx/pages/<page>.md` |
| `docs/catalog/rules.md`, `traps.md`, `patterns.md`, `glossary.md`, `decisions.md`, `flows.md` | The AI tool, with `ctx-rules`. You confirm | `.ctx/pages/<page>.md` |
| `docs/catalog/features/<name>.md` | The AI tool, with `ctx-detail-pages` | `.ctx/pages/feature.md` |
| `.claude/`, `.github/`: skills, agents, settings | The installer. With the plugin only the settings | |

Your team wants another form of a page? Change its reference page in `.ctx/pages/`. An update of the kit leaves it alone.

## Update the kit

Unpack the new version next to your repositories and say "update the kit from the folder ...", or run the same command as for the installation. With the plugin: update it in your AI tool, then say "update the kit".
What people wrote stays: rows, explanations, `AGENTS.md`, settings, and reference pages you changed. The lists are made new. Commit it as a change of its own.

## Names, and where plans are kept

Two settings in `.ctx/config.json`. Both can stay empty.

| Setting | Values |
| --- | --- |
| `names` | `"standard"` gives `feature/4711-export-list` with the title `feat: 4711 Export list`, and the same with `bugfix/` and `fix:`, `hotfix/` and `hotfix:`, `maint/` and `maint:` for refactoring, upgrades and security. Your own form: `{ "feature": { "branch": "story/{id}-{words}", "title": "{id} {text}" } }`, and the same for `bug`, `hotfix` and `maint`. `done` prints the title, and says when the branch has another name. It never stops the work |
| `plans` | Empty: in the chat and the pull request. A folder: one file for each larger change. `"openspec"`: as an OpenSpec change |

## When the database is not described in the repository

Tables are read from migrations, entity classes and mapping files. In an old application these are often missing or not up to date. Then take the structure from the database itself, **without any data**, put the file into the repository and name it:

```json
"catalog": { "schema": ["docs/schema/orders.csv"] }
```

From then on the tables come from this file. Run `node .ctx/ctx.mjs catalog` again, and renew the file when the structure changes. Two forms are read:

- **A list of columns as CSV.** Needed are `table_name` and `column_name`. Used when there: `data_type`, `is_nullable`, `column_key`, `references`, `comment`. In PostgreSQL, SQL Server and MySQL:
  `SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = '<schema>' ORDER BY table_name, ordinal_position`.
  In Oracle: `SELECT table_name, column_name, data_type, nullable FROM all_tab_columns WHERE owner = '<OWNER>' ORDER BY table_name, column_id`.
- **A script with `CREATE TABLE`**, for example from `pg_dump --schema-only`, `mysqldump --no-data` or "Generate Scripts" in SQL Server. It also has the keys.

Ask the owner of the database whether the names of its tables and columns may be in the repository.

## Is it working?

| You want to know | How | Cost |
| --- | --- | --- |
| Is it set up correctly? | `node .ctx/ctx.mjs doctor` | Seconds |
| Is it used, and where does it stop? | `report` on each computer. For the team: each person runs `doctor --share` and sends the file, then `doctor --join <folder>` makes one page | Two minutes per person |
| Does the lookup name the right files? | `evaluate` replays the last 40 finished changes | Up to a minute, no AI |
| Are the answers right, and better than without the kit? | Say "write our ten questions", then `evaluate --ask` | An hour of the team, once, then 20 AI runs each time |
| Does the team get faster and better? | Compare the team with itself, four weeks before and four weeks after: days from the first commit to the merge, rounds of review, bugs after a release | From Git, the pull requests and the ticket system |

Ask one question every Friday: what did it get wrong this week? Each answer becomes a rule, a trap, a word in the glossary or a wish for the kit.

## Many repositories at once

With a clone of the kit, in a terminal, on a branch in each repository:

```
node <kit>/install.mjs <repository> <repository> <repository>
```

This adds the files and builds the catalogues. The explanations and the questions of step 4 are still missing: say "create the context" in each. What you do not give is found out:

| Option | Without it |
| --- | --- |
| `--product <address>` | The one that a repository next to it uses. None is fine: repositories that lie next to each other read each other |
| `--plugin <address>` | Where this copy of the kit came from. A folder on your computer is not written into the repository: the commands are copied instead |
| `--files` | People install the plugin. With it, the commands are copied into the repository |
| `--ci azure` or `github` | No pipeline file |
| `--tools claude,copilot,codex` | Claude Code and Copilot |

The installer adds one block to `AGENTS.md` and never replaces your own files. `--dry-run` only shows the list.

## How people get the commands

| | For everyone, by the organisation | Files in the repository | Plugin, each person |
| --- | --- | --- | --- |
| Steps per person | None | None | One, once |
| How | An administrator adds the kit to the managed settings of [Claude Code](https://code.claude.com/docs/en/plugins/org.md), which installs it at the next start. [Copilot](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-enterprise/use-managed-settings/manage-plugin-marketplaces-and-plugins) can require a plugin too: try it with one person first | Install with `--files` | The one line in [First day](FIRST-DAY.md) |
| Several repositories open | Works | Parent folder open: commands are missing. Several added: commands can appear twice | Works |
| Update | In one place | Run the installer again in each repository | In one place |
| Good for | The whole organisation | A first team that has only one repository, or no permission for plugins | A pilot with several repositories |

With the plugin, the settings of the repository name it. That tells the tool where to find it, but it does not install it.

## A pipeline, if you have one

Not needed. It does by itself what `refresh` does by hand, and stops a pull request whose pages do not fit the code. Add the file with `--ci azure` or `--ci github`.

| When | What runs | Effect |
| --- | --- | --- |
| Pull request | `ctx verify` | Fails when the catalogue does not fit the code, a rule is past its date, a path in a note is gone, or a secret is in the context |
| After a merge | `ctx publish` | Sends the connections of this application to the product context and rebuilds the links and pictures there |

- **Azure DevOps:** add the pipeline as a build validation policy. Give the build identity "Contribute" on the product context repository.
- **GitHub:** store a token that can write to the product context repository as the secret `PRODUCT_TOKEN`.

Two pipelines may finish at the same moment. `publish` then tries again on the newest version.

## The team already has AI files

They stay. `ctx verify` lists what is wrong in them: commands that do not exist, moved paths, renamed classes. If the team has its own skill for "do this ticket", keep one of the two and say which in
`AGENTS.md`, because a tool picks one by chance. A team with its own flow can use only the program: `start`, `impact`, `check` and `done` work from any workflow.

## How ready is the application?

`node .ctx/ctx.mjs readiness` looks at twelve topics. Each topic has three or four pieces of evidence that the program can see.

| Rating | Means | Who can give it |
| --- | --- | --- |
| 0 to 3 | Missing, fragmented, partial, usable: how much of the evidence is there | The program |
| 4 | Strong: all evidence is there, and a person checked the pages after the last change | The program, after `review <page>` by a person |
| 5 | Verified by somebody independent | Only a person, outside the program |

It is a suggestion. The owner of the application decides. Your organisation weighs the topics differently? Put `"readiness": { "weights": { "Security": 20, "Testing": 5 } }` into `.ctx/config.json`.
`readiness --numbers` prints the twelve numbers for a spreadsheet.

**The stamp.** VERIFIED means: the pages fit the code of this commit, and every named place exists. It does not mean that a person agrees. That is written on each row (`confirmed <name> <date>`) and at the top of
each generated page (`Checked: <name>, <date>`), with the parts that are different since then.

## First 30, 60 and 90 days

| | Do | Go on if |
| --- | --- | --- |
| 30 | One product, two or three applications, two teams. Normal work. Each review correction becomes a test, a rule, or nothing | The catalogue was right in ten samples per repository, and developers want to keep it |
| 60 | All applications of the product. Where there is a pipeline, `verify` blocks pull requests. Deeper database, API and rule extraction | Wrong or missing links are fixed within a week |
| 90 | Three new teams start with only these pages | A new team finishes its first piece of work within a day without help |

To compare honestly, take ten closed tickets that the AI has not seen. Run each with the tool alone and with the kit, from the commit before the real change, and score with the tests the team
wrote at the time.

## Take it out again

`node <kit>/install.mjs <repository> --remove`. Your rules, settings and pages with written text stay unless you add `--force`.
