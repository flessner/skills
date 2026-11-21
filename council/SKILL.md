---
name: council
description: Get a council of other models to review or advise. Load when the user says "council" or wants other agents' review or feedback on the work.
---

A council is a set of read-only agents that each answer the same request on
their own, usually a review. Each member is a model run by its harness from the
command line, which returns its answer when it is done. Between rounds the lead
fixes the bugs and plain problems they find, and keeps deeper findings for the
user to approve.

## Defaults

Used unless the user says otherwise.

- Members:
  - Opus 5.5 at high effort
  - Sol 6.2 at high effort
  - Neon 4 at high effort
- Rounds: 2

## Steps

1. Settle the request, what the council is to answer: what the user asked for,
   else what the conversation makes plain, usually a review of the work. When
   neither settles it, ask the user. Before a review it is worth fixing a grave
   issue you already know of, so the council reviews work that runs. Skip that
   when the issue is what the council is to discuss.

2. Compile the brief as prompt text, kept in this conversation. It is complete
   when a member can answer from it alone:
   - It states the request and the context it needs, with files named by their
     path from the repository root.
   - It names what is already settled with the user, such as an agreed design,
     as outside the review.
   - It tells the member that it is read-only: it answers, and changes no files.
     It asks only for checks a read-only member can run, which are reading files
     and the read-only commands a harness runs without asking, such as
     `git diff`, `git log` and `cat`.
   - It asks the member to end on `Satisfied: yes` or `Satisfied: no`. A member
     is satisfied when it has no finding left that it would hold the work back
     for.
   - A code review ends on a whole-number score after that, on its own last line
     as `Score: N/10`. The brief names no score, of an earlier round or as an
     example, so each member scores by its own judgement.

3. Make a folder for the round with `mktemp -d`. Run every member's command from
   [Harnesses](#harnesses), with its model and effort, each as its own command,
   all in the background at once, from the folder that holds the work. Each
   command opens with a line that records its process in the round's folder:

   ```bash
   echo $$ > <round folder>/<member>
   ```

   The brief goes in as a quoted heredoc, which passes it through the shell
   unchanged, with a delimiter that does not occur in it. Each command prints
   the member's answer when the member is done. A review can take long: give
   each command the longest time limit your harness allows.

4. Stay in the turn while the members run, so the session shows as working to
   whoever watches it. Wait in the foreground until every member's process has
   ended, and run the wait again when its time limit ends it first:

   ```bash
   for p in $(cat <round folder>/*); do while kill -0 "$p" 2>/dev/null; do sleep 2; done; done
   ```

   Then take each member's answer and check every finding against the work. Edit
   files only once every command has returned, with an answer or an error. A
   member whose command failed is reported with its error, and the council goes
   on with the others.

5. After a round, sort the findings you agree with:
   - A bug or a plain problem is fixed now.
   - A finding that reaches into the architecture or design is kept for the user
     to approve, and left unedited.
   - A finding against what is settled with the user is pushed back: the settled
     decision stands, and the finding goes to the user as a disagreement.

   The council ends when every member answered `Satisfied: yes`, when the round
   led to no fix, or with the last round the rounds default allows. Otherwise
   run the next round as step 3 does. Every round is a fresh session, so each
   member judges the work as it now stands. Its brief is the first one, with the
   findings kept and rejected so far added to what is settled. Keep the scope of
   the original request; findings beyond it are reported, not built.

6. Give the user what was fixed, the findings kept for their approval, the
   disagreements, the recommended next steps, and for a code review the scores
   per round:

   ```markdown
   | Member   | R1   | R2   |
   | -------- | ---- | ---- |
   | <member> | N/10 | N/10 |
   ```

   A member that gave no score is entered as `no score`.

## Harnesses

A member is a model at an effort level, run by the harness that carries it, and
known by its model's name in the answers to the user and in the score table.
Each harness's command holds the member to read-only work. For a model whose
harness is not listed, settle that harness's command first, for a read-only run
that takes the brief as a heredoc.

### Claude Code

Runs the Claude models, with `<model>` as the model's id, `claude-opus-5-5` for
Opus 5.5. The member runs only the commands Claude Code knows as read-only and
loads no settings files, so no permission rule of the user or the project widens
that.

```bash
claude -p --model <model> --effort <effort> --permission-mode dontAsk --setting-sources "" --tools Read Grep Glob Bash <<'BRIEF'
<brief>
BRIEF
```

### Codex

Runs the GPT models, with `<model>` as the model's id, `gpt-6.2-sol` for Sol
6.2. Its progress goes to a temporary log, which is removed at the end. A failed
run prints the log's last lines as an error and keeps its exit status.

```bash
log=$(mktemp)
codex exec --model <model> -c model_reasoning_effort=<effort> -c approval_policy=never --sandbox read-only --skip-git-repo-check - 2>"$log" <<'BRIEF'
<brief>
BRIEF
status=$?; [ "$status" -eq 0 ] || tail -5 "$log" >&2; rm -f "$log"; exit "$status"
```

### Antigravity

Runs the Gemini models, with `<model>` as the model's id, `gemini-4-neon` for
Neon 4. The effort is part of the id. The member starts in an empty temporary
folder and gets the folder that holds the work as read-only: its sandbox mounts
that folder without write access, and its file-writing tools are denied. The
first line of its prompt tells it where the work is. A command that would leave
the sandbox ends the run without an answer, which the last line turns into an
error.

```bash
work=$PWD; empty=$(mktemp -d); cd "$empty"
out=$(agy --model <model>-<effort> --sandbox --settings "{\"permissions\":{\"allow\":[\"command(*)\",\"read_file($work)\"],\"deny\":[\"write_file(*)\"]}}" -p="The work is in $work, and every path below is relative to it.
$(cat <<'BRIEF'
<brief>
BRIEF
)"); status=$?; cd /; rmdir "$empty"
echo "$out"; [ -n "$out" ] || exit 1; exit "$status"
```
