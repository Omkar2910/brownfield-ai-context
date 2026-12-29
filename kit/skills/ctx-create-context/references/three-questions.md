# Three questions, and a short list to correct

## The three questions
Only what no code shows. Ask them together, with the choices of your tool: `AskUserQuestion` in Claude Code, `askQuestions` in Copilot in VS Code. No such tool: a numbered list, and wait for the answer. "I don't know" is always the last option, and is a good answer: the field stays empty.

| Question | Options | Saved in `.ctx/config.json` as |
|---|---|---|
| What happens when this application is down for a day? | Customers or money are hit (`high`); staff work around it (`medium`); hardly noticed (`low`) | `application.criticality` |
| What is planned for it? | Actively built; only kept running; to be replaced | `application.lifecycle` |
| Where must a person agree before a change? Several can be right | The folders you found for money, access, personal data and tables; nowhere | `ask`: one pattern for each place, such as `src/main/resources/db/migration/**` |

## The short list to correct
Find the rest yourself, and show it as one list: "This is what I found. What is wrong?" Write it into `.ctx/config.json` after the answer. Not found: leave it empty and say so.

| What | Where to look | Saved as |
|---|---|---|
| Owner | `CODEOWNERS`, else the most active people in the Git history | `application.owner` |
| Id in the application list, and who uses it | Deployment files, README, names of the callers | `application.id`, `application.users` |
| Purpose, one sentence in the words of the business | README, screens, main tables | `application.purpose` |
| Old code that nobody should copy | The folders with the oldest style, or marked as deprecated | `legacy` |
| Names of branches and pull requests | The last 30 merged branches | `names` |
| Where plans for larger changes are kept | A folder such as `docs/plans`, `openspec/`; else chat and pull request | `plans`: the folder, `"openspec"`, or `""` |

- The copy of the repository is shortened (`git rev-parse --is-shallow-repository`)? Then the Git history does not show the most active people. Leave the owner empty.
- `names`: `"standard"` stands for feature, bugfix, hotfix and maint. A form of their own: `{ "feature": { "branch": "story/{id}-{words}", "title": "{id} {text}" }, "bug": …, "hotfix": …, "maint": … }`.
- What reviewers correct again and again is not asked here. It is found while writing traps and patterns with `ctx-rules`.
