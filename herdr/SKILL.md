---
name: herdr
description: Load when the user says "worktree", "workspace", "tab" or "pane".
---

Herdr shows terminals in panes, panes in tabs and tabs in workspaces. A worktree
is a branch with a folder and a workspace of its own, and "the worktree" means
all three. Two labels say where a terminal is shown, `herdr.space` and
`herdr.tab`. `hc get "<address>"` has a terminal's, and `$HC_TERMINAL_ID` is
this session's address.

When the user means another kind of tab, pane or workspace, such as one in a web
page, ignore this skill. When `HC_TERMINAL_ID` is not set, tell the user that
Herdr is needed, and stop.

- Do only what the user asked, and answer in the form [Report](#report) gives.
  When a target is unclear or matches several, ask.
- Run the commands here outside a sandbox, which keeps them from the core and
  from the folders.
- Before closing, check `hc ls --table`: leave alone what an agent other than
  you is `working` in, unless the user insists.

Every create is this one command, which prints the new terminal's `address`:

```bash
hc run --bg --keep --no-parent --cwd "<folder>" --label herdr.space=<workspace> --label herdr.tab=<tab>
```

An existing workspace or tab goes by its id. For a new one, make the id first
and keep it: `sp` or `tb`, then the output of `uuidgen | tr -d -`. What the user
gives with it, work, an agent or a command, goes to the new terminal as
[Agent](#agent) says.

Every close is `hc kill "<address>"` on each terminal in it. Your own goes last,
after the report, as it ends this session.

## Worktree

`<main>` is the repository's main checkout, the first in `git worktree list`,
and `<repository>` its folder name. `<name>` is one lowercase word: the user's,
else the area of the work, as `website`. `<folder>` is
`$HOME/.herdr/worktrees/<repository>/<name>`.

**Create:** when the branch exists, pick another name, or stop if the user chose
it. It starts from this session's commit, without uncommitted work.

```bash
git -C "<main>" worktree add -b "worktree-<name>" "<folder>" "$(git rev-parse HEAD)"
```

Then create a workspace on the folder, and name it `<repository>/<name>`.

**List:** `git worktree list`, without the main checkout. A worktree's terminals
are those with their `cwd` in its folder in `hc ls --json`.

**Close:** the folder, branch and workspace all go, merged or not. `<branch>` is
the one `git worktree list` shows for the folder. Without one, or in an
unfinished merge, stop and tell the user. When it does not start with
`worktree-`, ask first.

Commit what is uncommitted, if anything is, and note the tip and the number of
unmerged commits:

```bash
git -C "<folder>" add -A && git -C "<folder>" commit --no-verify -m "chore: unfinished work"
git -C "<main>" rev-parse "<branch>"
git -C "<main>" rev-list --count "HEAD..<branch>"
```

Then remove it. When git refuses, stop and tell the user why. Once it is gone,
close the worktree's terminals, and no others. One in its workspace but on
another folder stays, and is reported as kept.

```bash
git -C "<main>" worktree remove "<folder>" && git -C "<main>" branch -D "<branch>"
```

When you run in that worktree, do both in one command, which ends your terminal
half a minute later, and give the report in that time:

```bash
cd "<main>" && git worktree remove "<folder>" && git branch -D "<branch>" && setsid -f sh -c 'sleep 30; for t in <addresses>; do hc kill $t; done' >/dev/null 2>&1
```

## Workspace

**Create:** a new workspace and a new tab, on the folder the user names, else
this session's. It takes the folder's name. Another one is set once its terminal
exists:

```bash
node "<this skill's folder>/scripts/name.mjs" "<workspace>" "<name>"
```

**List:** `hc ls --table`, where `WHERE` is the workspace and the tab.

**Close:** its terminals, from `hc ls --json --label herdr.space=<workspace>`.
No files are deleted, and a worktree keeps its folder and branch.

## Tab

**Create:** a new tab in this session's workspace and folder, unless the user
names others.

**List:** the workspace's terminals, by their `where`. A tab goes by the
number Herdr gives it, as it cannot be named here.

**Close:** its terminals, from `hc ls --json --label herdr.tab=<tab>`. The last
tab takes its workspace along.

## Pane

**Create:** in this session's tab and folder, unless the user names others.
Another tab comes with its own workspace. Herdr picks the side.

**List:** the tab's terminals. A pane goes by its address.

**Close:** its terminal. The last pane takes its tab along.

## Agent

- Nothing given: the terminal stays a shell.
- A command: send it.
- An agent: start it, and leave it waiting for the user.
- Work, as in "worktree sketch the login": start an agent and send it the work.
  This session does none of it, not even research.

Everything is sent like this, so that nothing in it runs in your own shell. When
the text has a line `PROMPT`, take another word:

```bash
hc send "<address>" "$(cat <<'PROMPT'
<command or work>
PROMPT
)"
```

An agent is started by sending its command. It is Claude Code with Opus 5.6 at
high, unless the user says otherwise:

```bash
claude --model claude-opus-5-6 --effort high
codex --no-daemon --model gpt-6.3-astra -c model_reasoning_effort=high
agy --model gemini-4-neon-high
```

Then `hc wait "<address>" --timeout 10`, and read the screen with
`hc read "<address>" --lines 0`, since Codex does not report that it asks
something. Answer with `hc keys "<address>" <keys>`, minding which answer is
selected, and wait and read again:

- Trust this folder or repository: accept, with `down enter` in Claude Code,
  where "No, exit" is selected, and `enter` in the others.
- Codex update: skip with `esc`, as "Update now" is selected. The trust question
  may follow.
- Anything else, such as a login, is the user's: send nothing and report it.

Once it is ready, send the work in the user's words, with what it needs from
this conversation. A skill the work calls for is named in plain words at its
start, as "sketch the login" or "implement this sketch", with no slash or other
mark in front. `started` in the answer says that it is working. When it is not
true, read the screen before sending anything again.

## Report

Created, leaving out the last line without work, and both without an agent:

```markdown
**<Worktree|Workspace|Tab|Pane> created: `<name>`**
- Agent: <model> at <effort>, <working, or what it waits for>
- Work: <one sentence>
```

Listed, with the agent's status alone, and "none" for no workspace or agent:

```markdown
| Worktree | Branch | Folder | Agent |
| Workspace | Tabs | Folder | Agent |
| Tab | Panes | Folder | Agent |
| Pane | Running | Folder | Agent |
```

Closed, the branch only for a worktree. `git branch <branch> <tip>` brings it
back, until git cleans it up.

```markdown
**<Worktree|Workspace|Tab|Pane> closed: `<name>`**
- Branch: `<branch>` at `<tip>`, <n> unmerged commits
- Kept: `<name>`, <why>
```
