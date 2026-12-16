# Changelog

## 4.0.0-beta.2 (16 December 2026): one version per branch, context creation documented

- New branch `ctx/4.0` holds only kit 4.0: the kit, setup, tests and two docs. The 3.x guides, web pages,
  reports, research notes, demo, video material and templates were removed from this branch (they stay on `main`
  and the older branches).
- `docs/CONTEXT-CREATION.md`: the three context levels (repo essentials, product picture, in-depth pages), the
  flow, the setup questions, the five questions `ctx-create` asks and where each answer goes, every file created
  and what it is for, and how context stays true.
- `docs/HOW-IT-WORKS.md` is now `docs/HOW-IT-WORKS.md`. No change to agents, skills or the installer.

## 4.0.0-beta.1 (16 December 2026): six named agents, one review only where it matters

The release candidate of 4.0. Full design, diagrams and what each part does: `docs/HOW-IT-WORKS.md`.

**Changed**
- **Six named agents are installed by default again** (`ctx-dev`, `ctx-context`, `ctx-researcher`, `ctx-ui-mapper`,
  `ctx-reviewer`, `ctx-security`), rewritten for the one-chat flow. Each helper runs only on a trigger: a
  researcher per extra repo, the UI mapper when a design is linked, one review for a sensitive story, ctx-context
  for setup and approved lessons. `ctx-plan-reviewer` stays optional.
- **At most one fresh review per story, sensitive stories only** (`workflow.json` `review`: `sensitive` default |
  `always` | `off`; the alpha's `auto` and `on` are read as `sensitive` and `always`). `ctx-security` reviews
  security fixes and changes to authentication, permissions, secrets, personal data or `sensitivePaths`;
  `ctx-reviewer` reviews money, data and migrations, and API or event contracts. Never both.
- **One fix pass:** Blockers and Should-fix items go back to the builder once; a skipped Should-fix needs a
  one-line reason in the pull request text.
- **Reviewer brief:** the review agent gets the work item, acceptance checks, plan, answers and assumptions and
  the changed files (not the chat). `ctx-reviewer` adds security, money and data checks, since it is the only
  review those stories get. `ctx-security` gains an on-demand mode for a branch, folder or scanner report.
- `ctx-dev` is now a short agent that runs `ctx-story` and holds the helper trigger table; `ctx-researcher` and
  `ctx-ui-mapper` no longer depend on `find`, `pages-for` or the 3.x story pack; `ctx-ui-mapper` is design-tool
  neutral.

**Upgrade note:** `--upgrade` from the alpha adds the four agents back. `workflow.json` is the team's and is not
changed; `"review": "auto"` keeps working as `sensitive`.

## 4.0.0-alpha.1 (December 2026): thin by default

Built from the 3.1 vs no-kit test: a plain agent matched 3.1 on 3 of 5 stories at about a third of the tokens;
3.1 won where it asked the right question. 

**Added**
- **`ctx-story` skill:** the whole story in one chat: read, an uncertainty ledger, questions with no cap
  (always for high-impact and sensitive unknowns, rounds of up to 5), a 5 to 10 line plan that waits for a yes
  only for sensitive changes, tests first, a fresh `ctx-reviewer` subagent, pull request text, up to 3 lessons.
- `install.mjs --with <names>|all` (and `setup.mjs --with`): adds parts from `kit/optional/`; recorded in
  `.ai-kit/kit.json` `extras` and kept on `--upgrade`.
- `workflow.json` keys `planStop` (sensitive | always | never), `sensitivePaths`, `review` (auto | on | off),
  `openspec` (off | on), `security.framework`.

**Changed**
- Default install: 4 skills (`ctx-create`, `ctx-story`, `ctx-learn`, `ctx-setup`) and 2 agents (`ctx-reviewer`,
  `ctx-security`). Every other 3.x skill and agent moved to `kit/optional/`.
- `ctx-create` writes or prunes `AGENTS.md` only (under 100 lines, with a person's answers); in-depth pages are
  optional (`ctx-deep`).
- `ctx-reviewer` is a self-contained completion review (no plan mode, no dependency on `pages-for` or
  `ctx-pr-review`); `ctx-security` reads `security.framework` and `AGENTS.md` instead of `pages-for`.
- Hooks: only `post-edit` is installed. `--upgrade` removes the kit's session-start and stop entries and keeps the team's own.
- `context-tools next` offers a step only when its skill is installed, and ends with `/ctx-story`.

**Upgrade note:** `--upgrade` from 3.x removes the kit skills and agents that left the default and lists them.
Run it with `--with <names>` (or `--with all`) to keep any.

Versions before 4.0 are described in the changelog on `main`.
