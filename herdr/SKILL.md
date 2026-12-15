---
name: herdr
description: Manage workspaces and worktrees in herdr.
---

A workspace is a herdr workspace on a folder, named after it. A worktree is a
branch of this repository checked out in a folder of its own, with a workspace
on it.

Herdr is needed: when `HERDR_ENV` is not `1`, tell the user so, and stop.

Before anything runs, name what it needs, from the user's words, else from
what they plainly imply. When something cannot be named, tell the user what is
missing and stop. Nothing is made, closed or removed that the user did not ask
for, and nothing takes the focus unless they ask, with `--focus` in place of
`--no-focus`. Tell the user what was made, closed or removed, and what was kept
and why.

A command's other options are in its `--help`. Where a workspace or folder is
left out, herdr takes the one focused in its window, which need not be this
session's, so the commands below always name theirs.

## Workspace

### Create

The folder is the one the user names, written with `$HOME` rather than `~`, and
must exist. The workspace takes its name.

```bash
folder=$(cd "<folder>" && pwd) || exit 1
herdr workspace create --cwd "$folder" --no-focus
```

### List

`herdr workspace list`, and the user is told each workspace's label, folder and
agent status. A worktree's folder is its `worktree.checkout_path`, any other's
the `cwd` of its panes in `herdr pane list`.

### Close

`herdr workspace close <workspace id>`, its id found by its label in the list.
Where two workspaces have the label, ask which, by their folders. Closing ends
the panes in it and what runs there.

- A workspace whose agent is `working` is left alone unless the user says to
  close it anyway.
- A worktree's workspace, `worktree.is_linked_worktree` in the list, closes
  like any other and leaves the worktree's folder and branch. When the user
  means to be rid of the worktree, it is [removed](#remove) instead.
- Herdr refuses a repository's workspace while its worktrees' workspaces are
  open, with `workspace_group_close_required`: tell the user which they are and
  whose agents are `working`, and add `--group`, which closes them all and
  leaves their folders and branches, only when they say so.

## Worktree

### Create

A worktree branches from this session's repository, and outside one, or in one
without a commit, there is none to make.

The name is the user's, else left empty and herdr makes one up. The branch is
`worktree/<name>`, the workspace `worktree-<name>`, and the folder
`~/.herdr/worktrees/<repository>/worktree-<name>`. It starts from this
session's commit, and uncommitted work stays here.

```bash
name="<name>"
parent=$(git worktree list --porcelain 2>/dev/null | head -1 | cut -d' ' -f2-)
base=$(git rev-parse --verify --quiet HEAD 2>/dev/null) && [ -n "$parent" ] || { echo "no repository with a commit here"; exit 1; }
branch=(); if [ -n "$name" ]; then
  git rev-parse --verify --quiet "refs/heads/worktree/$name" >/dev/null && { echo "branch worktree/$name exists"; exit 1; }
  branch=(--branch "worktree/$name")
fi
herdr worktree create --cwd "$parent" --base "$base" "${branch[@]}" --no-focus
```

When the branch exists, tell the user and stop.

### List

`herdr worktree list --cwd "$PWD"`, and the user is told each linked
worktree's branch, folder and workspace label, the label from
`herdr workspace list` by its `open_workspace_id`, or that it has no workspace
open.

### Remove

Only what the user names is removed, found among this repository's worktrees by
its workspace label or its branch. Another repository's worktree is removed
from that repository's folder. A worktree whose agent is `working` is left
alone unless the user says to remove it anyway, which leaves out the line that
stops at it.

A worktree is removed whole: its folder, its workspace and its branch, merged
or not, since the branch is the worktree's own. Herdr refuses a worktree with
uncommitted files: tell the user, and add `--force` only when they say so.

```bash
key="<workspace label or branch>"
ws=$(herdr workspace list | jq -c '[.result.workspaces[] | {key: .workspace_id, value: {label, status: .agent_status}}] | from_entries'); [ -n "$ws" ] || exit 1
wt=$(herdr worktree list --cwd "$PWD" | jq -c --arg k "$key" --argjson w "$ws" '.result.source.repo_root as $repo | [.result.worktrees[] | select(.is_linked_worktree and (.branch == $k or (.open_workspace_id != null and $w[.open_workspace_id].label == $k))) | {id: .open_workspace_id, status: (if .open_workspace_id then $w[.open_workspace_id].status else null end), branch, path, repo: $repo}] | if length == 1 then .[0] else empty end')
[ -n "$wt" ] || { echo "no single worktree $key"; exit 1; }
get() { echo "$wt" | jq -r ".$1 // empty"; }
id=$(get id); branch=$(get branch); repo=$(get repo); cd "$repo" || exit 1
[ -n "$branch" ] || { echo "$key has no branch"; exit 1; }
[ "$(get status)" != working ] || [ "$id" = "$HERDR_WORKSPACE_ID" ] || { echo "agent working in $key"; exit 1; }
tip=$(git rev-parse --short "refs/heads/$branch"); unmerged=$(git rev-list --count "HEAD..refs/heads/$branch")
if [ -n "$id" ]; then herdr worktree remove --workspace "$id" >/dev/null || exit 1; else git worktree remove "$(get path)" || exit 1; fi
git branch -D "$branch" >/dev/null && echo "removed $key, branch $branch at $tip with $unmerged unmerged commits"
```

A worktree with no workspace open is removed by git alone, since herdr removes
a worktree by its workspace and opening one would open the repository's too.
Git refuses uncommitted files as herdr does, and `--force` goes to whichever
runs. When the branch had unmerged commits, tell the user its tip, which
brings it back with `git branch <branch> <tip>` for a couple of weeks.

A session removing the worktree it runs in closes with it, before the branch
is gone, and cannot report after. It first checks that `git status --porcelain`
is empty, tells the user what goes with the branch's tip and unmerged commits,
then writes the lines above to a file outside the worktree and runs it with
`setsid -f bash <file>`, which outlives its pane.
