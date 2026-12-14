---
name: herdr
description: Make, list and remove worktrees and workspaces in herdr, each new one with an agent session in it. Load when the user asks for a new worktree or workspace, wants work handed to one, or asks to list or remove (drop) them.
---

A worktree is a branch of this repository checked out in a folder of its own,
with a herdr workspace on it. A workspace is a herdr workspace on any folder.
A new one gets an agent session, which takes the work from here: this session
does none of it.

Herdr is needed: when `HERDR_ENV` is not `1`, tell the user so, and stop.

Before anything runs, name what it needs, from the user's words, else from
what they plainly imply. When something cannot be named, tell the user what is
missing and stop. Nothing is made or removed that the user did not ask for.

## Defaults

Used unless the user says otherwise.

- Harness: Claude Code
- Model: Opus 5.5
- Effort: high

## New worktree

A worktree branches from this session's repository, and outside one there is
none to make.

- Name: one lowercase word, singular, the one the user gives, else picked from
  the work: the area of the work by its plain, general technical term, the one
  that still fits when the work moves on.
- Work: what the session is to do, from the user's words, else from what the
  conversation makes plain. Without work, the session starts and is sent
  nothing.

Its branch is `worktree-<name>`, and its workspace `<repository>/<name>`.

1. Commit this session's uncommitted work where it belongs to the work that
   moves and commits cleanly.

2. Create the worktree and start its agent, which comes up in its pane while
   its prompt is written. Without a session, leave out the `herdr pane run`
   line. For another harness, its own command and flags take the place of
   `claude …`.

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

3. Go on to [Session](#session).

## New workspace

- Name: the one the user gives, and nothing else, which is the workspace's
  label as it stands. A label that a workspace already has stops it.
- Folder: the current one, unless the user names another, which is written
  with `$HOME` rather than `~` and must exist.
- Work: as for a new worktree.

1. Create the workspace and start its agent, as a new worktree does:

   ```bash
   name="<name>"
   folder=$(cd "<folder>" && pwd) || exit 1
   herdr workspace list | jq -e --arg l "$name" 'any(.result.workspaces[]; .label == $l)' >/dev/null && { echo "workspace $name exists"; exit 1; }
   created=$(herdr workspace create --cwd "$folder" --label "$name" --no-focus) || exit 1
   pane=$(echo "$created" | jq -r .result.root_pane.pane_id); echo "workspace $name, pane $pane, folder $folder"
   herdr pane run "$pane" claude --model claude-opus-5-5 --effort high
   ```

2. Go on to [Session](#session).

## Several at once

When the work names several pieces, as "write tests for each of the three
parsers", each gets its own worktree or workspace and session, made one after
another, named `<name>-<n>` from 1. Each prompt is its own piece, and ends on a
note that the session works at the same time as the others, which it names by
their workspaces.

## Session

The agent has no name: it is reached by its pane, as `<pane>` below.

1. Wait for the agent, which herdr finds in its pane within seconds, to be
   `idle`, or `blocked` at a question. The wait prints the state it ends in.

   ```bash
   for i in $(seq 30); do case "$(herdr agent get <pane> 2>/dev/null | jq -r .result.agent.agent_status)" in idle|blocked) break ;; esac; sleep 1; done; herdr agent get <pane> 2>/dev/null | jq -rs '.[0].result.agent.agent_status // "not found"'
   ```

   When it is not `idle`, read the pane with
   `herdr pane read <pane> --source visible`, which works too where the
   harness never came up. A question whether to trust the folder is yours to
   accept: choose the trusting option with
   `herdr agent send-keys <pane> <keys>`, `down` then `enter` where Claude Code
   selects "No, exit", and wait with
   `herdr agent wait <pane> --until idle --timeout 60000`. Any other prompt,
   such as a login, is the user's: tell them what it asks, and send nothing.

2. With work, write the session's prompt and send it. The prompt is the work in
   the user's words with the skills they named for it, or the handoff compiled
   for it, and the context from this conversation the work needs to start from
   it alone. A worktree's prompt names its branch and the parent checkout's
   path. Where the prompt has a line that reads `PROMPT`, pick another word.

   ```bash
   herdr agent prompt <pane> "$(cat <<'PROMPT'
   <prompt>
   PROMPT
   )" --wait --until working --until blocked --timeout 30000
   ```

   When the agent ends up `blocked`, or the wait times out or stalls, read its
   pane, tell the user what it shows, and send nothing twice.

3. Tell the user in this form, with `Worktree` or `Workspace` as the kind, and
   the line on failed ones left out when none failed:

   ```text
   **<kind>: <workspace>, <workspace>** (<model> at <effort>)\
   <the work, in one or two sentences, or "No work sent.">\
   Failed: `<workspace>` (<why, in a few words>)
   ```

## List

Worktrees are this repository's: `herdr worktree list --cwd "$PWD"`, and the
user is told each one's branch, folder and workspace. Workspaces are all of
herdr's: `herdr workspace list`, and the user is told each one's label, folder
and agent status.

## Remove

Only what the user names is removed, found by its workspace label in the
lists above. A workspace whose agent is `working` is left
alone unless the user says to remove it anyway.

A worktree is removed whole: its folder, its workspace and its branch, merged
or not, since the branch is the worktree's own. Herdr refuses a worktree with
uncommitted files: tell the user, and force it only when they say so.

```bash
label="<workspace>"
id=$(herdr workspace list | jq -r --arg l "$label" '.result.workspaces[] | select(.label == $l) | .workspace_id')
wt=$(herdr worktree list --cwd "$PWD" | jq -c --arg id "$id" '.result.source.repo_root as $repo | .result.worktrees[] | select(.is_linked_worktree and .open_workspace_id == $id) | {branch, repo: $repo}')
[ -n "$id" ] && [ -n "$wt" ] || { echo "no worktree $label"; exit 1; }
branch=$(echo "$wt" | jq -r .branch); repo=$(echo "$wt" | jq -r .repo); cd "$repo" || exit 1
tip=$(git rev-parse --short "$branch"); unmerged=$(git rev-list --count "HEAD..$branch")
out=$(herdr worktree remove --workspace "$id")
echo "$out" | jq -e .result >/dev/null || { echo "$out"; exit 1; }
git branch -D "$branch" >/dev/null && echo "removed $label, branch $branch at $tip with $unmerged unmerged commits"
```

When the branch had unmerged commits, tell the user its tip, which brings it
back with `git branch <branch> <tip>` for a couple of weeks.

A session removing the worktree it runs in closes with it, before the branch
is gone. It tells the user first what goes, then runs the lines above as a
file with `setsid -f bash <file>`, which outlives its pane.

A workspace is closed, with the panes and agents in it:
`herdr workspace close <workspace id>`, its id from `herdr workspace list`. A
worktree's workspace is removed as a worktree, since closing it alone leaves
the folder and branch behind.

Tell the user what was removed, and what was kept and why.
