---
name: council
description: Get a council of other models to review or advise. Load when the user says "council" or wants other agents' review or feedback on the work.
---

A council is a set of read-only agents that each answer the same request on their own, usually a review. Each member is another harness run from the command line, which returns its answer when it is done. Between rounds the lead fixes the bugs and plain problems they find, and keeps deeper findings for the user to approve.

## Inputs

Inputs come from what the user said when asking for the council. One without a default is settled in the steps.

| Input   | Default                              |
| ------- | ------------------------------------ |
| Request | -                                    |
| Members | Every member in [Members](#members). |
| Rounds  | 2                                    |

## Steps

1. Settle the request, what the council is to answer: what the user asked for, else what the conversation makes plain, usually a review of the work. When neither settles it, ask the user. Before a review it is worth fixing a grave issue you already know of, so the council reviews work that runs. Skip that when the issue is what the council is to discuss.

2. Compile the brief as prompt text, kept in this conversation. It is complete when a member can answer from it alone:
   - It states the request and the context it needs, with files named by their path from the repository root.
   - It tells the member that it is read-only: it answers, and changes no files. It asks only for checks a read-only member can run, which are reading files and the read-only commands a harness runs without asking, such as `git diff`, `git log` and `cat`.
   - It asks the member to end on `Satisfied: yes` or `Satisfied: no`. A member is satisfied when it has no finding left that it would hold the work back for.
   - A code review ends on a score with one decimal after that, on its own last line as `Score: N.N/10`.

3. Run every member's first-round command from [Members](#members), each as its own command, all in the background at once, from the folder that holds the work. The brief goes in as a quoted heredoc, which passes it through the shell unchanged, with a delimiter that does not occur in it. Each command prints the member's session id and, when the member is done, its answer. A review can take long: give each command the longest time limit your harness allows.

4. Take each answer as its command returns, and check every finding against the work. Edit files only once every command has returned, with an answer or an error. A member whose command failed is reported with its error, and the council goes on with the others.

5. After a round, sort the findings you agree with:
   - A bug or a plain problem is fixed now.
   - A finding that reaches into the architecture or design is kept for the user to approve, and left unedited.

   The council ends when every member answered `Satisfied: yes`, when the round led to no fix, or with the last round the rounds input allows. Otherwise start the next round: for every member that answered and printed a session id, run its next-round command with that id and a brief of what changed and what was kept or rejected, from the same folder and with the same time limit as in step 3. That brief tells them that kept and rejected findings are settled for this council and no longer count against being satisfied. Keep the scope of the original request; findings beyond it are reported, not built.

6. Give the user what was fixed, the findings kept for their approval, the disagreements, the recommended next steps, and for a code review the scores per round:

   ```markdown
   | Member   | Round 1 | Round 2 |
   | -------- | ------- | ------- |
   | Opus 5.5 | 6.7/10  | 8.9/10  |
   | Sol 6.2  | 7.2/10  | 9.1/10  |
   ```

   A member that gave no score is entered as `no score`.

## Members

A member is known by its name here, in the answers to the user and in the score table. Every member's command holds it to read-only work and keeps its session, so a later round continues where it left off. For a member the user names that is not listed, settle the same first: its harness, model and effort, and that harness's commands for a read-only run from standard input and for resuming it.

### Opus 5.5

Claude Code with Opus 5.5 at high effort. It runs only the commands Claude Code knows as read-only and loads no settings files, so no permission rule of the user or the project widens that. First round:

```bash
id=$(uuidgen); echo "session id: $id"
claude -p --session-id "$id" --model claude-opus-5-5 --effort high --permission-mode dontAsk --setting-sources "" --tools Read Grep Glob Bash <<'BRIEF'
<brief>
BRIEF
```

Next round:

```bash
claude -p --resume <session id> --model claude-opus-5-5 --effort high --permission-mode dontAsk --setting-sources "" --tools Read Grep Glob Bash <<'BRIEF'
<brief>
BRIEF
```

### Sol 6.2

Codex with GPT 6.2 Sol at high effort. Its progress goes to a temporary log, which holds the session id and is removed at the end. A failed run prints the log's last lines as an error and keeps its exit status. First round:

```bash
log=$(mktemp)
codex exec --model gpt-6.2-sol -c model_reasoning_effort=high -c approval_policy=never --sandbox read-only --skip-git-repo-check - 2>"$log" <<'BRIEF'
<brief>
BRIEF
status=$?; grep -i -m1 'session id' "$log"; [ "$status" -eq 0 ] || tail -5 "$log" >&2; rm -f "$log"; exit "$status"
```

Next round:

```bash
log=$(mktemp)
codex exec resume <session id> --model gpt-6.2-sol -c model_reasoning_effort=high -c approval_policy=never -c sandbox_mode=read-only --skip-git-repo-check - 2>"$log" <<'BRIEF'
<brief>
BRIEF
status=$?; [ "$status" -eq 0 ] || tail -5 "$log" >&2; rm -f "$log"; exit "$status"
```
