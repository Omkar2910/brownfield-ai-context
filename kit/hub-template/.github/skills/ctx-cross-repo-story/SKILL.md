---
name: ctx-cross-repo-story
description: Plan and run a story that touches several repos (micro-frontends, shell, backend services, shared libraries) using the product context hub. Use when a story spans more than one repo, changes an API that other repos call, or when asked to "plan this across repos".
---

# Cross-repo story

Goal: one agreed plan for the whole story, then a normal, small change in each repo, in the right order.

## Steps
1. **Read the story** (from the Azure DevOps tool if connected, otherwise ask the user to paste it).
2. **Find the repos.** Read `context/system-map.md` in the hub (generated from `catalog.json`). List the
   repos the story touches and why. If the feature has a flow page (a "Where to look" line in the home
   `AGENTS.md` names each one), read it: it says what passes between the repos today and what happens when one
   side fails. Open the repo page a flow step links only for the steps this story changes. For each service whose API changes, run `node scripts/hub.mjs impact <service>`
   to find every micro-frontend that calls it, and say whether each is affected.
3. **Check the window.** If a needed repo is not open in this VS Code window, tell the user to run
   `node scripts/hub.mjs workspace <repos or area>` in the hub and open the generated workspace file.
4. **Agree the contract first.** For every API change, write request and response examples and the
   permission it needs (from `contracts/<service>/`). For micro-frontend changes, list exposed routes/modules,
   shared dependencies and events that change. Open the platform page whose "Where to look" line matches
   (permissions: `context/platform/auth.md`; errors and logs: `errors-and-logging.md`; config:
   `runtime-config.md`; screen loading: `micro-frontends.md`), not the whole folder.
5. **Write the initiative note** `initiatives/<change-id>.md` from `initiatives/_template.md`: repos in
   order (services and libraries first, then micro-frontends, then the shell), the contract, platform
   items, impact. Use one change id for the whole story. Ask the user to review it with the tech lead.
6. **Per repo, in order:** build each repo's part with the `ctx-story` skill (or the `ctx-dev` agent), from
   step 4 (plan) on, using the contract agreed above: one branch and one pull request per repo, producers
   first. Each repo's own `AGENTS.md`, its "Where to look" and its rule files apply. With `openspec: on`, run
   every `openspec` command inside that repo. Do not change two repos in one step.
7. **After each merge:** update the initiative table (PR link, status). After a service merge, run
   `node scripts/hub.mjs contracts --sync` in the hub and commit the updated contract copy. If the story
   changed a hand-off, update the flow page (its "Context impact" line in the pull request names it).
8. **Finish:** every repo's change archived, the catalog updated if a dependency was added or removed
   (then `node scripts/hub.mjs map`), the initiative marked done.

## Finish
End your reply with this block, filled in:
- **What changed:** the initiative file and the change folders per repo, as links.
- **Checks:** `hub.mjs impact` for each repo that changes, and consumers not open in the window.
- **Next:** the exact next command per repo, producers first.
