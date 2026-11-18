---
name: herdr-worktree
description: Open a new herdr worktree. Load when the user asks for a herdr worktree, or wants one removed.
---

This skill opens a new herdr worktree from the current commit, in its own workspace. Opening one is what the user wants unless they say otherwise. It decides everything itself and runs straight through without questions to the user.

1. Run `test "${HERDR_ENV:-}" = 1`. When it fails, tell the user this session is outside herdr and stop.

2. Run `git worktree list --porcelain | head -1`. The path after `worktree` is the parent checkout, the one path herdr creates worktrees from, whether this session runs in it or in a linked worktree.

3. Name the worktree `<repository>-<word>` in lowercase: the parent checkout's folder name, then one word (`shop-login`). The word says what the worktree is for when the conversation gives a reason for it, and is a random vegetable otherwise. Add another hyphenated word only when that branch already exists (`shop-login-tokens`). The name is also the branch and the herdr workspace.

4. Create the worktree from the parent checkout, based on this session's commit:

   ```bash
   herdr worktree create --cwd <parent checkout> --branch <name> --base "$(git rev-parse HEAD)" --label <name> --no-focus
   ```

   Its shell pane is `.result.root_pane.pane_id`, for whatever runs in the worktree next.

5. Tell the user the workspace's name.

## Removing a worktree

Only when the user asks to remove one:

1. Find the worktree's `open_workspace_id` and `branch` with `herdr worktree list --cwd <parent checkout>`, the parent checkout being the first path of `git worktree list`.

2. Remove the checkout:

   ```bash
   herdr worktree remove --workspace <workspace id>
   ```

3. Delete the branch from the parent checkout with `git branch -d <name>`, which deletes only a fully merged branch. When git refuses, keep the branch and tell the user it holds unmerged work.

When a command fails, give the user its message and stop.
