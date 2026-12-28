---
name: ctx-screen
description: Build or change a screen from a design link, a picture, an HTML export or a description, with the components, colours and texts this application already has. Use it for "build this screen", "make it look like this picture", "here is the Figma link", "add a page for X", "the layout is wrong on a phone". Not for a field or rule where the service is the main work (ctx-story).
---

# Screen

No `.ctx` folder in the repository? Then it does not use the kit yet. Do the work as usual, without the `ctx.mjs` commands below, and say once, at the end, that "set this up" adds it.

Follow the seven steps in `../ctx-story/SKILL.md`: read it now, and `../ctx-story/references/screens.md`. This is different for a screen:

1. **Read the design.**

   | You have | Do |
   |---|---|
   | A link, and a connection to the design tool | The outline first, then only the parts you need |
   | A link you cannot open | Say so at once and ask for an exported picture. Never guess what is behind a link |
   | A picture or HTML export | Sizes and colours are estimates. The real ones come from `docs/catalog/styling.md` |
   | Only words | The nearest screen of the same kind is the design |

2. **Match it** before you write code, and show the table:

   | In the design | In this application |
   |---|---|
   | Element | A shared component from `docs/catalog/components.md`, or "new", with the reason |
   | Colour, size, font | A name from `docs/catalog/styling.md`, or "no name" |
   | Text | The key in the translation files, or a new key in every language |
   | Value | The field of the endpoint, from `docs/catalog/api.md` of the service, or "missing in the API" |

3. **Ask about what the design leaves out**, with choices: empty list, waiting, error, long text, small screen, no permission. Suggest what the nearest screen does. A value that is missing in the API makes it a story with a service: `../ctx-story/references/screen-and-service.md`.
4. **Build it** like the nearest screen of the same kind: same folders, same way to load data, same tests.
5. **Look at it.** Start the application, open the screen in a browser, take a picture and compare it with the design: once wide, once narrow, once with the keyboard only, once empty and once with an error. You cannot start it or see it? Then say `NOT SEEN` in the first line of your last message. A passing test does not show how it looks.

Hand over with `KIND feature`, and name the components you used and the ones you made.

**Then suggest one next step, and wait:** a review with `ctx-review`.
