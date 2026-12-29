# The context kit

This folder is a kit for AI coding tools. It is not an application. People open it, or name it from another folder, because they want to use the kit in **their** repositories.

- **"Set this up", "install the kit", "update the kit", "remove the kit":** follow [kit/skills/ctx-setup/SKILL.md](kit/skills/ctx-setup/SKILL.md). The installer is `kit/install.mjs`. Never install the kit into this folder.
- **"Create the context"** after that: [kit/skills/ctx-create-context/SKILL.md](kit/skills/ctx-create-context/SKILL.md), in the repository of the person, not here.
- **A question about the kit:** [README.md](README.md), then `docs/`.
- **A change of the kit itself:** the program is in `kit/.ctx`, the skills in `kit/skills`, the agents in `kit/agents`. It has no dependencies, and shall have none. Tests: `node --test test/kit.test.mjs test/faults.test.mjs`.
