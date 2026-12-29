# Services of other teams

A service that the applications call, but whose code nobody here has, gets one file: what it offers, how to use it, what its errors mean, who to ask. It is kept once: in `external/` of the product context when there is one, else in `docs/external/` of the application that calls the service.

## You call the service
`node .ctx/ctx.mjs external <file or folder>` takes over the file of its team, or an OpenAPI or RAML file.

- It refuses a file with a hidden instruction or a password. Tell the person which line.
- It says what changed since the last copy, and which of your calls no longer fit.
- `external` alone lists all files with their age, and renews those whose source can still be reached.

## You own the service
1. `node .ctx/ctx.mjs share` writes `docs/shared/<application>.md`. Endpoints and events are filled in from the code.
2. Go through "How to use it" and "When it fails" with the person. Suggest rows from the sign-in, the limits and the errors in the code, with choices. Ask for the contact.
3. "Checked by the owner" gets the name and date of the person who read it, never yours.
4. The person sends the file or its link. `share` again after a change keeps what people wrote.

## There is only a PDF, a wiki page or a mail
Write the file yourself, from this text only, in this form. Show it to the person, then add it with `external`.

```markdown
# sign-in: for teams that use it

| Field | Value |
|---|---|
| What it is for | |
| Owner | |
| Contact | |
| Version | |
| Made from | guide of the sign-in team, 12 pages |
| Date | 2027-01-31 |
| Checked by the owner | no |

## How to use it

| Topic | What to do | Status |
|---|---|---|
| Sign in | Ask for a token first. It is valid for ten minutes | guide, page 4 |

## When it fails

| Sign | What it means | What the caller does | Status |
|---|---|---|---|

## Endpoints

| Endpoint | Takes | Returns | Access |
|---|---|---|---|
```

`Status` is where it stands in the text. What the text does not say stays empty.
