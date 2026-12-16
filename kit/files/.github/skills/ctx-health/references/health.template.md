---
title: Codebase health
status: draft
owner: <tech lead>
verified: []
---
# Codebase health: <repo>

<Two to four lines: the state of the code, the top risks, and what the team decided to do about them.>

## Findings
| # | Area | Problem | Evidence | Impact | Effort | Risk | Backlog item |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F-1 | `<module>` | <hotspot / competing pattern / untested / old platform / scanner finding> | <counts, files, command> | high/med/low | S/M/L | H-1 |

## Backlog
Pick an item up with the ctx-dev agent: "fix health item H-1" (or `/ctx-story H-1`). ctx-dev updates its status.

| ID | Rank | Type | Item | Why this rank | Done when | Plan | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| H-1 | 1 | refactor / upgrade | <what to change, in one line> | <impact, risk> | <exit criteria> | <plan file for a large item, or -> | open |

## Do-not-copy patterns (mirrored in AGENTS.md)
| Area | Legacy pattern (how it is) | Target for new code (how it should be) | Confirmed by |
| --- | --- | --- | --- |

## Level to reach before deep context pages (per module)
| Module | Supported versions | One pattern per concern | Characterization tests | No critical/high findings | Met? |
| --- | --- | --- | --- | --- | --- |

## Not checked
- <signals not collected, and why>
