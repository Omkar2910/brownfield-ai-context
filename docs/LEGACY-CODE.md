# ctx kit 4.0: legacy code

Version 4.0.0-beta.3. Everything on this page is **optional**. A new or modern repo can ignore it completely.

## The problem it solves

Agents copy the code next to them. In a legacy codebase the code next to them is often an old pattern the team
no longer wants, so every new change spreads the old pattern further. The kit stops this in three steps:

1. **Find** the problems (a read-only health check).
2. **Say** which old patterns new code must not copy (only where a person confirms one).
3. **Fix** the code in small, test-protected refactor and upgrade stories, when the team chooses to.

## The flow

The person is asked at the points marked **Q**. Nothing in steps 1 and 2 changes code.

```mermaid
flowchart TD
  A["Setup or ctx-create<br/>Q: check existing problems?<br/>none / quick / full"] -->|none| Z["Normal context creation<br/>(no legacy section)"]
  A -->|quick or full| B["Health check, read-only<br/>hotspots, two ways of doing one thing,<br/>untested areas, old versions"]
  B --> C["Q: which pattern should new code use?<br/>which areas are frozen?<br/>do you want refactoring?"]
  C --> D["Written for people:<br/>docs/context/health.md<br/>findings + ranked backlog"]
  C --> E["Written for agents, only if confirmed:<br/>AGENTS.md 'Legacy patterns: do not copy'"]
  D --> F["Q: which backlog item first?"]
  F --> G["Refactor or upgrade story with ctx-dev<br/>tests first, Q: approve the plan,<br/>one small step, reviewed"]
  G -->|pattern removed| E
```

## Who does what

`ctx-health` is a **skill** (a step-by-step procedure), not an agent. The **ctx-context** agent runs it when you ask
for a health check, `ctx-create` runs its quick form, and you can type `/ctx-health` in any chat. Refactor and
upgrade stories are run by the **ctx-dev** agent, which follows the `ctx-story` skill.

## Files it writes

| File | Written when | What it holds | Read by |
| --- | --- | --- | --- |
| `docs/context/health.md` | the health check ran (quick: one page; full: complete) | findings with evidence, the **ranked backlog** of refactor and upgrade items, the level each module should reach | people; agents only when asked |
| `AGENTS.md`, section "Legacy patterns: do not copy" | only when a person confirmed a legacy pattern | 3 to 8 lines: legacy pattern, where it is, the target for new code | every agent chat |
| `.ai-kit/workflow.json` `legacyPaths` | only when a person named frozen or legacy areas | globs | ctx-dev, ctx-reviewer |
| `.ai-kit/legacy-patterns.json` | only when the team wants the commit-time guard | patterns a regular expression can catch | the commit and pull request check |
| `docs/context/refactor-plans/<name>.md` | a large refactor (weeks), before its first step | target, steps in order, tests and way back per step, ticked as steps merge | people, ctx-dev |
| work items on your board | only after a yes, with a board tool connected | one per backlog item | the team |

A normal story or a single refactor step writes no document: it lives in the chat and the pull request text.

## 1. The health check

Asked once at setup or in `ctx-create`: "How much do you want to know about existing problems before I write the
context?"

| Answer | What happens | Time |
| --- | --- | --- |
| **none** (recommended for a new or modern repo) | nothing extra | 0 |
| **quick** | three signals (hotspots, competing patterns, untested areas) and three questions, inside `ctx-create` | about 30 more agent minutes |
| **full** | the `ctx-health` skill: all signals, all questions, findings doc, ranked backlog, business-rule cards for the areas you name | 2 to 4 agent hours for a large repo |

The answer is saved as `health.depth` in `.ai-kit/workflow.json`.

**What it looks at** (read-only, from git and the code): files that are large and change often (hotspots); two ways
of doing one thing, such as two data-access styles; modules with few tests; `TODO`/`FIXME`/`HACK` counts; framework
and library versions; likely dead code; and the team's own tools (`health.commands`, `security.commands`, or a
report you give it).

**What it asks:**
1. "I found A in N files and B in M files. Which one should new code use?" (for each competing pattern)
2. Which areas are frozen or about to be replaced?
3. Which known problems hurt most today?
4. Do you want refactoring: none, tidy only lines a story touches, or planned refactor stories?
5. What blocks a refactor here (release freezes, regulated code, other teams relying on an API)?
6. (full) What level should each module reach before in-depth context pages are written?

## 2. "Legacy patterns: do not copy"

**When it is written:** only when the health check ran **and** a person confirmed that a pattern is legacy and
named the pattern new code should use. A clean or modern repo, or one where nobody confirms a pattern, gets no
such section. The `AGENTS.md` template does not contain it.

**What it looks like** (3 to 8 lines at most):

```markdown
## Legacy patterns: do not copy
- Data access: new code uses Spring Data repositories (`LoanRepository`). `*ReadPlatformServiceImpl`
  classes build SQL strings: legacy, do not copy or extend.
- Dates: always `DateUtils.getBusinessLocalDate()`, never `LocalDate.now()`. Business date differs from system date.
```

**What uses it:**

| Who | What it does with it |
| --- | --- |
| ctx-dev (`ctx-story`) | follows the neighbouring code **unless** its pattern is listed; then uses the target pattern and says so in the plan |
| ctx-reviewer | new code that uses a listed pattern is a Should-fix |
| Commit check (optional, no AI) | if `.ai-kit/legacy-patterns.json` exists, a commit or pull request that **adds** a matching line gets a warning; existing legacy code is never flagged |
| `legacyPaths` in `workflow.json` | areas where agents change only what the story needs and do not tidy without a yes |

The optional guard file, written by the health check only if the team wants it:

```json
{ "patterns": [ { "name": "SQL strings", "match": "jdbcTemplate\\.query", "paths": ["**/*.java"],
                  "use": "Spring Data repositories" } ] }
```

## 3. Refactor and upgrade stories

A refactor changes structure and keeps behaviour; an upgrade moves a framework or library version. Both run as
ordinary stories with ctx-dev ("start refactor story 5120"), with rules the team's settings cannot switch off:

| Rule | What it means |
| --- | --- |
| Tests first | characterization tests record what the code does today and pass on the old code before any change |
| One small step | one pattern in one module per pull request, at most 15 files (`modernize.maxFiles`); upgrades one major version at a time |
| Never mixed | no feature or bug fix inside a refactor, and no refactor inside a feature |
| Plan always waits | the person approves the scope, tests, tool and way back before any code moves |
| Always reviewed | one fresh ctx-reviewer review: behaviour unchanged, tests not edited to pass |
| A way back | each step is a pull request that can be reverted alone; big changes go behind a switch, old and new side by side |
| Context follows | when a pattern is gone, its "do not copy" line is narrowed or removed in the same pull request |

**Tools for the mechanical part** (`modernize.tools` in `workflow.json`; the kit installs none by default):

```json
"modernize": { "maxFiles": 15, "tools": [
  { "name": "openrewrite", "run": "./mvnw -U org.openrewrite.maven:rewrite-maven-plugin:run -Drewrite.activeRecipes={recipe}", "when": "java upgrade or API migration" },
  { "name": "ng-update", "run": "npx ng update @angular/core@{version} @angular/cli@{version}", "when": "angular upgrade, one major at a time" } ] }
```

OpenRewrite (open source, rule-based) and `ng update` (Angular's own migrations) make repeatable changes that are
easy to review; ctx-dev then builds, runs the tests and finishes by hand. Any other tool the team trusts can be
added the same way.

## 4. In which order

1. **Understand:** basic context plus the health check, without changing code.
2. **Protect:** characterization tests on the hotspots the next stories will touch.
3. **Fix to a level:** refactor and upgrade stories from the backlog. The level per module is agreed in
   `health.md`: supported versions, one pattern per concern, tests on the hotspot, no critical scanner findings.
4. **Deepen:** write in-depth pages (`ctx-deep`) for a module after its fix has landed, not before.

## Settings

| Key in `workflow.json` | Default | Meaning |
| --- | --- | --- |
| `health.depth` | empty (ask once) | `none`, `quick`, `full` |
| `health.commands` | `[]` | the team's own code-quality tools, run read-only |
| `legacyPaths` | `[]` | frozen or legacy areas, written only when a person names them |
| `modernize.tools` | `[]` | engines for refactor and upgrade stories |
| `modernize.maxFiles` | 15 | the most files one refactor step may change |
