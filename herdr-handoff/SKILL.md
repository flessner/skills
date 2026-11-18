---
name: herdr-handoff
description: Hand work off to a fresh agent session in a new herdr worktree. Load when the user asks for a herdr handoff, or wants to continue work in a new session in a herdr worktree.
---

This skill hands work to a fresh agent session in a new herdr worktree. It compiles a handoff, opens the worktree, starts the agent there, and sends the handoff straight to it as its prompt.

1. Settle what the next session is for: what the user said when asking for the handoff, else what the conversation makes plain. When neither settles it, ask the user.

2. Compile the handoff as prompt text, kept in this conversation. It is complete when a fresh agent can do that work from it alone: every decision, open question and next step that lives only in this conversation is in it.
   - Its reader works in the new worktree, so files are named by their path from the repository root.
   - Whatever a spec, plan, issue, commit or diff already captures is referenced by path or URL.
   - The worktree starts from the last commit. Uncommitted changes the work needs are named, together with the checkout that holds them.
   - It names the skills the next agent should load.
   - Secrets and personal information are redacted.

3. Open the worktree with the `herdr-worktree` skill, named for what the next session is for.

4. Start the agent in the worktree's shell pane. Its `<name>` is the workspace's name with the `/` as a `-`, which stays unique across repositories. The default is Claude Code with Fable 5.2 at medium effort:

   ```bash
   herdr agent start <name> --kind claude --pane <pane id> -- --model claude-fable-5-2 --effort medium
   ```

   When the user names another harness, model or effort, start that instead: `herdr agent start --help` lists the harnesses as kinds, and the harness's own flags go after `--`.

5. Send the handoff as the agent's prompt. The quoted heredoc passes the text through the shell unchanged:

   ```bash
   herdr agent prompt <name> "$(cat <<'HANDOFF'
   <handoff>
   HANDOFF
   )"
   ```

6. Tell the user the workspace's name and which harness and model run in it.

When a herdr command fails, give the user its message and stop.
