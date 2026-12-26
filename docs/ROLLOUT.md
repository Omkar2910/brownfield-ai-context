# Rollout: 30, 60 and 90 days

Each phase ends with a check. If it fails, stop and fix that before more teams join.

## Days 1 to 30: one product, two teams

| Week | Work | Who |
| --- | --- | --- |
| 1 | Choose two repos that call each other. Make sure `check` runs on a clean copy | Central team with one developer per team |
| 1 | Install the kit, answer the setup questions | Each team, about half a day |
| 2 to 4 | Normal tickets. Each correction by a reviewer is saved as a test, a fact, or nothing | Both teams |
| 4 | Compare | Central team |

**How to compare:** take ten closed tickets the AI has not seen. Run each with the AI tool alone and with the kit, from the commit before the real change. Score
with the tests the team wrote at the time. Then look at live tickets: review comments per pull request, and changes that had to be repaired within two weeks.

**Go on if** the checks run in both repos, `verify` has no errors, the kit is at least as good as the tool alone on the closed tickets, and the
developers want to keep it.

## Days 31 to 60: prove value, add a hard case

- Add one team with many screens and one team that already has its own AI setup. See [Existing setups](EXISTING-SETUPS.md).
- Start the shared maps folder. The pipeline of each repo writes its own map.
- Turn on `verify` in pull requests, first as a warning, then as a rule.
- Run one modernisation unit with the `ctx-modernize` skill: one old pattern, one count that goes to zero.

**Go on if** `who-uses` gives right answers for ten questions the teams choose, and stale notes are fixed within a week.

## Days 61 to 90: teams start alone

- Three new teams start with only this repo's README. The central team watches and does not help unless asked.
- Write down where they got stuck. Fix the kit, not the team.
- Decide on wider use, and on whether a plugin or an internal package is worth the upkeep.

**Go on if** a new team finishes its first ticket within one day and without help.

## The central team

Two people are enough for the first 90 days.

| They own | They do not own |
| --- | --- |
| The kit repo, its tests and releases | Facts and `AGENTS.md` in team repos |
| The shared maps folder | Which checks a team runs |
| A monthly look at `report` output from teams that share it | The choice of AI tool |
| Trying each new model on the same closed tickets | |

**When a new model comes out,** run the closed tickets again, and remove a part of the kit if it no longer helps. A kit that only grows gets worse.

## Cost

There is no licence and no server. The cost is people's time and the tokens of your AI tool. Count both. A simple rule for a yes: hours saved in review and
repair in a month are more than the hours the teams and the central team put in.
