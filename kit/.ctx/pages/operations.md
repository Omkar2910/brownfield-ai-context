# How `docs/catalog/operations.md` is built

How it is started, delivered and watched.

## Start and build
Filled by: the program

Commands and ports.

## When something it needs is down
Filled by: the AI tool, from the code

For each database, queue and application it needs: what still works, what fails, and whether it recovers by itself. Read time limits, retries and what happens in the `catch`.

```markdown
| Down | What happens | Recovers by itself | Where |
|---|---|---|---|
| Stock service | Orders are refused after 5 seconds | yes | StockClient.java:29 |
```

## Common failures
Filled by: the AI tool, from the code

Only failures that the code, the runbooks or the Git history show. At most six.

```markdown
| You see | Cause | Check | Where |
|---|---|---|---|
| "No tenant" in the log | The header is missing | The gateway settings | TenantFilter.java:41 |
```

## Containers
Filled by: the program

Images and ports.

## Where it runs
Filled by: the program

Deployment files.

## Pipelines
Filled by: the program

What runs, and when.

## Settings that differ between environments
Filled by: the program

Side by side.

## Jobs that run by themselves
Filled by: the program

Classes and times.

## Health and measurements
Filled by: the program

Checks and metrics.

## Logs
Filled by: the program

Log settings.

## Instructions for people who run it
Filled by: the program

Runbooks in the repository.
