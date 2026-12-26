# Screens and components

- Before you build a component, run `node .ctx/ctx.mjs find <words>` and look in the shared folders. Use an existing one that fits, and say why when
  you build a new one.
- Copy the nearest screen of the same kind (list, form, detail). Same layout, spacing, empty state, error and loading.
- Use the theme's variables for colour, size and spacing. No fixed values.
- Every visible text goes through the translation files, in every language the repository has.
- Check who may see and use the control, on the screen and on the server.
- Keyboard and screen reader: labels on inputs, focus after opening and closing a dialog.
- If the request links a design, list what it does not show (empty, error, long text, small screen) as open points.
