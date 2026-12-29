# A plan on one page

Only for work where a person has to agree first. It is written for that person, in plain words, and says what will be different, not how clever the solution is. Show it in the chat.
Keep it for others only if the team does so: `plans` in `.ctx/config.json` says where. `openspec`, or an `openspec/` folder: write it as an OpenSpec change (proposal, requirements, tasks) with the same content, follow its tasks, and archive it after the merge. A folder: one file there for each plan. Nothing set, but there is a folder for plans or decisions:
put it there. Otherwise the text of the pull request is enough.

```markdown
# Plan: <what will be different, in one sentence>

**Why.** Who has the problem, with one real example.

**Rules that change**
| Rule | Now | After |
|---|---|---|

**Must be true afterwards**
1. Given <situation>, when <action>, then <result that can be seen>. One line each, also for the refusal and for existing data.

**What changes**
| Application | File | Change |
|---|---|---|

**Who else is affected.** From `impact`: application, what it uses, what to retest there.
**Not included.** What someone could expect and will not get.
**Order and way back.** What goes live first, and how to undo it.
**Needs a yes from** <name>, because <reason>.
```

Leave out a part that is empty. A plan longer than one page means two pieces of work.

## Questions that are worth asking
Only those the code and the rules do not answer. Each with options, your suggestion first.

| About | Ask | Usual options |
|---|---|---|
| Result | What exactly should happen? | the reading you suggest, the other reading |
| Wrong or empty input | Refuse, ignore or correct? | refuse and say why, use a default, as today |
| Existing data | What about what is already saved? | leave it, change it once, only new entries |
| Access | Who may do it? | who may do the similar action today, only a new right, everyone signed in |
| Other applications | They use the old form. Keep it? | keep both for a time, change them together, nobody uses it |

After the yes: `APPROVED <name>, <what they agreed to>` in `done`. The answer to an open question also goes into `docs/catalog/rules.md`.
