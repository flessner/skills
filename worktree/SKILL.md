---
name: worktree
description: Create a git worktree for a piece of work, and start an agent session in it when asked. Load when the user asks for a worktree, or wants work started or continued in a new worktree.
---

This skill creates a git worktree on a new branch from the current commit. When
the user wants work started there, it also starts an agent session in the
worktree and gives it its first prompt. Inside herdr the worktree is a workspace
of its own, and the session runs in it.

## Defaults

Used unless the user says otherwise.

- Session: no
- Harness: Claude Code
- Model: Opus 5.5
- Effort: high

A session is started when the request names work beyond the worktree itself, or
gives a prompt or a handoff for it. That work moves to the worktree: asked for a
worktree and a sketch of something, this skill starts a session there that
sketches it, and this session does none of that work itself.

A skill can declare a model and effort of its own in its Defaults. When the
session's work starts with such a skill, its choice replaces this skill's: read
it from the skill's `SKILL.md`, which sits in a folder beside this skill's. What
the user names wins over both. The model and effort belong to Claude Code:
another harness runs on its own defaults unless the user names them.

## Steps

1. Settle the request: what the worktree is for, and whether a session starts in
   it and on what. Take it from what the user said when asking, else from what
   the conversation makes plain. When neither settles it, ask the user. From
   here on the skill runs through without questions. The worktree is always one
   of the repository this session works in, so inside herdr it groups under that
   repository. Only when the user asks for it does the work go to another
   repository or a scratch one.

2. Pick the worktree's `<words>`: one or two lowercase words in the singular,
   hyphenated, with one preferred. They are the general, technical term for the
   area the work is in, the one that still fits when the work moves on from the
   part it started with. [Names](#names) builds every name from them.

3. Commit this session's uncommitted work when it belongs to the work that moves
   to the worktree and commits cleanly, so the worktree starts with it.

4. Create the worktree with one command. When a session starts in it, run the
   command in the background, so the agent comes up while its prompt is written:

   ```bash
   words=<words>
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   repo=$(basename "$parent" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')
   git rev-parse --verify --quiet "refs/heads/worktree-$words" >/dev/null && { echo "branch worktree-$words exists"; exit 1; }
   if [ "${HERDR_ENV:-}" = 1 ]; then
     created=$(herdr worktree create --cwd "$parent" --branch "worktree-$words" --base "$(git rev-parse HEAD)" --label "$repo/$words" --no-focus) || exit 1
     pane=$(echo "$created" | grep -o '"pane_id":"[^"]*"' | head -1 | cut -d'"' -f4)
     echo "workspace $repo/$words, pane $pane"
   else
     git worktree add -b "worktree-$words" "$parent-$words" HEAD || exit 1
   fi
   echo "parent checkout $parent"; git worktree list | grep "\[worktree-$words\]"
   ```

   The parent checkout is the one path worktrees are created from, whether this
   session runs in it or in a linked worktree. The last line prints the
   worktree's folder. When the command says the branch exists, pick other words
   and run it again. Without a session, go on to step 7.

5. Start the session. Inside herdr, add this line to the end of the command in
   step 4, with the harness, model and effort that [Defaults](#defaults)
   settles. Here it is with this skill's own:

   ```bash
   herdr agent get "$repo-$words" >/dev/null 2>&1 && { echo "agent $repo-$words exists"; exit 1; }
   herdr agent start "$repo-$words" --kind claude --pane "$pane" -- --model claude-opus-5-5 --effort high
   ```

   For another harness, `herdr agent start --help` lists the kinds, and the
   harness's own flags go after `--`. When the agent's start fails with
   `agent_not_ready`, it has the agent waiting at a prompt of its harness. In a
   repository or worktree the harness has not seen, that is the question whether
   to trust the folder. This session already works in that repository, so accept
   it yourself, without a question to the user: read the pane with
   `herdr agent read <agent name> --source visible`, choose the option that
   trusts the folder with `herdr agent send-keys <agent name> <keys>`, such as
   `enter` when it is already selected, and check with
   `herdr agent get <agent name>` that the agent's status is `idle`, looking
   again when the harness is still starting. Any other prompt, such as a login,
   is the user's: tell them what it asks.

   Outside herdr this session cannot start another one: the user gets the
   command that does, as step 7 says.

6. Write the session's prompt and send it. The prompt is the work the user asked
   for, in their words and with the skills they named for it, or a handoff when
   one was compiled for it. Add the context from this conversation that the work
   needs to start, so the session can begin from the prompt alone. Add where the
   session finds itself: its branch, the parent checkout's path, and that the
   work is headed for the local `main`, where the `merge` skill lands it on the
   user's word.

   Inside herdr, send it once the agent is `idle`. The quoted heredoc passes the
   text through the shell unchanged, with a delimiter that does not occur in it,
   and `--wait` returns once the agent has taken it up:

   ```bash
   herdr agent prompt <agent name> "$(cat <<'PROMPT'
   <prompt>
   PROMPT
   )" --wait --until working --until blocked --timeout 30000
   ```

   On `blocked` in `.result.agent.agent_status`, the agent waits at an approval
   or a question: read it with `herdr agent read <agent name> --source visible`
   and tell the user what it asks. A timeout or a stalled prompt is not a
   failure either: read the pane the same way, tell the user what it shows and
   whether the prompt arrived, and send nothing twice.

7. Tell the user the worktree's folder and branch. Inside herdr, add the
   workspace's name, and with a session which harness and model run in it.
   Outside herdr with a session, give the user the command that starts the
   harness in the worktree's folder, and the prompt in a code block, ready to
   paste.

When a command fails in a way the steps do not cover, give the user its message,
and the worktree's folder when it already exists, and stop.

## Names

| Thing     | Name                        |
| --------- | --------------------------- |
| Branch    | `worktree-<words>`          |
| Folder    | `<parent checkout>-<words>` |
| Workspace | `<repository>/<words>`      |
| Agent     | `<repository>-<words>`      |

`<repository>` is the parent checkout's folder name in lowercase letters, digits
and hyphens, as step 4 builds it. Inside herdr the folder is where herdr puts
it, and the workspace and the agent exist only there. herdr wants an agent name
to start with a letter and stay within 32 characters: for a repository whose
name breaks that, set `repo` in the command to a short form that fits.
