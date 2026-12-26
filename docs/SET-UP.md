# Set up a product

One person does this once per product, then once per repository. Start with two or three applications that call each other.

## The short way

1. Create an empty Git repository, for example `product-context`. Everyone who can read the applications should be able to read it. Only pipelines write to it.
2. Install the plugin for yourself ([First day](FIRST-DAY.md), step 1).
3. Open a repository in your AI tool and say **"set this up"**. It shows what it adds, asks for the address from step 1, builds the catalogue, gets the test commands running and asks one
   message of questions: owner, criticality, rules that reviewers repeat, areas where a person must agree. Each comes with options.
   Then say "extract the business rules". It writes `docs/catalog/rules.md` and asks what the code cannot answer.
4. Open a pull request with the result, and give the pipeline its permission (below).

For the next repository, repeat 3 and 4. Clone it next to the first one, then it finds the address of the product context by itself.

## Many repositories at once

With a clone of the kit, in a terminal, on a branch in each repository:

```
node <kit>/install.mjs <repository> <repository> <repository> --product <address of product-context>
```

This adds the files and builds the catalogues. The questions of step 3 are still to be answered: say "set this up" in each. What you do not give is found out:

| Option | Without it |
| --- | --- |
| `--product <address>` | The one that a repository next to it uses. If there is none, links to other applications are missing |
| `--plugin <address>` | Where this copy of the kit came from |
| `--files` | People install the plugin. With it, the commands are copied into the repository |
| `--ci azure`, `github` or `none` | From the Git address of the repository |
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

## The pipeline

| When | What runs | Effect |
| --- | --- | --- |
| Pull request | `ctx verify` | Fails when the catalogue does not fit the code, a rule is past its date, a path in a note is gone, or a secret is in the context |
| After a merge | `ctx publish` | Copies this application's catalogue to the product context and rebuilds the links and pictures there |

- **Azure DevOps:** add the pipeline as a build validation policy. Give the build identity "Contribute" on the product context repository.
- **GitHub:** store a token that can write to the product context repository as the secret `PRODUCT_TOKEN`.

Two pipelines may finish at the same moment. `publish` then tries again on the newest version.

## The team already has AI files

They stay. `ctx verify` lists what is wrong in them: commands that do not exist, moved paths, renamed classes. If the team has its own skill for "do this ticket", keep one of the two and say which in
`AGENTS.md`, because a tool picks one by chance. A team with its own flow can use only the program: `start`, `impact`, `check` and `done` work from any workflow.

## First 30, 60 and 90 days

| | Do | Go on if |
| --- | --- | --- |
| 30 | One product, two or three applications, two teams. Normal work. Each review correction becomes a test, a rule, or nothing | The catalogue was right in ten samples per repository, and developers want to keep it |
| 60 | All applications of the product. `verify` blocks pull requests. Deeper database, API and rule extraction | Wrong or missing links are fixed within a week |
| 90 | Three new teams start with only these pages | A new team finishes its first piece of work within a day without help |

To compare honestly, take ten closed tickets that the AI has not seen. Run each with the tool alone and with the kit, from the commit before the real change, and score with the tests the team
wrote at the time.

## Take it out again

`node <kit>/install.mjs <repository> --remove`. Your rules and settings stay unless you add `--force`.
