---
name: worktree
description: Open a git worktree with an agent session in it, land a worktree's work on main, or drop a worktree, in herdr. Load when the user asks to open, merge, land or drop a worktree, or wants work started in a new one.
---

This skill opens, lands and drops worktrees in herdr, where each worktree is a
workspace of its own.

## Steps

1. Pick the action from the user's words:
   - [Open](#open): open or create a worktree, or start work in a new one.
   - [Land](#land): merge or land the work of a worktree.
   - [Drop](#drop): drop, remove or close a worktree, or throw its work away.

   When the words name none of them or more than one, ask the user which, and
   do nothing else. Outside herdr (`HERDR_ENV` is not `1`), tell the user this
   skill needs herdr, and stop.

2. Find the parent checkout, the one worktrees are made from. Every command
   below starts with these lines:

   ```bash
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   repo=$(basename "$parent" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')
   ```

3. Follow the action's steps below.

## Open

1. Settle what the worktree is for: from what the user said, else from what the
   conversation makes plain, else ask. From here on, open runs through without
   questions. A session starts in the worktree when the request names work
   beyond the worktree itself, or gives a prompt or handoff for it. That work
   moves there, and this session does none of it.

2. Pick the worktree's `<words>`: one or two lowercase words, hyphenated, one
   preferred, always singular. They name the area of the work by its plain,
   general technical term, the one that still fits when the work moves on. The
   names follow from them:

   | Thing     | Name                   |
   | --------- | ---------------------- |
   | Branch    | `worktree-<words>`     |
   | Workspace | `<repository>/<words>` |
   | Agent     | `<repository>-<words>` |

   `<repository>` is `$repo`. An agent's name starts with a letter and stays
   within 32 characters: where the repository's name breaks that, set `repo` to
   a short form that fits.

3. Commit this session's uncommitted work where it belongs to the work that
   moves and commits cleanly.

4. Create the worktree. With a session, add the last two lines and run it in the
   background, so the agent comes up while its prompt is written. The session
   runs Claude Code on Opus 5.5 at high effort unless the user names another
   harness, model or effort. For another harness, `herdr agent start --help`
   lists the kinds, and its flags go after `--`.

   ```bash
   words=<words>
   git rev-parse --verify --quiet "refs/heads/worktree-$words" >/dev/null && { echo "branch worktree-$words exists"; exit 1; }
   created=$(herdr worktree create --cwd "$parent" --branch "worktree-$words" --base "$(git rev-parse HEAD)" --label "$repo/$words" --no-focus) || exit 1
   pane=$(echo "$created" | jq -r .result.root_pane.pane_id); echo "workspace $repo/$words, folder $(echo "$created" | jq -r .result.root_pane.cwd)"
   herdr agent get "$repo-$words" >/dev/null 2>&1 && { echo "agent $repo-$words exists"; exit 1; }
   herdr agent start "$repo-$words" --kind claude --pane "$pane" -- --model claude-opus-5-5 --effort high
   ```

   When the branch exists, pick other words.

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

7. Tell the user the workspace and branch, and with a session the harness and
   model in it.

## Land

Asking to land is the user's permission to, and the user is not watching: land
owns the work to the end. A stop leaves the worktree as it is, with the work
committed as far as it got, and goes to the user with the harness's question
tool: what stopped it, what it needs, and the options with your recommendation
first.

1. Check that this session runs in a worktree, and that the parent checkout is
   on `main` and clean. Stop otherwise.

   ```bash
   echo "$(git rev-parse --show-toplevel) on $(git branch --show-current); parent $parent on $(git -C "$parent" branch --show-current), $(git -C "$parent" status --porcelain | wc -l) uncommitted"
   ```

2. Finish the work. Work this session forged, unchanged since, is finished.
   Otherwise review what is uncommitted and `git diff main...HEAD`, fix the bugs
   it finds, complete what is nearly done with the smallest change that works,
   and commit. When more than finishing touches are missing, stop.

3. Bring the idea up to date, not just the branch. Read what landed on `main`
   since the branch split off (`git log HEAD..main` and its diff). Stop when
   `main` solved the same problem, the code the work builds on changed shape, or
   landing it would bring back old behaviour or leave two ways to do one thing.
   Otherwise rebase onto `main`, resolving each conflict by what the work
   intends and what `main` now requires. Stop at a conflict that is a
   disagreement about the design.

4. Prove the work as it now stands, with evidence seen in this session: run the
   project's checks in full, and where the work changes what a user sees or
   does, run it and look. Skip this when a proof this session saw still holds,
   such as work it forged and validated that steps 2 and 3 left as it was, or
   when the user asked to land without a proof. Benchmarks and other long runs
   are left out unless the user asked for them. Fix a failure the work caused,
   commit, and prove again. Stop when a failure remains or a change cannot be
   proven.

5. Land. Check again that the parent checkout is on `main` and clean, then run
   `git -C "$parent" merge --ff-only <branch>`. When `main` has moved, go back
   to step 3.

6. [Drop](#drop) the worktree. Its branch is on `main`, so it goes too, nothing
   is asked, and the report says what landed.

## Drop

A drop loses nothing the user did not say to lose.

1. Settle the worktree: the one the user names, else this session's own.
   `git worktree list` shows them, and the parent checkout is never dropped.
   When this session runs in the parent checkout and the user named none, ask.

2. Look at what it holds:

   ```bash
   folder=<worktree folder>; branch=$(git -C "$folder" branch --show-current)
   git -C "$folder" status --porcelain; git log --oneline "main..$branch"
   ```

3. Settle what stays:
   - Uncommitted changes: ask whether to commit them to the branch or throw them
     away with `git -C "$folder" reset --hard && git -C "$folder" clean -fd`.
     When the user already said to throw the work away, do so without asking.
   - Ignored files the user would miss, such as local artifacts: move them to
     the same place in the parent checkout. Build output and dependencies go.
   - Files this session made in the temporary folder: delete them when the
     worktree is its own.
   - The branch: delete it when all its commits are on `main`, or the user said
     to throw its work away. Otherwise keep it, and name it in the report.

4. Remove it, with `delete` 1 when the branch goes and the report as one line on
   what was dropped and what stays. Removing the workspace ends any session in
   it. When that is this session, the removal runs in a process that outlives
   it, and the report goes to a herdr notification. Otherwise tell the user the
   report.

   ```bash
   folder=<worktree folder>; branch=<its branch>; delete=<1 or 0>; report='<report>'
   ws=$(herdr workspace list | jq -r --arg f "$folder" '.result.workspaces[] | select(.worktree.checkout_path == $f) | .workspace_id')
   [ -n "$ws" ] || { echo "no herdr workspace for $folder"; exit 1; }
   export parent branch delete report ws
   drop='cd "$parent" && herdr worktree remove --workspace "$ws" >/dev/null && { [ "$delete" = 0 ] || git branch -D "$branch"; }'
   if [ "$folder" = "$(git rev-parse --show-toplevel)" ]; then
     setsid nohup sh -c "sleep 2; $drop && herdr notification show 'Worktree dropped' --body \"\$report\"" </dev/null >/dev/null 2>&1 &
   else
     sh -c "$drop"
   fi
   ```
