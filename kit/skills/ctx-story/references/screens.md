# Screens and components

- Before you build a component, look in `docs/catalog/components.md`: what each part takes and tells, and where it is used. Use one that fits, and say why when you build a new one. `node .ctx/ctx.mjs find <words>` finds the ones that only one folder uses.
- "How a screen is built" in `docs/catalog/screens.md` says how a screen here gets its data, shows errors and finds its texts.
- Copy the nearest screen of the same kind (list, detail, form, dialog). "Screens to copy" in `components.md` names good ones. Same layout, spacing, empty state, error and loading.
- Use the names in `docs/catalog/styling.md` for colour, size and spacing. No fixed values. A colour of the design that has no name: ask which name to use.
- Every visible text goes through the translation files, in every language the repository has.
- Check who may see and use the control, on the screen and on the server.
- Keyboard and screen reader: labels on inputs, focus after opening and closing a dialog.
- If the request links a design, list what it does not show (empty, error, long text, small screen) as open points.
