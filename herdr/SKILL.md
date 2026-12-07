---
name: herdr
description: Start a git worktree or a workspace with an agent session in it, in herdr, here or on a remote box over SSH. Load when the user says "worktree <work>", "workspace <work>" or "remote [<box>] <work>".
---

This skill starts agent sessions in herdr: in a new git worktree, in a new
workspace, or in either on a remote box over SSH. The work moves to those
sessions, and this session does none of it.

## Defaults

Used unless the user says otherwise, or a remote box's motd says otherwise.

- Harness: Claude Code
- Model: Opus 5.5
- Effort: high

## Steps

1. Pick the section from the user's words: [Remote](#remote) for "remote", as
   in `remote studio make 10 reels`, else [Worktree](#worktree) for "worktree"
   and [Workspace](#workspace) for "workspace". These words lead the request,
   and the same words inside the work, such as a task about worktrees, are part
   of the work. When the words name none of them, ask the user which, and do
   nothing else. Here, as opposed to on a remote box, the skill needs herdr:
   when `HERDR_ENV` is not `1`, tell the user so, and stop.

2. Settle the work: from what the user said, else from what the conversation
   makes plain, else ask. It is one piece unless it names several, as in "make
   10 reels", and each piece gets its own worktree or workspace and session.
   From here on, the skill runs through without questions. A session starts
   unless the user says otherwise.

3. Follow the section's steps below. Worktree and Workspace go on to
   [Session](#session), and Remote holds its own.

## Worktree

1. Pick the worktree's `<word>`: one lowercase word, singular. It names the area
   of the work by its plain, general technical term, the one that still fits
   when the work moves on. With several pieces, each takes `<word>-<n>`, from 1.
   The names follow from it:

   | Thing     | Name                  |
   | --------- | --------------------- |
   | Branch    | `worktree-<word>`     |
   | Workspace | `<repository>/<word>` |
   | Agent     | `<repository>-<word>` |

   `<repository>` is `$repo` in step 3. An agent's name starts with a letter and
   stays within 32 characters: where the repository's name breaks that, set
   `repo` to a short form that fits.

2. Commit this session's uncommitted work where it belongs to the work that
   moves and commits cleanly.

3. Create the worktree. With a session, it starts the agent too, and runs in the
   background, so the agent comes up while its prompt is written; without one,
   leave out the `herdr agent` lines. With several pieces, each call starts once
   the one before has printed its `workspace` line. The session runs the
   harness, model and effort of [Defaults](#defaults), which the command holds.
   For another harness, `herdr agent start --help` lists the kinds, and its
   flags go after `--`.

   ```bash
   word=<word>
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   repo=$(basename "$parent" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')
   git rev-parse --verify --quiet "refs/heads/worktree-$word" >/dev/null && { echo "branch worktree-$word exists"; exit 1; }
   herdr agent get "$repo-$word" >/dev/null 2>&1 && { echo "agent $repo-$word exists"; exit 1; }
   created=$(herdr worktree create --cwd "$parent" --branch "worktree-$word" --base "$(git rev-parse HEAD)" --label "$repo/$word" --no-focus) || exit 1
   pane=$(echo "$created" | jq -r .result.root_pane.pane_id); echo "workspace $repo/$word, folder $(echo "$created" | jq -r .result.root_pane.cwd)"
   herdr agent start "$repo-$word" --kind claude --pane "$pane" -- --model claude-opus-5-5 --effort high
   ```

   When the branch or the agent exists, pick another word.

## Workspace

1. Settle the workspace's folder: the one the user names, written with `$HOME`
   rather than `~`, else the current one. With several pieces, their sessions
   share it.

2. Pick the workspace's `<word>` as [Worktree](#worktree) does. The workspace is
   `<repository>/<word>` and its agent `<repository>-<word>`, where
   `<repository>` is the name of the folder's repository, its parent checkout's
   for a worktree, or of the folder itself outside one, with the agent's name
   kept to the rule [Worktree](#worktree) gives it.

3. Create the workspace, with or without the agent, as [Worktree](#worktree)
   does:

   ```bash
   word=<word>
   folder=$(cd "<folder>" && pwd) || exit 1
   top=$(git -C "$folder" worktree list --porcelain 2>/dev/null | head -1 | cut -d' ' -f2-)
   repo=$(basename "${top:-$folder}" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')
   herdr agent get "$repo-$word" >/dev/null 2>&1 && { echo "agent $repo-$word exists"; exit 1; }
   created=$(herdr workspace create --cwd "$folder" --label "$repo/$word" --no-focus) || exit 1
   pane=$(echo "$created" | jq -r .result.root_pane.pane_id); echo "workspace $repo/$word, folder $folder"
   herdr agent start "$repo-$word" --kind claude --pane "$pane" -- --model claude-opus-5-5 --effort high
   ```

   When the agent exists, pick another word.

## Session

Steps 1 and 2 are for each agent whose start succeeded or failed with
`agent_not_ready`; an agent that is not `idle` after step 1 gets nothing sent.

1. When the start fails with `agent_not_ready`, read the agent's pane with
   `herdr agent read <agent> --source visible`. A question whether to trust the
   folder is yours to accept: choose the trusting option with
   `herdr agent send-keys <agent> <keys>`, `down` then `enter` where Claude Code
   selects "No, exit", and wait for `herdr agent get <agent>` to show `idle`.
   Any other prompt, such as a login, is the user's: tell them what it asks.

2. Write the session's prompt and send it. The prompt is the work in the user's
   words with the skills they named for it, or the handoff compiled for it, and
   the context from this conversation the work needs to start from it alone. A
   worktree's prompt names its branch and the parent checkout's path. With
   several pieces, the prompt is the work made into one piece, as "make a reel"
   for "make 10 reels", and ends on a note that the session makes one of
   `<count>` pieces at the same time as the others, which it names. Where the
   prompt has a line that reads `PROMPT`, pick another word.

   ```bash
   herdr agent prompt <agent> "$(cat <<'PROMPT'
   <prompt>
   PROMPT
   )" --wait --until working --until blocked --timeout 30000
   ```

   When the agent ends up `blocked`, or the wait times out or stalls, read its
   pane, tell the user what it shows, and send nothing twice.

3. Tell the user in this form, with `Worktree` or `Workspace` as the kind and
   the workspaces that came up in the heading, without the brackets when no
   session started, and with the line on failed ones left out when none failed:

   ```text
   **<kind>: <workspace>, <workspace>** (<model> at <effort>)\
   <the work, in one or two sentences>\
   Failed: `<workspace>` (<why, in a few words>)
   ```

## Remote

On a remote box, the work runs through `ssh <target>`, and the box's
`/etc/motd` says how the box wants to be used. Every piece there gets a session.

1. Find the target. The repository's `AGENTS.md` can list its boxes in its
   frontmatter, as in `remote:` followed by `  - root@studio.example.com`, and
   each is named by its host's first label, `studio` here. The lookup prints
   only the targets that are a plain `user@host`, since a cloned repository's
   `AGENTS.md` is not to be trusted with a shell.

   ```bash
   awk '{ sub(/\r$/, "") } NR == 1 { if ($0 != "---") exit; next } $0 == "---" { printf "%s", out; exit } /^[ \t]*(#|$)/ { next } /^remote:[ \t]*(#.*)?$/ { r = 1; next } r && /^[ \t]*- / { t = $0; sub(/^[ \t]*- [ \t]*/, "", t); sub(/[ \t]+#.*$/, "", t); gsub(/^["'\'']|["'\''][ \t]*$|[ \t]+$/, "", t); out = out t "\n"; next } { r = 0 }' "$(git rev-parse --show-toplevel 2>/dev/null)/AGENTS.md" 2>/dev/null | grep -xE '[A-Za-z0-9_][A-Za-z0-9._-]*@[A-Za-z0-9][A-Za-z0-9.-]*'
   ```

   The word after "remote" picks the target: a name from the list, or a target
   the user wrote out, used when it is a plain `user@host`. A name that two
   listed boxes share picks neither: tell the user and stop. Otherwise that word
   is part of the work, and the target is the listed box whose motd clearly
   says it is for this work, with every listed box's motd read in one call that
   prints each under its target and the exit status of its `ssh`. When no box
   or more than one matches, a box cannot be reached, or nothing is listed,
   tell the user and stop.

   ```bash
   for t in <target> <target>; do ( out=$(ssh -o BatchMode=yes -o ConnectTimeout=10 -o ConnectionAttempts=6 "$t" 'cat /etc/motd 2>/dev/null; true'); s=$?; printf '== %s (ssh %s)\n%s\n' "$t" "$s" "$out" ) & done; wait
   ```

2. Read the box's motd. A box that was stopped wakes up with the connection, so
   `ssh` tries to connect for up to a minute. A box without a motd prints
   nothing. When `ssh` exits with 255, the box cannot be reached: tell the user
   and stop.

   ```bash
   ssh -o BatchMode=yes -o ConnectTimeout=10 -o ConnectionAttempts=6 <target> 'cat /etc/motd 2>/dev/null; true'
   ```

   What the motd says about the box's use overrides the skill: worktrees or
   workspaces, their folders, their names and [Defaults](#defaults). The user's
   words override the motd, as in `remote studio worktree <work>`. Without
   either, the box gets workspaces, named as [Workspace](#workspace) names them
   with `<repository>` the last part of the folder. The folder is the one the
   user names, or for a worktree the box's repository: when neither the motd
   nor the user gives one, tell the user that the box does not say where its
   work goes, and stop. Commits stay here: this session's work does not reach
   the box, and the prompt names nothing that exists only here.

3. Create every worktree or workspace and start its agent in one call, with the
   target, the agents, their workspaces and their folders written in, the
   folders under `$HOME` rather than `~`. The call waits for the box's herdr
   server, makes the workspaces one by one, and starts the agents all at once.
   For another harness, `herdr agent start --help` on the box lists the kinds,
   and its flags go after `--`. For a worktree, the folder is the box's
   repository, each `start` line ends with the piece's branch as
   [Worktree](#worktree) names it, and the `mkdir` and `herdr workspace create`
   lines become this one:

   ```bash
     created=$(herdr worktree create --cwd "$3" --branch "$4" --base "$(git -C "$3" rev-parse HEAD)" --label "$2" --no-focus) || { echo "$1 failed: no worktree"; return; }
   ```

   ```bash
   ssh -o BatchMode=yes -o ConnectTimeout=10 -o ConnectionAttempts=6 <target> bash -s <<'EOF'
   command -v herdr >/dev/null && command -v jq >/dev/null || { echo "herdr or jq missing on the box"; exit 1; }
   for i in $(seq 60); do herdr workspace list >/dev/null 2>&1 && break; sleep 1; done
   herdr workspace list >/dev/null 2>&1 || { echo "no herdr server on the box"; exit 1; }
   start() { # <agent> <workspace> <folder> [<branch>]
     herdr agent get "$1" >/dev/null 2>&1 && { echo "$1 failed: agent exists"; return; }
     mkdir -p "$3" || { echo "$1 failed: no folder"; return; }
     created=$(herdr workspace create --cwd "$3" --label "$2" --no-focus) || { echo "$1 failed: no workspace"; return; }
     pane=$(echo "$created" | jq -r .result.root_pane.pane_id)
     ( out=$(herdr agent start "$1" --kind claude --pane "$pane" -- --model claude-opus-5-5 --effort high 2>&1) && echo "$1 ready" || echo "$1 failed: $out" ) &
   }
   start "<agent>" "<workspace>" "<folder>"
   start "<agent>" "<workspace>" "<folder>"
   wait
   EOF
   ```

   Each agent prints `ready`, or `failed` with the reason. When none is `ready`
   and none failed with `agent_not_ready`, tell the user what the call printed,
   and stop.

4. An agent that failed with `agent_not_ready` stopped at a question on startup.
   Read the panes of all of them in one call. For those that ask whether to
   trust the folder, choose the trusting option as [Session](#session) does,
   in one call that prints the state each ends in. Any other question, such as
   a login, is the user's: tell them what it asks. Any other failure is
   reported as it is.

   ```bash
   ssh -o BatchMode=yes <target> 'for a in <agent> <agent>; do echo "== $a"; herdr agent read "$a" --source visible; done'
   ssh -o BatchMode=yes <target> 'for a in <agent> <agent>; do herdr agent send-keys "$a" down >/dev/null && herdr agent send-keys "$a" enter >/dev/null && herdr agent wait "$a" --until idle --timeout 60000 >/dev/null; echo "$a $(herdr agent get "$a" | jq -r .result.agent.agent_status)"; done'
   ```

5. Send the prompt, as [Session](#session) writes it but without its note on
   the other pieces, to every agent that printed `ready` or ended `idle` in
   step 4, in one call, with their names written in as `<agent> <agent>` and
   their number as `<count>`. The call adds that note with several pieces, and
   prints the state each agent ends in. Where the prompt has a line that reads
   `PROMPT` or `EOF`, pick other words.

   ```bash
   ssh -o BatchMode=yes <target> bash -s <<'EOF'
   prompt=$(cat <<'PROMPT'
   <prompt>
   PROMPT
   )
   all="<agent> <agent>"; count=<count>
   for a in $all; do
     note=""; [ "$count" -gt 1 ] && note="

   You make one of $count pieces of this work, as the session $a, at the same time as the others: $all."
     ( herdr agent prompt "$a" "$prompt$note" --wait --until working --until blocked --timeout 30000 >/dev/null
       echo "$a $(herdr agent get "$a" | jq -r .result.agent.agent_status)" ) &
   done
   wait
   EOF
   ```

   For an agent that does not end up `working`, read its pane, tell the user
   what it shows, and send nothing twice.

6. Tell the user in this form, with the line on failed ones left out when none
   failed, and end with the command that shows the sessions,
   `herdr --remote <target>`:

   ```text
   **Remote: <count> sessions on <target>** (<model> at <effort>)\
   <the work, in one or two sentences>\
   Working: `<agent>`, `<agent>`\
   Failed: `<agent>` (<why, in a few words>)
   ```
