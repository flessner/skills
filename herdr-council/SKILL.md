---
name: herdr-council
description: Get a council of agents to review or advise, each in its own herdr pane. Load when the user says "council" or wants other agents' review or feedback on the work.
---

A council is a set of read-only agents that each answer the same request on their own, usually a review. Between rounds the lead fixes the bugs and plain problems they find, and keeps deeper findings for the user to approve. This skill seats the council in its own tab of the current herdr workspace, one pane per member, and brings their findings back.

## Inputs

Inputs come from what the user said when asking for the council. One without a default is settled in the steps.

| Input   | Default                              |
| ------- | ------------------------------------ |
| Request | -                                    |
| Members | Every member in [Members](#members). |
| Rounds  | 2                                    |

## Steps

1. Run `test "${HERDR_ENV:-}" = 1`. When it fails, tell the user this session is outside herdr and stop.

2. Settle the request, what the council is to answer: what the user asked for, else what the conversation makes plain, usually a review of the work. When neither settles it, ask the user. Before a review, the work is best in a state that runs, with no grave known issue left open, so the council spends itself on what is not known yet. When the bug or flaw is itself what the council is to discuss, it stays as it is.

3. Compile the brief as prompt text, kept in this conversation. It is complete when a member can answer from it alone:
   - It states the request and the context it needs, with files named by their path from the repository root.
   - It tells the member that it is read-only: it answers, and changes no files.
   - It asks the member to end on `Satisfied: yes` or `Satisfied: no`. A member is satisfied when it has no finding left that it would hold the work back for.
   - A code review ends on a score with one decimal after that, on its own last line as `Score: N.N/10`.

4. Seat the council in a new tab and take `.result.tab.tab_id` and `.result.root_pane.pane_id`:

   ```bash
   herdr tab create --workspace "$HERDR_WORKSPACE_ID" --cwd "$PWD" --label council --no-focus
   ```

   The first member takes the root pane. Each further member gets a pane of its own, `.result.pane.pane_id` of:

   ```bash
   herdr pane split <last pane id> --direction right --cwd "$PWD" --no-focus
   ```

5. Start every member in its pane, under its agent name from [Names](#names) and with its kind and flags from [Members](#members):

   ```bash
   herdr agent start <agent name> --kind <kind> --pane <pane id> -- <flags>
   ```

6. Send every member the brief, one command per member, all running in the background at once. The quoted heredoc passes the text through the shell unchanged, with a delimiter that does not occur in the brief, and `--wait` makes the command return only when its member has taken up the brief and settled:

   ```bash
   herdr agent prompt <agent name> "$(cat <<'BRIEF'
   <brief>
   BRIEF
   )" --wait --timeout 900000
   ```

7. Collect each member's answer as its command returns, by the `.result.agent.agent_status` it prints:
   - `done` or `idle`: the answer is on the member's screen. Read it, with more lines when the start of the answer is cut off:

     ```bash
     herdr agent read <agent name> --source recent-unwrapped --lines 300
     ```

   - `blocked`: the member waits at an approval or a question. Read its screen the same way and tell the user what it asks. Once the user has answered it in the member's pane, wait for the member with `herdr agent wait <agent name>` and collect it.
   - A timeout: the member is still working. Wait for it with `herdr agent wait <agent name>` and collect it.

   Keep collecting the other members meanwhile.

   Check every finding against the work as it arrives, and edit files only once all members have answered.

8. After a round, sort the findings you agree with:
   - A bug or a plain problem is fixed now.
   - A finding that reaches into the architecture or design is kept for the user to approve, and left unedited.

   When something was fixed and fewer rounds have run than the rounds input allows, start the next round: send the same members a brief of what changed and what was kept or rejected, as in step 6, and collect again. The council ends when every member answers `Satisfied: yes`, when a round led to no fix, or with the last round. Keep the scope of the original request; findings beyond it are reported, not built.

9. Close the tab with `herdr tab close <tab id>` and give the user what was fixed, the findings kept for their approval, the disagreements, the recommended next steps, and for a code review the scores per round:

   ```markdown
   | Member   | Round 1 | Round 2 |
   | -------- | ------- | ------- |
   | Opus 5.5 | 6.7/10  | 8.9/10  |
   | Sol 6.2  | 7.2/10  | 9.1/10  |
   ```

   A member that gave no score is entered as `no score`.

When any other herdr command fails, close the tab if it exists and give the user the command's message together with what the council returned so far.

## Names

| Thing | Name                           |
| ----- | ------------------------------ |
| Tab   | `council`                      |
| Agent | `<workspace>-council-<member>` |

`<workspace>` is this workspace's name, `.result.workspace.label` of `herdr workspace get "$HERDR_WORKSPACE_ID"`, and `<member>` the member's short name from [Members](#members). An agent name is in lowercase letters, digits and hyphens, with the workspace's name cut so that the whole stays within 32 characters. Agent names are shared by all of herdr: when `herdr agent get <agent name>` succeeds, the name is taken, so add a number to it.

## Members

A member is known by its name in the table, in the answers to the user and in the score table. Every member's flags hold it to read-only work. For a member the user names that is not in the table, settle the same columns first: its model, harness and effort, a short name, its herdr kind, and its harness's flags for model, effort and read-only work.

| Member   | Harness     | Effort | Short name | Kind     | Flags                                                                                         |
| -------- | ----------- | ------ | ---------- | -------- | --------------------------------------------------------------------------------------------- |
| Opus 5.5 | Claude Code | high   | `opus`     | `claude` | `--model claude-opus-5-5 --effort high --permission-mode dontAsk --tools Read Grep Glob Bash` |
| Sol 6.2  | Codex       | high   | `sol`      | `codex`  | `--model gpt-6.2-sol -c model_reasoning_effort=high --sandbox read-only`                      |
