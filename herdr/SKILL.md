---
name: herdr
description: Manage workspaces and worktrees in herdr.
---

A workspace is open on a folder. A worktree is a branch with a folder and a
workspace of its own, and "the worktree" means all three. The repository's own
workspace is its parent, which nothing done to a worktree touches.

When `HERDR_ENV` is not `1`, tell the user that herdr is needed, and stop.

- Do only what the user asked, and answer in the form [Report](#report) gives.
  When a target is unclear or matches several, ask.
- Always name the workspace or folder: left out, herdr takes the one focused in
  its window, not this session's.
- Pass `--no-focus`, or `--focus` when the user asks to switch.
- Before closing or removing, check `herdr workspace list`: leave a workspace or
  worktree alone while an agent other than you is `working` in it, unless the
  user insists.
- Only on the user's word add `--force`, which discards uncommitted files, or
  `--group`, which closes a parent together with its worktrees' workspaces.
  When refused without one, tell them what would go and who is `working`.

## Workspace

**Create:** `herdr workspace create --cwd "<absolute folder>" --no-focus`. It
takes the folder's name.

**List:** `herdr workspace list`, without the worktrees, which have
`is_linked_worktree`. A folder missing there is the `cwd` in
`herdr pane list --workspace "<id>"`.

**Close:** `herdr workspace close "<id>"`. It ends what runs there and deletes
no files.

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

**List:** `herdr worktree list --cwd "<main>"`, without the main checkout.

**Close:** `herdr workspace close "<id>"` on the worktree's workspace. Its folder
and branch stay.

**Remove:** the worktree's folder, branch and workspace all go, merged or not.
When its `pane_count` is above 1, tell the user what else runs there and ask
first. Note the unmerged commits, the branch's tip on top:

```bash
git -C "<main>" log --oneline "HEAD..<branch>"
(cd "<main>" && herdr worktree remove --workspace "<id>" && git branch -D "<branch>")
```

With no workspace open, `git worktree remove "<folder>"` takes the place of the
herdr command.

Removing the worktree you run in ends this session. First check that
`git status --porcelain` is empty and tell the user what goes, with the tip.
Then run the second line as `setsid -f sh -c '<line>' >/dev/null 2>&1`, which
outlives your pane.

## Agent

Work given with a new workspace or worktree, as in "worktree new sketch the
login", goes to an agent there. This session does none of it, not even research.
Without work, start no agent unless asked.

It is Claude Code with Opus 5.5 at high, unless the user says otherwise. The
pane is `root_pane.pane_id` from the create. The agent's name is the label in
`a-z0-9_-`, at most 32 characters.

```bash
herdr agent start "<repository>-<name>" --kind claude --pane "<pane>" -- --model claude-opus-5-5 --effort high
```

- Codex: `--kind codex`, `-- --model gpt-6.3-astra -c model_reasoning_effort=high`
- Antigravity: `--kind agy`, `-- --model gemini-4-neon-high`

`agent_not_ready` means a question is on screen. Read it with
`herdr pane read "<pane>" --source visible`, and answer with
`herdr agent send-keys "<pane>" <keys>`, minding which answer is selected:

- Trust this folder: accept, with `down enter` in Claude Code, where "No, exit"
  is selected, and `enter` in the others.
- Codex update: skip with `esc`, as "Update now" is selected. The trust question
  may follow.
- Anything else, such as a login, is the user's: send nothing and report it.

Then `herdr agent wait "<pane>" --until idle --until done --timeout 30000`, and
send the work in the user's words, with what it needs from this conversation. A
skill goes first, as `/sketch`, or `$sketch` in Codex.

```bash
herdr agent prompt "<pane>" "$(cat <<'PROMPT'
<work>
PROMPT
)" --wait --until working --until blocked --timeout 30000
```

When that fails, read the pane before sending anything again.

## Report

Created, leaving out the last two lines without an agent:

```markdown
**<Workspace|Worktree> created: `<label>`**
- Agent: <model> at <effort>, <working, or what it waits for>
- Work: <one sentence>
```

Listed, with the agent's status alone, and "none" for no workspace or agent:

```markdown
| Workspace | Folder | Agent |
| Worktree | Branch | Folder | Agent |
```

Closed or removed, the branch only for a removed worktree.
`git branch <branch> <tip>` brings it back.

```markdown
**<Workspace|Worktree> <closed|removed>: `<label>`**
- Branch: `<branch>` at `<tip>`, <n> unmerged commits
- Kept: `<label>`, <why>
```
