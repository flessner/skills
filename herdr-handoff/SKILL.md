---
name: herdr-handoff
description: Hand work off to a fresh agent session in a new herdr worktree. Load when the user asks for a herdr handoff, wants to continue work in a new session in a herdr worktree, or wants a handoff's worktree removed.
---

This skill hands work to a fresh agent session in a new herdr worktree. It compiles a handoff, opens the worktree from the current commit, starts the agent there, and sends the handoff straight to it as its prompt. A request to remove a handoff's worktree goes to [Removing a worktree](#removing-a-worktree) alone.

## Inputs

Inputs come from what the user said when asking for the handoff. One without a default is settled in the steps. The model and effort defaults belong to Claude Code: another harness runs on its own defaults unless the user names them.

| Input   | Default     |
| ------- | ----------- |
| Request | -           |
| Harness | Claude Code |
| Model   | Fable 5.2   |
| Effort  | medium      |

## Steps

1. Run `test "${HERDR_ENV:-}" = 1`. When it fails, tell the user this session is outside herdr and stop.

2. Settle the request, what the next session is to do: what the user said when asking for the handoff, else what the conversation makes plain. When neither settles it, ask the user. From here on the skill runs through without questions.

3. Compile the handoff as prompt text, kept in this conversation. It is complete when a fresh agent can do that work from it alone: every decision, open question and next step that lives only in this conversation is in it.
   - It states where the work ends. Unless the user stated otherwise, that is landed on the local `main`: committed on the worktree's branch and merged into `main` in the parent checkout. The merge happens only into a parent checkout that is on `main` with nothing uncommitted; otherwise the next agent leaves its branch unmerged and says so.
   - Its reader works in the new worktree, so files are named by their path from the repository root.
   - Whatever a spec, plan, issue, commit or diff already captures is referenced by path or URL.
   - The worktree starts from the last commit. Uncommitted changes the work needs are named, together with the checkout that holds them, so the next agent can copy them over.
   - It names the skills the next agent should load.
   - Secrets and personal information are redacted.

4. Run `git worktree list --porcelain | head -1`. The path after `worktree` is the parent checkout, the one path herdr creates worktrees from, whether this session runs in it or in a linked worktree.

5. Pick the worktree's `<words>`: one or two lowercase words in the singular, hyphenated, with one preferred. They are the general, technical term for the area the work is in, the one that still fits when the work moves on from the part it started with. [Names](#names) builds every name from them. When the branch already exists (`git rev-parse --verify --quiet refs/heads/worktree-<words>` prints it), pick other words.

6. Create the worktree from the parent checkout, based on this session's commit, and take `.result.root_pane.pane_id`:

   ```bash
   herdr worktree create --cwd "<parent checkout>" --branch worktree-<words> --base "$(git rev-parse HEAD)" --label "<repository>/<words>" --no-focus
   ```

7. Start the harness in that pane with the model and effort. With the defaults:

   ```bash
   herdr agent start <repository>-<words> --kind claude --pane <pane id> -- --model claude-fable-5-2 --effort medium
   ```

   For other inputs, `herdr agent start --help` lists the harnesses as kinds, and the harness's own flags go after `--`.

8. Send the handoff as the agent's prompt. The quoted heredoc passes the text through the shell unchanged, with a delimiter that does not occur in the handoff, and `--wait` returns once the agent has taken it up:

   ```bash
   herdr agent prompt <repository>-<words> "$(cat <<'HANDOFF'
   <handoff>
   HANDOFF
   )" --wait --until working --until blocked --timeout 30000
   ```

   On `blocked` in `.result.agent.agent_status`, the agent waits at an approval or a question: read it with `herdr agent read <repository>-<words> --source visible` and tell the user what it asks.

9. Tell the user the workspace's name and which harness and model run in it.

When a herdr command fails, give the user its message, and the workspace's name when the worktree already exists, and stop.

## Names

| Thing     | Name                   |
| --------- | ---------------------- |
| Workspace | `<repository>/<words>` |
| Branch    | `worktree-<words>`     |
| Agent     | `<repository>-<words>` |

`<repository>` is the parent checkout's folder name, in lowercase letters, digits and hyphens, cut so that `<repository>-<words>` stays within the 32 characters herdr allows an agent name. The agent has the workspace's name with the `/` as a `-`. The branch says `worktree` instead of the repository, so that handoff branches stand out in `git branch`. Agent names are shared by all of herdr: when `herdr agent get <agent name>` succeeds, the name is taken, so pick other words.

## Removing a worktree

Only when the user asks to remove one:

1. Find the worktree's `open_workspace_id`, `branch` and `path` with `herdr worktree list --cwd "<parent checkout>"`, the parent checkout being the first path of `git worktree list`.

2. Remove the checkout:

   ```bash
   herdr worktree remove --workspace <workspace id>
   ```

   A worktree whose `open_workspace_id` is null has no workspace: remove it with `git -C "<parent checkout>" worktree remove "<path>"`.

3. Delete the branch from the parent checkout with `git branch -d <branch>`, which deletes only a fully merged branch. When git refuses, keep the branch and give the user git's message.
