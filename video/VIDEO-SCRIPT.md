# ctx kit: 2-minute video script (kit 3.0)

Made in Clipchamp with text to speech. The full version, with the shot list and the second-by-second edit guide, is the
Claude Doc "ctx kit 2-minute video script". This file holds the narration, the image map and how to rebuild the images.

Record kit 3.0 (3.0.0-alpha.4). Parts that the proposed 3.1 could change are marked **[3.1 may change]**.
TTS reads about 150 words a minute: each segment is sized to its slot. Make one TTS clip per segment (T1 to T7).

| # | Time | Narration (paste into text to speech) | Images (video/images) | Record yourself |
| --- | --- | --- | --- | --- |
| 1 | 0:00-0:15 | AI coding agents are fast, but in a large, older codebase they guess. The ctx kit stops the guessing. It gives every agent the same map of your code, your rules and your team's way of working, kept in git. | 01-title (0:00-0:03) | R1: Explorer, expand docs/context, open AGENTS.md |
| 2 | 0:15-0:30 | It works with GitHub Copilot, Claude Code and Codex. One install adds context pages, rule files, hooks that keep them current, and agents that take a story from ticket to pull request. You approve every step. | 02-what-it-does; card-01..08 over R2 | R2: expand .claude/agents, .claude/skills, .githooks |
| 3 | 0:30-0:52 | Here is how it fits together. The context lives in the repo: AGENTS.md, rule files, and short pages under docs slash context. The ctx-context agent writes and maintains them. The ctx-dev agent runs your story, and calls reviewer agents for the plan, the code and security. A small script checks the pages stay true. | 03-architecture (crop 5 copies) **[3.1 may change]** | none |
| 4 | 0:52-1:10 | Setup is one command. Run the installer with the path to your repo. Then run doctor to check that everything is in place. Open workflow dot json to set your team's choices, like how to plan and how to name branches, or leave them on ask. | 04-setup (0:52-0:55); sample-05, sample-06 | R4: install.mjs, doctor, open workflow.json |
| 5 | 1:10-1:30 | Next, create the context. Ask the ctx-context agent to set up context for this repo. It reads the code, asks you only what the code can't tell it, and writes the pages. Check and readiness show what is covered. Review the change and commit it, like code. | 05-context-creation (1:10-1:13); sample-01..04, sample-07 | R5: chat prompt, questions (sped up), Source Control, check + readiness |
| 6 | 1:30-1:52 | Now the daily work. Tell ctx-dev: start story, or fix bug, with the ticket number. It finds the code, asks a few questions, and writes a plan or a failing test. Once you approve, it builds test first, runs the reviews, and writes the pull request text. You commit and push. | 06-story-flow (1:30-1:33); sample-08..11 **[3.1 may change: one reviewer]** | R6: "Use the ctx-dev agent to fix bug <id>", questions, failing test, green run, review, PR text |
| 7 | 1:52-2:00 | In our test on real open-source projects, it changed the same code as the merged fix in all five stories. | 07-scorecard (1:52-1:57), 08-end (1:57-2:00) | none |

## Clipchamp, in short
1. Make T1 to T7 first (Record & create > Text to speech; one voice for all). Note each clip's length.
2. Lay the audio end to end with ~0.3 s gaps. The audio sets the timing; cut the video to fit it.
3. Under each audio clip put its images and recordings. Speed up agent runs 4x to 16x (Speed in the property panel).
4. A full stop is a moderate pause, a comma a short one. If a clip runs long, nudge the pace slider right.
5. Voices stuck on "loading" on a work laptop: the firewall blocks Microsoft's TTS endpoints or WebSockets; ask IT.

## Images
34 PNGs, 1920x1080, white with a blue accent:
- `01`-`08`: slides for each segment.
- `card-01`-`card-15`: one card per kit file or agent: what it does and when it is used.
- `sample-01`-`sample-11`: real excerpts of files the kit created in the Apache Fineract and Mifos web-app test run
  (Dec 2026), in an editor frame.

Rebuild: `node video/generator/gen.js <out>` and `node video/generator/samples.js <out>` (Playwright; the sample
script reads excerpts from a local test run, so edit its paths first).
