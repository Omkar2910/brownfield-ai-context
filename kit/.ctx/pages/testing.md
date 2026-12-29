# How `docs/catalog/testing.md` is built

Which tests exist, and how to add one.

## How to test here
Filled by: the AI tool, from the code

The test to copy for each kind of change, how test data is made, what has to run on the computer, and how long it takes. Only commands you ran.

```markdown
| Change | Copy this test | Needs |
|---|---|---|
| A rule | OrderServiceTest.java:20 | nothing |
| An endpoint | OrderApiIT.java:35 | Docker |
```

## Tests
Filled by: the program

Kinds of tests with libraries and an example.

## Commands
Filled by: the program

From `.ctx/config.json`.

## Tests for each block
Filled by: the program

Which blocks have tests.

## What the tests do not cover
Filled by: the AI tool, from the code

Important behaviour that no test would notice when it breaks. At most six points, the ones with money, access or data loss first. Use the two lists around this part, and open the code.

## Largest classes that no test names or uses
Filled by: the program

Found by name and use.

## Tests that are switched off
Filled by: the program

Places.

## Test data and helpers
Filled by: the program

Folders and classes.

## Measuring coverage
Filled by: the program

Settings of coverage tools.
