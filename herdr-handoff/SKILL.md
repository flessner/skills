---
name: herdr-handoff
description: Hand work off to a fresh Claude session in a new herdr worktree. Load when the user asks for a herdr handoff or wants to continue this work in a herdr worktree.
disable-model-invocation: true
---

This skill moves the current work into its own herdr worktree: it writes a handoff document, creates the worktree, and starts a Claude session there with the handoff as its prompt.

1. Run `test "${HERDR_ENV:-}" = 1`. When it fails, tell the user this session is outside herdr and stop.

2. Write the handoff document by following [`../handoff/SKILL.md`](../handoff/SKILL.md). Its reader works in the new worktree, so it names files by their path from the repository root. The worktree starts from the last commit, so when uncommitted changes matter to the next session, ask the user whether to commit them first.

3. Run `git worktree list --porcelain | head -1`. It prints the parent checkout, the one path herdr creates worktrees from, whether this session runs in it or in a linked worktree.

4. Name the worktree `<workspace>-<word>` in lowercase: the parent checkout's folder name, then the one word that says what the next session focuses on (`shop-login`). Add another hyphenated word only when that branch already exists (`shop-login-tokens`). The name is also the branch, the workspace and the agent.

5. Create the worktree from the parent checkout, based on this session's commit, and read the pane from `.result.root_pane.pane_id`:

   ```bash
   herdr worktree create --cwd <parent checkout> --branch <name> --base "$(git rev-parse HEAD)" --label <name> --no-focus
   ```

6. Start Claude in that pane and give it the handoff:

   ```bash
   herdr agent start <name> --kind claude --pane <pane id>
   herdr agent prompt <name> "$(cat <handoff document>)"
   ```

7. Tell the user the workspace's name and that the session is running in it.

When a herdr command fails, give the user its message and stop.
