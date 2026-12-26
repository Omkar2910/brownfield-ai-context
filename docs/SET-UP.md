# Set up a product

One person does this once per product, then once per repository. Start with two or three applications that call each other.

## Once per product

1. Create an empty Git repository next to the others, for example `product-context`. Everyone who can read the applications should be able to read it. Only pipelines write to it.
2. Decide how people get the commands:

   | | Plugin (recommended) | Files in the repository |
   | --- | --- | --- |
   | How | Each person installs it once from the kit repository | The installer copies them into each repository |
   | One repository open | Works | Works |
   | Several repositories open | Each command appears once | Parent folder open: commands are missing. Several added: commands can appear twice |
   | Update | In one place | Run the installer again in each repository |
   | Needs | Permission for plugins in your organisation | Nothing |

## Once per repository

On a branch:

```
node <kit>/install.mjs <repository> --plugin <address of the kit> --product <address of product-context> --ci azure
```

`--ci github` for GitHub Actions. Leave out `--plugin` to use files. `--tools claude` or `--tools copilot` when the team uses only one. The installer adds one block to `AGENTS.md`,
and never replaces your own files.

Then open the repository in your AI tool:

```
/ctx-discover set up this repository
```

It builds the catalogue, compares some lines with the code, gets the test commands running and asks one message of questions: owner, criticality, rules that reviewers repeat, areas where a
person must agree. Open a pull request with the result.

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
