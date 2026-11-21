---
name: herdr-architect
description: Start a fresh agent session in a new herdr worktree that architects a piece of work with the user. Load when the user asks for a herdr architect, or wants an idea architected in a new worktree or session.
---

This skill sends an idea to a new herdr worktree to be architected there. It
opens the worktree from the current commit, starts an agent in it, and sends it
the user's input and the context around it as its first prompt, which starts
that session on the `architect` skill.

## Defaults

Used unless the user says otherwise.

- Harness: Claude Code
- Model: Fable 5.2
- Effort: medium

The model and effort belong to Claude Code: another harness runs on its own
defaults unless the user names them.

## Steps

1. Settle the input, what the user wants architected: what the user said when
   asking, else what the conversation makes plain. When neither settles it, ask
   the user. The grounding, the questions and the design are the new session's
   work, so this session reads and decides nothing for them. From here on the
   skill runs through without questions.

2. Pick the worktree's `<words>`: one or two lowercase words in the singular,
   hyphenated, with one preferred. They are the general, technical term for the
   area the work is in, the one that still fits when the work moves on from the
   part it started with. [Names](#names) builds every name from them.

3. Commit this session's uncommitted work when it belongs to the work that moves
   to the worktree and commits cleanly, so the worktree starts with it.

4. Start the worktree and its agent at once, with one command in the background,
   so the agent comes up while the brief is written. With the default harness,
   model and effort:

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

   The parent checkout is the one path herdr creates worktrees from, whether
   this session runs in it or in a linked worktree. For another harness,
   `herdr agent start --help` lists the kinds, and the harness's own flags go
   after `--`. When the command prints `outside herdr`, tell the user and stop.
   When it says the branch or the agent exists, pick other words and run it
   again.

   When the agent's start fails with `agent_not_ready`, it has the agent waiting
   at a prompt of its harness. In a repository or worktree the harness has not
   seen, that is the question whether to trust the folder. This session already
   works in that repository, so accept it yourself, without a question to the
   user: read the pane with `herdr agent read <agent name> --source visible`,
   choose the option that trusts the folder with
   `herdr agent send-keys <agent name> <keys>`, such as `enter` when it is
   already selected, and check with `herdr agent get <agent name>` that the
   agent's status is `idle`, looking again when the harness is still starting.
   Any other prompt, such as a login, is the user's: tell them what it asks.

5. Write the brief as prompt text, kept in this conversation. It is complete
   when the new session can start the `architect` skill from it alone:
   - It opens by telling the agent to load the `architect` skill and run it on
     what follows.
   - It gives the input in the user's own words.
   - It gives the context: what in this conversation bears on the input, such as
     what led to it, what was found or ruled out, and what the user already
     decided, stated as settled so the interview leaves it alone.
   - Files are named by their path from the repository root, and whatever a
     file, issue, commit or diff already captures is referenced by path or URL.
   - It says where the session finds itself: its branch, the parent checkout's
     path that step 4 printed, and that the work is headed for the local `main`,
     where the `herdr-finish` skill lands it on the user's word.
   - Secrets and personal information are redacted.

6. Send the brief as the agent's prompt once step 4 has returned and the agent
   is `idle`. The quoted heredoc passes the text through the shell unchanged,
   with a delimiter that does not occur in it, and `--wait` returns once the
   agent has taken it up:

   ```bash
   herdr agent prompt <agent name> "$(cat <<'BRIEF'
   <brief>
   BRIEF
   )" --wait --until working --until blocked --timeout 30000
   ```

   On `blocked` in `.result.agent.agent_status`, the agent waits at an approval
   or a question: read it with `herdr agent read <agent name> --source visible`
   and tell the user what it asks. A timeout or a stalled prompt is not a
   failure either: read the pane the same way, tell the user what it shows and
   whether the brief arrived, and send nothing twice.

7. Tell the user the workspace's name, which harness and model run in it, and
   that the session there comes to them with its questions and its sketch.

When a herdr command fails in a way the steps do not cover, give the user its
message, and the workspace's name when the worktree already exists, and stop.

## Names

| Thing     | Name                   |
| --------- | ---------------------- |
| Workspace | `<repository>/<words>` |
| Branch    | `worktree-<words>`     |
| Agent     | `<repository>-<words>` |

`<repository>` is the parent checkout's folder name in lowercase letters, digits
and hyphens, as step 4 builds it. herdr wants an agent name to start with a
letter and stay within 32 characters: for a repository whose name breaks that,
set `repo` in the command to a short form that fits.
