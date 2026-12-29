# How `docs/catalog/architecture.md` is built

How the application is put together. A new developer should know after ten minutes what each block is for, what happens to a request, and where new code goes.

## What it is for
Filled by: the AI tool, from the code

Two or three sentences: what this application is responsible for. Then what it deliberately does **not** do, and which application does that.

## What is around it
Filled by: the program

A picture and a list: who asks, what it calls, which systems it uses.

## What the picture does not show
Filled by: the AI tool, from the code

What the program cannot see and a developer must know. Look for:

- work that a shared library does, such as storing each command or sending events
- other applications that read our tables directly
- calls whose address is only known while the program runs
- files, mails and jobs of others

Nothing found: write that you looked, and where.

## Parts that run
Filled by: the program

Programs, databases and message brokers.

## Blocks inside
Filled by: the program

A picture of the packages or folders and how they use each other.

## Building blocks
Filled by: the program

The same blocks as a list, with size, kind of code and main classes.

## What each block is for
Filled by: the AI tool, from the code

One row for each block of the list above, one sentence each. Say what it is responsible for, not which classes it has.

```markdown
| Block | What it is for | Where |
|---|---|---|
| pricing | Decides what an order costs. Nothing else calculates a price | PriceCalculator.java:31 |
```

## One request, step by step
Filled by: the AI tool, from the code

The most important **change** the application makes, from the endpoint, screen or message to the last table or event. At most eight numbered steps, each with file and line. Follow it in the code: also through queues, events and code that runs later.

End with a line that begins "What follows from this:", with what a developer must know because of it. For example: the caller gets its answer before the work is done, so a check that the caller must see stands in the controller.

## How a request runs
Filled by: the program

For each class that answers requests: where changes and reads go, and which tables they reach.

## Where new code goes
Filled by: the AI tool, from the code

Three to six changes that are common here. Take them from the last 50 commits, not from a textbook. The example is a real commit or file that did it well.

```markdown
| You want to | Change these | Example to copy |
|---|---|---|
| Add a field to the order | Order, OrderEntity, OrderMapper, a new migration, OrderTest | commit 3f2a91c, OrderMapper.java:44 |
```

## Patterns found
Filled by: the program

Ways of building that the program recognised, with the evidence.

## Boundaries
Filled by: the program

Which layer uses which, counted.

## Places that cross a boundary
Filled by: the program

Classes that skip a layer.

## Blocks that need each other
Filled by: the program

Circles between blocks.

## What stands out, and why
Filled by: the AI tool, from the code

At most six things that would surprise a good developer: a way that is different from the rest, a circle or skipped layer from the lists above, a request that is silently ignored, two steps where only the first can succeed.

The reason comes from the code, a comment or the Git history. **There is none? Write "not known from the code".** Do not guess, and do not ask the person now.

```markdown
| What | Be careful because | Reason |
|---|---|---|
| Prices are kept twice, OrderEntity.java:52 and InvoiceEntity.java:40 | A correction must change both | not known from the code |
```
