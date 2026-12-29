# How `docs/catalog/application.md` is built

What the application is, for somebody who sees it for the first time.

## Not complete
Filled by: the program

Only there when files in the code look as if they belong on this page and gave no row. It names them, so that a missing row is not read as "there is none".

## What it is for
Filled by: the AI tool, from the code

Two or three sentences in the words of the business: what it does and who uses it. Then one sentence about what it deliberately does **not** do, and which application does that. Take it from the README, the endpoints or screens, and the main tables.

## Inventory
Filled by: the program

Owner, id, purpose, how critical it is, and what is planned. Empty fields come from `application` in `.ctx/config.json`.

## First day
Filled by: the AI tool, from the code

At most five points that cost a new person time: a service that must run first, a step that the build does not do, a test user, a setting without a default. Only what you tried or can show.

## Technology
Filled by: the program

Languages, frameworks and their versions.

## Modules
Filled by: the program

The parts of the build and what they are published as.

## Uses from our other repositories
Filled by: the program

Classes of our own libraries, and where they are used.

## Systems outside
Filled by: the program

Databases, queues and services outside, from the imports and the settings.

## Libraries
Filled by: the program

All libraries with their version.

## What the scripts could not read
Filled by: the program

Gaps. What is listed here is on no page.
