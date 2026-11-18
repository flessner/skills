---
name: herdr-handoff
description: Hand work off to a fresh Claude session in a new herdr worktree. Load when the user asks for a herdr handoff or wants to continue this work in a herdr worktree.
disable-model-invocation: true
---

This skill moves the current work into its own herdr worktree: it writes a handoff document, creates the worktree, and starts a Claude session there with the handoff as its prompt.

1. Run `test "${HERDR_ENV:-}" = 1`. When it fails, tell the user this session is outside herdr and stop.

2. Write the handoff document by following [`../handoff/SKILL.md`](../handoff/SKILL.md). The worktree starts from the last commit, so when uncommitted changes matter to the next session, ask the user whether to commit them first.

3. Name the worktree with the one word that says what the next session focuses on, in lowercase letters (`login`, `billing`). Add a second word with a hyphen only when that branch already exists (`login-tokens`). The name is also the branch, the workspace and the agent.

4. Create the worktree and read the pane from `.result.root_pane.pane_id`:

   ```bash
   herdr worktree create --cwd "$PWD" --branch <name> --base HEAD --label <name> --no-focus
   ```

5. Start Claude in that pane and give it the handoff:

   ```bash
   herdr agent start <name> --kind claude --pane <pane id>
   herdr agent prompt <name> "$(cat <handoff document>)"
   ```

6. Tell the user the workspace's name and that the session is running in it.

When a herdr command fails, give the user its message and stop.
