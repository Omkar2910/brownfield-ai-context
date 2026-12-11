---
type: Context Page
status: draft
dimension: design-system
owner: "<team>"
verified: []
---
# Design system and Figma-to-code map: <UI repo name>

<What an agent needs to turn a design (Figma frame, HTML export, screenshot) into this repo's code: which
components to reuse, which tokens to use, and the rules reviewers enforce. Facts from the code only; name every
component, file and token in backticks.>

## Component library
- Library and version: <e.g. our shared UI library `@org/ui` 4.x, Angular Material 17> (from `package.json`)
- Where shared components live: <path> [anchor: <path>]
- Rule: <e.g. never build a new table, use `OrgDataTableComponent`>

## Figma-to-code map
<One row per design component people use in Figma. The agent maps every element of a design through this table
before planning. A Figma component with no row is a question for the person, not a new component.>
| Figma component (as named in the design library) | Our component | Selector / import | Notes (variants, inputs) |
| --- | --- | --- | --- |
| <Button / Primary> | `OrgButtonComponent` | `<org-button variant="primary">` | <size, icon, disabled> |

## Tokens
<Where colours, spacing, typography and breakpoints are defined, and the rule for using them.>
| Kind | Defined in | Use as | Never |
| --- | --- | --- | --- |
| Colour | `<src/styles/_tokens.scss>` | `var(--org-color-primary)` | hex values in components |
| Spacing | | | |
| Typography | | | |
| Breakpoints | | | |

## Layout, states and text
- Page layout and grid: <shell layout component, how a new screen is added to the shell>
- States every screen handles: <loading (`OrgSpinner`), empty, error (`OrgErrorPanel`), no permission>
- Text: <i18n files and key pattern, e.g. `REPORT.SUMMARY.TITLE` in `src/assets/i18n/en.json`; no hard-coded text>
- Icons and images: <icon set and how to add one; never add a new icon package>
- Accessibility rules reviewers check: <labels, focus order, contrast>

## Design sources
- Figma: <design library file and team project, or "none">
- HTML references: <where Figma-to-HTML exports live, e.g. `docs/design/html/`, or "none">

## Unverified
