---
title: Codebase health
status: draft
owner: <tech lead>
verified: []
---
# Codebase health: <repo>

<Two to four lines: the state of the code, the top risks, and what the team decided to do about them.>

## Findings
| # | Area | Problem | Evidence | Impact | Effort | Risk | Suggested fix |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `<module>` | <hotspot / competing pattern / untested / old platform / scanner finding> | <counts, files, command> | high/med/low | S/M/L | high/med/low | <refactor or upgrade, in one line> |

## Ranked backlog
1. <Refactor or upgrade item>: <why first>. Exit: <what done means>.

## Do-not-copy patterns (mirrored in AGENTS.md)
| Area | Legacy pattern (how it is) | Target for new code (how it should be) | Confirmed by |
| --- | --- | --- | --- |

## Level to reach before deep context pages (per module)
| Module | Supported versions | One pattern per concern | Characterization tests | No critical/high findings | Met? |
| --- | --- | --- | --- | --- | --- |

## Not checked
- <signals not collected, and why>
