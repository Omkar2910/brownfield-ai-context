# How `docs/catalog/api.md` is built

What the application offers to others and what it calls.

## Not complete
Filled by: the program

Only there when files in the code look as if they belong on this page and gave no row. It names them, so that a missing row is not read as "there is none". "Addresses" names the files whose endpoints hang under an address from another file: there the page shows only the last part.

## How this API behaves
Filled by: the AI tool, from the code

What is the same for all endpoints, each point with one place in the code: how errors look and which codes are used, how lists are cut into pages, the format of dates and money, how versions work, what the caller must send with each request, and whether an answer means "done" or only "accepted".

## Overview
Filled by: the program

A picture from the callers to the classes.

## Endpoints
Filled by: the program

Each endpoint with input, output and access.

## Odd behaviour
Filled by: the AI tool, from the code

Endpoints that do not do what their name or the rest of the API suggests: the answer is good and nothing happened, a GET that changes something, a field that is ignored. At most eight.

```markdown
| Endpoint | What happens | Where |
|---|---|---|
| POST /orders/{id}/commands | An action that does not fit the state is ignored, the answer is still 202 | OrderController.java:98 |
```

None found: write that you looked, and where.

## Types in the endpoints
Filled by: the program

Fields of the inputs and outputs.

## GraphQL
Filled by: the program

What can be asked for through GraphQL, with the method that answers and the schema file.

## Types in GraphQL
Filled by: the program

Fields of the types and inputs in the schema files.

## Client classes for other applications
Filled by: the program

The published classes that others use to call this application.

## Calls it makes
Filled by: the program

Endpoints of others that are called here.

## In a contract, not found in the code
Filled by: the program

Endpoints that only a specification file names.

## Specification files
Filled by: the program

OpenAPI, RAML and others.
