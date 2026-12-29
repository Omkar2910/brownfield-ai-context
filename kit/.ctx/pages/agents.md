# How `AGENTS.md` is built

The AI tool reads this file at the start of every chat, so each line costs something in every chat. At most 100 lines. Only what is true for almost every task. Details stay in `docs/catalog`, and are looked up.

The file belongs to the team. The kit keeps only its own block between `ctx:start` and `ctx:end`.

```markdown
# orders

Takes orders from the shop and passes them to the warehouse. It does not calculate prices: that is `pricing`.

## Commands
| | |
|---|---|
| Build | `./gradlew build -x test` |
| One test | `./gradlew :service:test --tests *OrderServiceTest` |
| All tests | `./gradlew test` (4 minutes, needs Docker) |
| Start | `./gradlew bootRun`, then http://localhost:8080 |

## Where things are
| Folder | Holds |
|---|---|
| `api/` | Types and client that other applications use. A change here reaches them |
| `service/src/main/java/.../internal/command` | Everything that changes data |
| `service/src/main/resources/db/migration` | Database changes, never edit an old one |

## Always
- Checks that the caller must see stand in the controller, because the work runs later.
- Every endpoint gets an access rule.

## Never
- Change a migration that is already merged.
```

- **First lines:** what it does and what it does not do, from "What it is for" in `architecture.md`.
- **Commands:** only those you ran. Say how long they take, and what they need.
- **Where things are:** the five to ten folders where work happens, not the whole tree.
- **Always, Never:** at most five each, only what is true for almost every task and what a formatter or linter does not check. Each comes from the code or from a person.
- **Not here:** general advice such as "write clean code", lists of classes, anything that `docs/catalog` already holds.
- The team has its own `AGENTS.md`, `CLAUDE.md` or Copilot instructions? Keep what is right, add what is missing, and say what is out of date.
