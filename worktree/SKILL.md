---
name: worktree
description: Start a new git worktree with an agent session in it, land a worktree's work on main, or delete a worktree, in herdr. Load when the user asks to start, open or make a new worktree, gives work for one as in "worktree <skill or task>", or asks to land, merge, delete, remove or destroy one.
---

This skill starts, lands and deletes worktrees in herdr, where each worktree is
a workspace of its own.

## Defaults

Used unless the user says otherwise.

- Harness: Claude Code
- Model: Opus 5.5
- Effort: high

## Steps

1. Pick the action from the user's words:
   - [New](#new): new, start or open, or work for the worktree to do, as in
     `worktree <skill or task>`.
   - [Land](#land): land or merge.
   - [Delete](#delete): delete, remove or destroy.

   The words for land and delete are about the worktree itself, and the same
   words inside the work, such as a task about merging, are part of the work.
   When the words name none of them or more than one, ask the user which, and
   do nothing else. Outside herdr (`HERDR_ENV` is not `1`), tell the user this
   skill needs herdr, and stop.

2. Follow the action's steps below.

## New

1. Settle what the worktree is for: from what the user said, else from what the
   conversation makes plain, else ask. From here on, new runs through without
   questions. A session starts in the worktree unless the user says otherwise,
   and the work moves there: this session does none of it.

2. Pick the worktree's `<word>`: one lowercase word, singular. It names the area
   of the work by its plain, general technical term, the one that still fits
   when the work moves on. The names follow from it:

   | Thing     | Name                  |
   | --------- | --------------------- |
   | Branch    | `worktree-<word>`     |
   | Workspace | `<repository>/<word>` |
   | Agent     | `<repository>-<word>` |

   `<repository>` is `$repo` in step 4. An agent's name starts with a letter and
   stays within 32 characters: where the repository's name breaks that, set
   `repo` to a short form that fits.

3. Commit this session's uncommitted work where it belongs to the work that
   moves and commits cleanly.

4. Create the worktree. With a session, add the last two lines and run it in the
   background, so the agent comes up while its prompt is written. The session
   runs the harness, model and effort of [Defaults](#defaults), which the
   command holds. For another harness, `herdr agent start --help` lists the
   kinds, and its flags go after `--`.

   ```bash
   word=<word>
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   repo=$(basename "$parent" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')
   git rev-parse --verify --quiet "refs/heads/worktree-$word" >/dev/null && { echo "branch worktree-$word exists"; exit 1; }
   created=$(herdr worktree create --cwd "$parent" --branch "worktree-$word" --base "$(git rev-parse HEAD)" --label "$repo/$word" --no-focus) || exit 1
   pane=$(echo "$created" | jq -r .result.root_pane.pane_id); echo "workspace $repo/$word, folder $(echo "$created" | jq -r .result.root_pane.cwd)"
   herdr agent get "$repo-$word" >/dev/null 2>&1 && { echo "agent $repo-$word exists"; exit 1; }
   herdr agent start "$repo-$word" --kind claude --pane "$pane" -- --model claude-opus-5-5 --effort high
   ```

   When the branch exists, pick another word.

5. When the start fails with `agent_not_ready`, read the agent's pane with
   `herdr agent read <agent> --source visible`. A question whether to trust the
   folder is yours to accept: choose the trusting option with
   `herdr agent send-keys <agent> <keys>`, `down` then `enter` where Claude Code
   selects "No, exit", and wait for `herdr agent get <agent>` to show `idle`.
   Any other prompt, such as a login, is the user's: tell them what it asks.

6. Write the session's prompt and send it. The prompt is the work in the user's
   words with the skills they named for it, or the handoff compiled for it, and
   the context from this conversation the work needs to start from it alone. It
   names the session's branch and the parent checkout's path, and says the work
   is headed for the local `main`, where this skill lands it on the user's word.

   ```bash
   herdr agent prompt <agent> "$(cat <<'PROMPT'
   <prompt>
   PROMPT
   )" --wait --until working --until blocked --timeout 30000
   ```

   When the agent ends up `blocked` or the wait times out, read its pane, tell
   the user what it shows, and send nothing twice.

7. Tell the user in this form, without the brackets when no session started:

   ```text
   **Worktree: <workspace>** (<model> at <effort>)\
   <the work, in one or two sentences>
   ```

## Land

1. Check where this session runs. Outside a worktree, stop at once. Stop as well
   when the parent checkout is off `main` or has uncommitted changes. Asking to
   land is the user's permission to, and the user is not watching: land owns
   the work to the end. Every stop below leaves the worktree as it is, with the
   work committed as far as it got, and asks the user with the harness's
   question tool: what stopped it, what it needs, and the options with your
   recommendation first.

   ```bash
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   echo "$(git rev-parse --show-toplevel) on $(git branch --show-current); parent $parent on $(git -C "$parent" branch --show-current), $(git -C "$parent" status --porcelain | wc -l) uncommitted"
   ```

2. Check that the work is ready to go back to `main`: everything committed, and
   nothing left half done. Complete what is nearly done with the smallest change
   that works, and commit. When more than finishing touches are missing, stop.

3. Bring the idea up to date, not just the branch. Read what landed on `main`
   since the branch split off (`git log HEAD..main` and its diff). Stop when
   `main` solved the same problem, the code the work builds on changed shape, or
   landing it would bring back old behaviour or leave two ways to do one thing.
   Otherwise rebase onto `main`, resolving each conflict by what the work
   intends and what `main` now requires. Stop at a conflict that is a
   disagreement about the design.

4. Prove the work as it now stands, with evidence seen in this session, as
   deeply as the work's size and risk ask for: at the least the project's checks
   in full, and where the work changes what a user sees or does, run it and
   look. Benchmarks and other long runs are left out unless the user asked for
   them. Fix a failure the work caused, commit, and prove again. Stop when a
   failure remains or a change cannot be proven.

5. Land. Check again that the parent checkout is on `main` and clean, then run
   `git -C "$parent" merge --ff-only <branch>`. When `main` has moved, go back
   to step 3.

6. Delete the files this session made in the temporary folder, in a call of
   its own. Other sessions' files stay.

7. Remove the worktree, its workspace with any session in it, and its branch.
   First read what the removal needs:

   ```bash
   folder=$(git rev-parse --show-toplevel)
   echo "branch $(git -C "$folder" branch --show-current)"; echo "gitdir $(git -C "$folder" rev-parse --path-format=absolute --git-common-dir)"
   herdr workspace list | jq -r --arg f "$folder" '.result.workspaces[] | select(.worktree.checkout_path == $f) | "workspace \(.workspace_id)"'
   ```

   When no workspace is printed, tell the user and stop. Then remove it in a
   call of its own, with those values written in and nothing else in the call,
   so a safety check can read every word of it. This session is in it, so the
   removal runs in a process that outlives it:

   ```bash
   setsid nohup sh -c 'sleep 2; cd / && herdr worktree remove --workspace <workspace> --force >/dev/null && git --git-dir=<gitdir> branch -D <branch>' </dev/null >/dev/null 2>&1 &
   ```

   When a safety check still blocks it, end the reply with the command for the
   user to run, as `! <command>` with the values written in.

## Delete

1. Settle the worktree: this session's own, unless the user names another.
   `git worktree list` shows them. The first line is the parent checkout, which
   is never deleted: when it is the one, tell the user and stop.

2. Delete the files this session made in the temporary folder, in a call of
   its own. Other sessions' files stay.

3. Remove the worktree, its workspace with any session in it, and its branch,
   with whatever they hold. First read what the removal needs:

   ```bash
   folder=<worktree folder>
   echo "branch $(git -C "$folder" branch --show-current)"; echo "gitdir $(git -C "$folder" rev-parse --path-format=absolute --git-common-dir)"
   herdr workspace list | jq -r --arg f "$folder" '.result.workspaces[] | select(.worktree.checkout_path == $f) | "workspace \(.workspace_id)"'
   ```

   When no workspace is printed, tell the user and stop. Then remove it in a
   call of its own, with those values written in and nothing else in the call,
   so a safety check can read every word of it. When this session is in it, the
   removal runs in a process that outlives it:

   ```bash
   setsid nohup sh -c 'sleep 2; cd / && herdr worktree remove --workspace <workspace> --force >/dev/null && git --git-dir=<gitdir> branch -D <branch>' </dev/null >/dev/null 2>&1 &
   ```

   Otherwise run the quoted part alone, without `sleep 2;`. When a safety check
   still blocks it, end the reply with the command for the user to run, as
   `! <command>` with the values written in.
