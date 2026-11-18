---
name: herdr-run
description: Run a command in a herdr pane next to this session. Load when the user asks to run or start something in herdr.
---

This skill runs a command in a herdr pane beside this session, where the user can watch it. It works without questions to the user and leaves their focus where it is; only a destructive command is confirmed first.

1. Run `test "${HERDR_ENV:-}" = 1`. When it fails, tell the user this session is outside herdr and stop.

2. Settle the command: the one the user named, else the one the conversation points at, else the command that starts the project, read from its manifest or README. A destructive command, one that deletes or overwrites data, pushes, deploys or migrates, is confirmed with the user before it runs.

3. Pick the pane. `herdr pane list --workspace "$HERDR_WORKSPACE_ID"` lists the panes: take one in this session's tab (`tab_id` equal to `$HERDR_TAB_ID`) whose `agent` is null and whose shell is free, meaning `herdr pane process-info --pane <pane id>` shows only the shell in `foreground_processes`. A pane still running an earlier run of the same command also counts: stop that run with `herdr pane send-keys <pane id> ctrl+c`. When there is no such pane, make one and take `.result.pane.pane_id`:

   ```bash
   herdr pane split --current --direction right --cwd "$PWD" --no-focus
   ```

4. Run the command from this session's folder:

   ```bash
   herdr pane run <pane id> "cd <folder> && <command>"
   ```

5. Read the pane with `herdr pane read <pane id> --source recent-unwrapped --lines 40` and tell the user what runs in it, or the error it printed.

When a herdr command fails, give the user its message and stop.
