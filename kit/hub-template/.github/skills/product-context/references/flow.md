---
type: Context Page
status: draft
dimension: domain
owner: "<team>"
verified: []
---
# Flow: <name, e.g. Export a report to Excel>

The contract between the repos for this feature: what passes between them. What happens inside one repo is in
that repo's area page (linked from each step). About ten steps; under 60 lines.

Who uses it: <role> · Repos involved, in order: <reports-mfe → report-service → database>
Behaviour specs: <repo>/openspec/specs/<capability>/ for each repo

## Steps
<Numbered, one line each, a hand-off between repos. Name the code in backticks: component, endpoint, event and
its fields, table and column. The checks warn when a repo's change removes one of them.>
1. <ui-repo>: the user clicks Export in `ReportGridComponent`. → <ui-repo>/docs/context/<area>.md
2. <ui-repo> calls `POST /api/v1/reports/{id}/export` with `<field>`, `<field>`; responses 202, 403 `<CODE>`, 409.
3. <service-repo> runs the export. → <service-repo>/docs/context/<area>.md
4. <service-repo> publishes `<EventName>` (`<field>`, `<field>`); <other-repo> listens for it. → <other-repo>/docs/context/<area>.md

## Across the boundaries
<Only what no single repo owns: event ordering (published after commit), idempotent consumers, what happens
when one side fails (retries, compensation, no rollback across services), timeouts between services, which
repo is the authority for a rule both check.>

## Field mapping
| Screen field | API field | Column | Notes |
| --- | --- | --- | --- |

## Unverified
