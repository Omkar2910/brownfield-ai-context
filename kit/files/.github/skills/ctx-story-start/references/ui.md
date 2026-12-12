# UI stories: from a design to code

Read this only when the story changes a screen. Goal: the plan reuses our components and tokens, covers every
state, and the result is checked against the design. A design is a reference, never code to paste: Figma's
generated code (React and Tailwind by default) and HTML exports are translated into this repo's components.

## 1. Find the design (first match; `ui.design` in `.ai-kit/workflow.json` can force one or turn it off)
1. **Figma**, when the work item or the person gives a Figma link (`figma.com/design/...?node-id=...`) and a Figma
   MCP server is connected. Link the frame, not the whole file.
2. **HTML reference**, a Figma-to-HTML export: a link or attachment on the work item, or the folder in
   `ui.htmlRefs` (or "Design sources" on the repo's `docs/context/design-system.md`).
3. **Screenshot or image** attached to the work item.
4. **None:** the story's words plus the nearest existing screen (`context-tools find`), and say so in the pack.
No design and the story adds or changes layout: ask the person for a link before planning (it counts towards the question budget).

## 2. Map it
**One screen:** follow the `ctx-ui-mapper` agent file yourself and write the UI spec
(`references/ui-spec.template.md`, at most 60 lines) into the pack. **Several screens, each with a design:** run
one `ctx-ui-mapper` subagent per screen, in parallel, with the design link or file, the screen's route if known,
and the repo. Design output is large (a frame's code and screenshot can be thousands of tokens), so it stays in
the subagents; each returns a UI spec. No subagents in your tool: one screen at a time, yourself.

## 3. Ask about the gaps (part of `ctx-grill`, within the question budget; the mapper cannot ask)
Ask only what the design and code do not answer, most important first:
- states the design does not show: loading, empty, error, no permission, very long text or many rows;
- behaviour: what each action does, validation messages, what is disabled when;
- design elements with **no matching component** in the map: reuse which existing one, or build a new one;
- values with **no matching token**: which token, or is the design off-system;
- which API field fills each data element (from the UI spec's "Data" table), and who owns a missing one;
- breakpoints and widths that matter; accessibility needs beyond the repo's rules;
- text: new i18n keys, and the words in other languages if the team supplies them.

## 4. Plan
The UI spec goes into the story pack (and into OpenSpec's `design.md` in OpenSpec mode). Tasks per component,
each with its test first: a component test per state (and per role if visibility depends on it), then the
component, then wiring to the API. A new shared component is its own task, reviewed like an API change.

## 5. Build
Use only mapped components and tokens; no hex values, pixel values outside tokens, new icon packages or
hard-coded text. Assets from the design: download them through the Figma tools into the repo's asset folder.

## 6. Check against the design (`ui.visualCheck`: off, ask, on)
With a browser tool (a Playwright MCP server, or the editor's browser) and the app running locally: open the
route, take a screenshot per state you can reach, and compare it with the design's screenshot (Figma
`get_screenshot`, or the HTML reference opened in the browser). List differences: layout, spacing, colours,
text, missing elements. Fix what the person agrees with. This is a visual judgement, not a pixel diff. Without a
browser tool or a running app, list the checks for the person to do by eye.
`ctx-reviewer` also checks the UI rules: mapped components only, tokens only, every state tested, i18n keys,
accessibility rules from the design-system page.

## 7. Finish
New component-map rows, tokens or screens learned in the story: propose them for
`docs/context/design-system.md` and the screens page (with a yes, like every lesson). New words people used
for the screen go to the term map.
