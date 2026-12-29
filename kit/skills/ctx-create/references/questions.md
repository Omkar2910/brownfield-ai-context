# Nine questions for the person who knows the application

Ask all nine, three at a time. Use the choices of your tool: `AskUserQuestion` in Claude Code, `askQuestions` in Copilot in VS Code. No such tool: a numbered list, and wait for the answer.

- Your suggestion comes first. Take it from the code or the Git history. It is never "I don't know".
- "I don't know" is always the last option.
- Save every part of the answer in `.ctx/config.json`, unless the table says something else.

| Round | Question | Options | Saved as |
|---|---|---|---|
| 1 | Who owns this application? | The team in `CODEOWNERS`, else the most active people in the Git history; another | `application.owner` |
| 1 | What is its id in the application list, and who uses it? | An id you found in the code or the deployment files; no list | `application.id`, `application.users` |
| 1 | What happens when it is down for a day? | Customers or money are hit (high); staff work around it (medium); hardly noticed (low) | `application.criticality` |
| 2 | What is planned for it? | Actively built; only kept running; to be replaced | `application.lifecycle` |
| 2 | Where must a person agree before a change? Several can be right | The folders you found for money, access, personal data and tables; nowhere | `ask`: one pattern for each place |
| 2 | Which old code should nobody copy? | The folders with the oldest style; none | `legacy` |
| 3 | What do reviewers correct again and again? | Two things you saw done differently in the code; nothing | A trap or a rule, with `ctx-rules` |
| 3 | How are branches and pull requests named? | The form of the last 30 merged branches; feature, bugfix, hotfix, maint; no rule | `names` |
| 3 | Where are plans for larger changes kept? | In the chat and the pull request; a folder such as `docs/plans`; OpenSpec, first when `openspec/` exists | `plans`: `""`, the folder, or `"openspec"` |

- The copy of the repository is shortened (`git rev-parse --is-shallow-repository`)? Then the Git history does not show the most active people.
- `names`: `"standard"` stands for feature, bugfix, hotfix and maint. A form of their own: `{ "feature": { "branch": "story/{id}-{words}", "title": "{id} {text}" }, "bug": …, "hotfix": …, "maint": … }`.

Write `application.purpose` yourself, one sentence in the words of the business, and show it.
