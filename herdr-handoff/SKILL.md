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

1. Settle the request, what the next session is to do: what the user said when asking for the handoff, else what the conversation makes plain. When neither settles it, ask the user. From here on the skill runs through without questions.

2. Pick the worktree's `<words>`: one or two lowercase words in the singular, hyphenated, with one preferred. They are the general, technical term for the area the work is in, the one that still fits when the work moves on from the part it started with. [Names](#names) builds every name from them.

3. Commit this session's uncommitted work when it belongs to the work handed off and commits cleanly, so the worktree starts with it.

4. Start the worktree and its agent at once, with one command in the background, so the agent comes up while you compile the handoff. With the default harness, model and effort:

   ```bash
   test "${HERDR_ENV:-}" = 1 || { echo "outside herdr"; exit 1; }
   words=<words>
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   repo=$(basename "$parent" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')
   git rev-parse --verify --quiet "refs/heads/worktree-$words" >/dev/null && { echo "branch worktree-$words exists"; exit 1; }
   herdr agent get "$repo-$words" >/dev/null 2>&1 && { echo "agent $repo-$words exists"; exit 1; }
   created=$(herdr worktree create --cwd "$parent" --branch "worktree-$words" --base "$(git rev-parse HEAD)" --label "$repo/$words" --no-focus) || exit 1
   pane=$(echo "$created" | grep -o '"pane_id":"[^"]*"' | head -1 | cut -d'"' -f4)
   [ -n "$pane" ] || { echo "no pane: $created"; exit 1; }
   echo "workspace $repo/$words, agent $repo-$words, parent checkout $parent"
   herdr agent start "$repo-$words" --kind claude --pane "$pane" -- --model claude-fable-5-2 --effort medium
   ```

   The parent checkout is the one path herdr creates worktrees from, whether this session runs in it or in a linked worktree. For another harness, `herdr agent start --help` lists the kinds, and the harness's own flags go after `--`. When the command prints `outside herdr`, tell the user and stop. When it says the branch or the agent exists, pick other words and run it again.

   When the agent's start fails with `agent_not_ready`, it has the agent waiting at a prompt of its harness. In a repository or worktree the harness has not seen, that is the question whether to trust the folder. This session already works in that repository, so accept it yourself, without a question to the user: read the pane with `herdr agent read <agent name> --source visible`, choose the option that trusts the folder with `herdr agent send-keys <agent name> <keys>`, such as `enter` when it is already selected, and check with `herdr agent get <agent name>` that the agent's status is `idle`, looking again when the harness is still starting. Then it gets the handoff. Any other prompt, such as a login, is the user's: tell them what it asks.

5. Compile the handoff as prompt text, kept in this conversation. It is complete when a fresh agent can do that work from it alone: every decision, open question and next step that lives only in this conversation is in it.
   - It states where the work is headed. Unless the user stated otherwise, that is the local `main`: the next agent commits on the worktree's branch, tells the user when the work is ready to land, and merges into `main` in the parent checkout, whose path step 4 printed and the handoff names, on the user's word.
   - Its reader works in the new worktree, so files are named by their path from the repository root.
   - Whatever a spec, plan, issue, commit or diff already captures is referenced by path or URL.
   - The worktree starts from this session's last commit, with the work of its branch. Uncommitted changes that are still left and that the work needs are named, together with the checkout that holds them, so the next agent can copy them over.
   - It names the skills the next agent should load.
   - Secrets and personal information are redacted.

6. Send the handoff as the agent's prompt once step 4 has returned and the agent is `idle`. The quoted heredoc passes the text through the shell unchanged, with a delimiter that does not occur in the handoff, and `--wait` returns once the agent has taken it up:

   ```bash
   herdr agent prompt <agent name> "$(cat <<'HANDOFF'
   <handoff>
   HANDOFF
   )" --wait --until working --until blocked --timeout 30000
   ```

   On `blocked` in `.result.agent.agent_status`, the agent waits at an approval or a question: read it with `herdr agent read <agent name> --source visible` and tell the user what it asks. A timeout or a stalled prompt is not a failure either: read the pane the same way, tell the user what it shows and whether the handoff arrived, and send nothing twice.

7. Tell the user the workspace's name and which harness and model run in it.

When a herdr command fails in a way the steps do not cover, give the user its message, and the workspace's name when the worktree already exists, and stop.

## Names

| Thing     | Name                   |
| --------- | ---------------------- |
| Workspace | `<repository>/<words>` |
| Branch    | `worktree-<words>`     |
| Agent     | `<repository>-<words>` |

`<repository>` is the parent checkout's folder name in lowercase letters, digits and hyphens, as step 4 builds it. herdr wants an agent name to start with a letter and stay within 32 characters: for a repository whose name breaks that, set `repo` in the command to a short form that fits.

## Removing a worktree

Only when the user asks to remove one, and when it is clear which one; when several fit, ask. Removing a worktree closes its workspace, so when the worktree's `open_workspace_id` is this session's `$HERDR_WORKSPACE_ID`, tell the user to ask from another workspace and stop.

1. Find the worktree's `open_workspace_id`, `branch` and `path` with `herdr worktree list --cwd "<parent checkout>"`, the parent checkout being the first path of `git worktree list`.

2. Remove the checkout:

   ```bash
   herdr worktree remove --workspace <workspace id>
   ```

   A worktree whose `open_workspace_id` is null has no workspace: remove it with `git -C "<parent checkout>" worktree remove "<path>"`.

3. Delete the branch from the parent checkout with `git branch -d <branch>`, which deletes only a fully merged branch. When git refuses, keep the branch and give the user git's message.
