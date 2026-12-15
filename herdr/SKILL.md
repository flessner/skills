---
name: herdr
description: Manage workspaces and worktrees in herdr.
---

A workspace is open on a folder. A worktree is a branch checked out in a folder
of its own, with a workspace on it.

When `HERDR_ENV` is not `1`, tell the user that herdr is needed, and stop.

- Do only what the user asked, and tell them what changed. When a target is
  unclear or matches several, ask.
- Always name the workspace or folder: left out, herdr takes the one focused in
  its window, not this session's.
- Pass `--no-focus`, or `--focus` when the user asks to switch.
- Before closing or removing, check `herdr workspace list`: leave a workspace
  alone while an agent other than you is `working` in it, unless the user
  insists.
- Only on the user's word add `--force`, which discards uncommitted files, or
  `--group`, which closes a repository's workspace with those of its worktrees.
  When refused without one, tell them what would go and who is `working`.

## Workspace

**Create:** `herdr workspace create --cwd "<absolute folder>" --no-focus`. It
takes the folder's name.

**List:** `herdr workspace list`. Report label, folder and agent status. A
folder missing there is the `cwd` in `herdr pane list --workspace "<id>"`.

**Close:** `herdr workspace close "<id>"`. A worktree's folder and branch stay;
when the user wants those gone too, remove the worktree.

## Worktree

`<main>` is the repository's main checkout, the first in `git worktree list`.

**Create:** the name is one lowercase word: the user's, else the area of the
work, as `website`. `<repository>` is the folder name of `<main>` in lowercase.
Check first that the branch is new, since herdr would check out an old one: if
it exists, pick another name, or stop if the user chose it.

```bash
herdr worktree create --cwd "<main>" --base "$(git rev-parse HEAD)" --branch "worktree-<name>" --label "<repository>/<name>" --no-focus
```

It starts from this session's commit, without uncommitted work.

**List:** `herdr worktree list --cwd "<main>"`. Report branch, folder and
workspace label, or that no workspace is open.

**Remove:** folder, workspace and branch all go, merged or not. Note the
unmerged commits first, the branch's tip on top:

```bash
git -C "<main>" log --oneline "HEAD..<branch>"
(cd "<main>" && herdr worktree remove --workspace "<id>" && git branch -D "<branch>")
```

With no workspace open, `git worktree remove "<folder>"` takes the place of the
herdr command. If commits were unmerged, give the user the tip, which
`git branch <branch> <tip>` brings back.

Removing the worktree you run in ends this session. First check that
`git status --porcelain` is empty and tell the user what goes, with the tip.
Then run the second line as `setsid -f sh -c '<line>' >/dev/null 2>&1`, which
outlives your pane.
