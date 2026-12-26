# Changelog

## 5.0.0-alpha.1
A new design, separate from the 3.x and 4.0 lines.
- Three skills and one reviewer in place of the earlier set of agents and page types.
- Rules are facts with an owner, a review date and optional proof, and `verify` tests them.
- `start`, `impact`, `who-uses`: likely files, missed files and callers from code links, Git history and maps of other repos.
- `check` and `done`: a result counts only for the exact files it ran on. Failures that were there before are shown apart.
- `modernize`: behaviour is locked with tests before code changes.

Alpha means: try it with one or two teams. The optional finish hook has not been confirmed in every AI tool.
