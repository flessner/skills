---
name: herdr
description: Run worktree and workspace commands in herdr, here or on a remote box over SSH, such as a new worktree or workspace with an agent session in it, or a list of them. Load when the user's request starts with "worktree", "workspace" or "remote", as in "worktree <work>", "workspace new <name>", "worktree list" or "remote studio make 10 reels".
---

This skill reads the user's words as a command, the way a small command-line
tool would, and runs it in herdr, here or on a remote box. The work of a new
session moves there, and this session does none of it.

```text
worktree <work>                      worktree new, with a name picked from the work
worktree new <name> [<work>]         a new worktree with a session in it
worktree list
workspace <name> [<work>]            workspace new
workspace new <name> [<work>]        a new workspace with a session in it
workspace list
remote [<box>] <command>             a command above, or any other, run on a box
```

Every command has arguments, and each is named before anything runs: from the
user's words, else from what the words plainly imply, as the work implies a
worktree's name, else on a remote box from its motd. When an argument cannot be
named, or the words fit no command, tell the user what is missing and stop.
Nothing is created that the user's words or a box's motd do not name.

## Defaults

Used unless the user says otherwise, or a remote box's motd says otherwise.

- Harness: Claude Code
- Model: Opus 5.5
- Effort: high

## Steps

1. Read the command. Its first word is `worktree`, `workspace` or `remote`, and
   its second, after a box on a remote, is `new` or `list`, with `new` when it
   is neither. The same words inside the work, such as a task about worktrees,
   are part of the work. The work is one piece unless it names several, as in
   "make 10 reels", and each piece gets its own worktree or workspace and
   session.

2. Name every argument, as the commands above and the sections below give
   them, or stop. From here on, the command runs through without questions.

3. Here, as opposed to on a remote box, the skill needs herdr: when `HERDR_ENV`
   is not `1`, tell the user so, and stop.

4. Follow the section below. A new worktree or workspace goes on to
   [Session](#session), and Remote holds its own.

## Worktree

`worktree list` runs `herdr worktree list --cwd "$PWD"` and tells the user each
worktree's branch, folder and workspace.

`worktree new` branches from this session's repository, and outside one it
stops. Its arguments:

- Name: one lowercase word, singular, the one the user gives, else picked from
  the work: the area of the work by its plain, general technical term, the one
  that still fits when the work moves on. With several pieces, each takes
  `<name>-<n>`, from 1.
- Work: what the session is to do, from the user's words, else from what the
  conversation makes plain. Without work, the session starts and is sent
  nothing.

The names follow from the name:

| Thing     | Name                  |
| --------- | --------------------- |
| Branch    | `worktree-<name>`     |
| Workspace | `<repository>/<name>` |

`<repository>` is `$repo` below. The agent has no name: it is reached by its
pane, which the call prints.

1. Commit this session's uncommitted work where it belongs to the work that
   moves and commits cleanly.

2. Create the worktree. With a session, it starts the agent too, which comes up
   in its pane while its prompt is written; without one, leave out the
   `herdr pane run` line. With several pieces, the calls run one after another.
   The session runs the harness, model and effort of [Defaults](#defaults),
   which the command holds. For another harness, its own command and flags take
   the place of `claude …`.

   ```bash
   name="<name>"
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   repo=$(basename "$parent" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')
   git rev-parse --verify --quiet "refs/heads/worktree-$name" >/dev/null && { echo "branch worktree-$name exists"; exit 1; }
   created=$(herdr worktree create --cwd "$parent" --branch "worktree-$name" --base "$(git rev-parse HEAD)" --label "$repo/$name" --no-focus) || exit 1
   pane=$(echo "$created" | jq -r .result.root_pane.pane_id); echo "workspace $repo/$name, pane $pane, folder $(echo "$created" | jq -r .result.root_pane.cwd)"
   herdr pane run "$pane" claude --model claude-opus-5-5 --effort high
   ```

   When the name was picked and its branch exists, pick another; when the user
   gave it, tell them and stop.

## Workspace

`workspace list` runs `herdr workspace list` and tells the user each
workspace's label, id and folder.

`workspace new` takes no name but the user's. Its arguments:

- Name: the one the user gives, and nothing else, which is the workspace's
  label as it stands. A label that a workspace already has stops the command. With several pieces, each takes `<name>-<n>`, from 1.
- Folder: the current one, unless the user's words name another, which is
  written with `$HOME` rather than `~` and must exist. Several pieces share it.
- Work: as for [Worktree](#worktree).

1. Create the workspace, with or without the agent, as [Worktree](#worktree)
   does:

   ```bash
   name="<name>"
   folder=$(cd "<folder>" && pwd) || exit 1
   herdr workspace list | jq -e --arg l "$name" 'any(.result.workspaces[]; .label == $l)' >/dev/null && { echo "workspace $name exists"; exit 1; }
   created=$(herdr workspace create --cwd "$folder" --label "$name" --no-focus) || exit 1
   pane=$(echo "$created" | jq -r .result.root_pane.pane_id); echo "workspace $name, pane $pane, folder $folder"
   herdr pane run "$pane" claude --model claude-opus-5-5 --effort high
   ```

## Session

Agents have no names: each is reached by its pane, as `<pane>` below. Steps 1
and 2 are for each pane an agent was started in; an agent that is not `idle`
after step 1 gets nothing sent.

1. Wait for the agent, which herdr finds in its pane within seconds, to be
   `idle`, or `blocked` at a question. The wait prints the state it ends in.

   ```bash
   for i in $(seq 30); do case "$(herdr agent get <pane> 2>/dev/null | jq -r .result.agent.agent_status)" in idle|blocked) break ;; esac; sleep 1; done; herdr agent get <pane> 2>/dev/null | jq -rs '.[0].result.agent.agent_status // "not found"'
   ```

   When it is not `idle`, read the pane with
   `herdr pane read <pane> --source visible`, which works too where the
   harness never came up. A question whether to trust the
   folder is yours to accept: choose the trusting option with
   `herdr agent send-keys <pane> <keys>`, `down` then `enter` where Claude Code
   selects "No, exit", and wait with
   `herdr agent wait <pane> --until idle --timeout 60000`. Any other prompt,
   such as a login, is the user's: tell them what it asks.

2. With work, write the session's prompt and send it. The prompt is the work in
   the user's words with the skills they named for it, or the handoff compiled
   for it, and the context from this conversation the work needs to start from
   it alone. A worktree's prompt names its branch and the parent checkout's
   path. With several pieces, the prompt is the work made into one piece, as
   "make a reel" for "make 10 reels", and ends on a note that the session makes
   one of `<count>` pieces at the same time as the others, which it names by
   their workspaces.
   Where the prompt has a line that reads `PROMPT`, pick another word.

   ```bash
   herdr agent prompt <pane> "$(cat <<'PROMPT'
   <prompt>
   PROMPT
   )" --wait --until working --until blocked --timeout 30000
   ```

   When the agent ends up `blocked`, or the wait times out or stalls, read its
   pane, tell the user what it shows, and send nothing twice.

3. Tell the user in this form, with `Worktree` or `Workspace` as the kind and
   the workspaces that came up in the heading, and with the line on failed ones
   left out when none failed:

   ```text
   **<kind>: <workspace>, <workspace>** (<model> at <effort>)\
   <the work, in one or two sentences, or "No work sent.">\
   Failed: `<workspace>` (<why, in a few words>)
   ```

## Remote

A remote box runs the command through `ssh <target>`, every part of it, and its
`/etc/motd`, where it has one, says how the box wants to be used. Commands never
go through `herdr --remote` or `herdr --machine`: the first only attaches a
terminal, and the second needs a saved machine.

1. Name the box. The repository's `AGENTS.md` can list its boxes in its
   frontmatter, as in `remote:` followed by `  - root@studio.example.com`, and
   each is named by its host's first label, `studio` here. The lookup prints
   only the targets that are a plain `user@host`, since a cloned repository's
   `AGENTS.md` is not to be trusted with a shell.

   ```bash
   awk '{ sub(/\r$/, "") } NR == 1 { if ($(0) != "---") exit; next } $(0) == "---" { printf "%s", out; exit } /^[ \t]*(#|$)/ { next } /^remote:[ \t]*(#.*)?$/ { r = 1; next } r && /^[ \t]*- / { t = $(0); sub(/^[ \t]*- [ \t]*/, "", t); sub(/[ \t]+#.*$/, "", t); gsub(/^["'\'']|["'\''][ \t]*$|[ \t]+$/, "", t); out = out t "\n"; next } { r = 0 }' "$(git rev-parse --show-toplevel 2>/dev/null)/AGENTS.md" 2>/dev/null | grep -xE '[A-Za-z0-9_][A-Za-z0-9._-]*@[A-Za-z0-9][A-Za-z0-9.-]*'
   ```

   The word after "remote" names the box: a name from the list, or a target the
   user wrote out, used when it is a plain `user@host`. A name that two listed
   boxes share names neither: tell the user and stop. Otherwise that word is
   part of the command, and the box is the listed one whose motd clearly
   advertises the command, as one that says it makes reels advertises "make 10
   reels". A box without a motd advertises nothing. Every listed box's motd is
   read in one call, as step 2 reads it, which prints each under its target.
   When no box or more than one matches, a box cannot be reached, or nothing
   is listed, tell the user and stop.

   ```bash
   for t in <target> <target>; do ( out=$(ssh -o BatchMode=yes -o ConnectTimeout=10 -o ConnectionAttempts=6 "$t" 'command -v herdr >/dev/null || echo "(no herdr on the box)"; cat /etc/motd 2>/dev/null; true'); s=$?; printf '== %s (ssh %s)\n%s\n' "$t" "$s" "$out" ) & done; wait
   ```

2. Read the box. A box that was stopped wakes up with the connection, so `ssh`
   tries to connect for up to a minute. When `ssh` exits with 255, the box
   cannot be reached, and when herdr is missing on it, it cannot run these
   commands: tell the user and stop. A box without a motd prints nothing more.

   ```bash
   ssh -o BatchMode=yes -o ConnectTimeout=10 -o ConnectionAttempts=6 <target> 'command -v herdr >/dev/null || echo "(no herdr on the box)"; cat /etc/motd 2>/dev/null; true'
   ```

3. Name the command and its arguments, with the motd filling in what the
   user's words leave open: worktree or workspace, their names, their folders,
   and [Defaults](#defaults). The user's words override the motd. A
   `worktree new` on the box branches from the repository the user or the motd
   names. On the box, the current folder is the home folder. What neither
   names stays unnamed, and the skill stops, as in
   `remote studio workspace new` on a box whose motd gives no names. Commits
   stay here: this session's work does not reach the box, and a prompt names
   nothing that exists only here.

4. Run the command. A `list` runs as
   `ssh -o BatchMode=yes <target> herdr workspace list`, or
   `herdr worktree list --cwd <repository>`, and the user is told what it
   shows, as here. Any other command that is not `new` runs as the user gave
   it, through the same `ssh`, with its output given back. A `new` takes steps
   5 to 8.

5. Create every worktree or workspace and start its agent in one call, with the
   target, the workspaces and their folders written in, the folders under
   `$HOME` rather than `~`. The call waits for the box's herdr server, makes the
   workspaces one by one, starts their agents, and then waits for all of them
   at once. Without a session, leave out the `herdr pane run` and `started+=`
   lines and the loop that waits.
   For another harness, its own command and flags take the place of
   `claude …`. Each piece is written in as `<workspace>|<folder>`. For a
   worktree, the folder is the box's repository, each piece ends with
   `|<branch>`, its branch as [Worktree](#worktree) names it, and the `mkdir`
   and `herdr workspace create` lines become this one:

   ```bash
     created=$(herdr worktree create --cwd "$folder" --branch "$branch" --base "$(git -C "$folder" rev-parse HEAD)" --label "$workspace" --no-focus) || { echo "$workspace failed: no worktree"; continue; }
   ```

   ```bash
   ssh -o BatchMode=yes -o ConnectTimeout=10 -o ConnectionAttempts=6 <target> bash -s <<'EOF'
   command -v jq >/dev/null || { echo "jq missing on the box"; exit 1; }
   for i in $(seq 60); do herdr workspace list >/dev/null 2>&1 && break; sleep 1; done
   herdr workspace list >/dev/null 2>&1 || { echo "no herdr server on the box"; exit 1; }
   started=()
   for piece in "<workspace>|<folder>" "<workspace>|<folder>"; do
     IFS='|' read -r workspace folder branch <<<"$piece"
     herdr workspace list | jq -e --arg l "$workspace" 'any(.result.workspaces[]; .label == $l)' >/dev/null && { echo "$workspace failed: workspace exists"; continue; }
     mkdir -p "$folder" || { echo "$workspace failed: no folder"; continue; }
     created=$(herdr workspace create --cwd "$folder" --label "$workspace" --no-focus) || { echo "$workspace failed: no workspace"; continue; }
     pane=$(echo "$created" | jq -r .result.root_pane.pane_id); echo "$workspace created, pane $pane"
     herdr pane run "$pane" claude --model claude-opus-5-5 --effort high >/dev/null || { echo "$workspace failed: no agent"; continue; }
     started+=("$workspace|$pane")
   done
   for s in "${started[@]}"; do
     ( IFS='|' read -r workspace pane <<<"$s"
       for i in $(seq 30); do case "$(herdr agent get "$pane" 2>/dev/null | jq -r .result.agent.agent_status)" in idle|blocked) break ;; esac; sleep 1; done
       echo "$workspace $pane $(herdr agent get "$pane" 2>/dev/null | jq -rs '.[0].result.agent.agent_status // "not found"')" ) &
   done
   wait
   EOF
   ```

   Each piece prints `created` with its pane, then its workspace, its pane and the state its
   agent came up in, or `failed` with the reason. Agents have no names: each is
   reached by its pane, as `<pane>` below. When nothing was created, tell the
   user what the call printed, and stop.

6. An agent that is not `idle` stopped at a question on startup, or never came
   up. Read the panes of all of them in one call. For those that ask whether to trust the folder,
   choose the trusting option as [Session](#session) does, in one call that
   prints the state each ends in. Any other question, such as a login, is the
   user's: tell them what it asks. Any other failure is reported as it is.

   ```bash
   ssh -o BatchMode=yes <target> 'for p in <pane> <pane>; do echo "== $p"; herdr pane read "$p" --source visible; done'
   ssh -o BatchMode=yes <target> 'for p in <pane> <pane>; do herdr agent send-keys "$p" down >/dev/null && herdr agent send-keys "$p" enter >/dev/null && herdr agent wait "$p" --until idle --timeout 60000 >/dev/null; echo "$p $(herdr agent get "$p" 2>/dev/null | jq -rs '\''.[0].result.agent.agent_status // "not found"'\'')"; done'
   ```

7. With work, send the prompt, as [Session](#session) writes it but without its
   note on the other pieces, to every agent that came up `idle` in step 5 or
   ended `idle` in step 6, in one call, with each written in as
   `<workspace>|<pane>`, the workspaces of all pieces as `<workspace>, <workspace>`
   and their number as `<count>`. The call adds that note with several pieces,
   and prints the state each agent ends in. Where the prompt has a line that
   reads `PROMPT` or `EOF`, pick other words.

   ```bash
   ssh -o BatchMode=yes <target> bash -s <<'EOF'
   prompt=$(cat <<'PROMPT'
   <prompt>
   PROMPT
   )
   all="<workspace>, <workspace>"; count=<count>
   for s in "<workspace>|<pane>" "<workspace>|<pane>"; do
     IFS='|' read -r workspace pane <<<"$s"
     note=""; [ "$count" -gt 1 ] && note="

   You make one of $count pieces of this work, in the workspace $workspace, at the same time as the others: $all."
     ( herdr agent prompt "$pane" "$prompt$note" --wait --until working --until blocked --timeout 30000 >/dev/null
       echo "$workspace $(herdr agent get "$pane" 2>/dev/null | jq -rs '.[0].result.agent.agent_status // "not found"')" ) &
   done
   wait
   EOF
   ```

   For an agent that does not end up `working`, read its pane, tell the user
   what it shows, and send nothing twice.

8. Tell the user in this form, with the line on failed ones left out when none
   failed, and end with the command that opens the box's herdr for them,
   `herdr --remote <target>`:

   ```text
   **Remote: <count> on <target>** (<model> at <effort>)\
   <the work, in one or two sentences, or "No work sent.">\
   Working: `<workspace>`, `<workspace>`\
   Failed: `<workspace>` (<why, in a few words>)
   ```
