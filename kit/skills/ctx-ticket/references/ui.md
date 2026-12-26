# Screens and components

- Before you build a component, run `node .ctx/ctx.mjs components <words>`. Use the one with the most uses that fits.
  Build a new one only when nothing fits, and say why.
- Copy the nearest screen of the same kind (list, form, detail). Same layout, spacing, empty state, error and loading.
- Use the theme's variables for colour, size and spacing. No fixed values.
- Every visible text goes through the translation files, in every language file the repo has.
- Check who may see and use the control, on the screen and on the server.
- Keyboard and screen reader: labels on inputs, focus after opening and closing a dialog.
- If the ticket links a design, list what the design does not show (empty, error, long text, small screen) as open points.
