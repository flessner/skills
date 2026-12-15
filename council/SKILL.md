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
  - Astra 6.3 at high effort
  - Neon 4 at high effort
- Rounds: 1 to 3, by the work: 1 for a small, contained change, 2 for most, 3
  for work that is wide or costly to reverse

## Steps

1. Settle the request, what the council is to answer: what the user asked for,
   else what the conversation makes plain, usually a review of the work. When
   neither settles it, ask the user. Before a review it is worth fixing a grave
   issue you already know of, so the council reviews work that runs. Skip that
   when the issue is what the council is to discuss. Settle the number of
   rounds here, by the rounds default and the work.

2. Make a folder for the round with `mktemp -d` and write the brief to
   `brief.md` in it. The brief is complete when a member can answer from it
   alone:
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
   - It asks the member to close with a score for the work as it stands, to one
     decimal, on its own last line as `Score: N.N/10`. The brief names no score,
     of an earlier round or as an example, so each member scores by its own
     judgement.

3. Hand the round to one sub-agent, started in the background, so this session
   stays free while the members run. Its work is mechanical, so a small model is
   enough. Its task is what follows, given in full, since the sub-agent knows
   nothing else:
   - Run every member's command from [Harnesses](#harnesses), with its model,
     its effort and the brief's path filled in, all in the background at once,
     from the folder that holds the work. Each goes into this wrapper, which
     saves the member's answer, its errors and its exit status in the round's
     folder:

     ```bash
     ( <member's command> ) > <round folder>/<member>.md 2> <round folder>/<member>.err; echo $? > <round folder>/<member>.status
     ```

   - Wait until every member has a status file, and run the wait again when its
     time limit ends it first. A member whose command ended without one counts
     as failed:

     ```bash
     until [ "$(ls <round folder>/*.status 2>/dev/null | wc -l)" -ge <number of members> ]; do sleep 2; done
     ```

   - Reply with the path of each member's answer file and its exit status, and
     nothing else. The sub-agent reads no answer, checks no finding and writes
     no summary.

   In a harness without sub-agents, do that task yourself.

4. When the sub-agent returns, read each member's answer file and check every
   finding against the work. Edit files only then. A member with another status
   than 0, or with an empty answer, failed: it is reported with the end of its
   `.err` file, and the council goes on with the others.

5. After a round, sort the findings:
   - A bug or a plain problem is fixed now.
   - A finding that reaches into the architecture or design is kept for the user
     to approve, and left unedited.
   - A finding against what is settled with the user is pushed back: the settled
     decision stands, and the finding goes to the user as a disagreement.
   - A finding that does not hold, or whose fix adds more complexity than it
     removes or builds for a need that is not there, is rejected, with one line
     on why.

   The council ends when every member answered `Satisfied: yes`, when the round
   led to no fix, or with the last round settled in step 1. Otherwise run the
   next round from step 2, in a folder of its own. Every round is a
   fresh session, so each member judges the work as it now stands. Its brief is
   the first one, with the findings kept and rejected so far added to what is
   settled. Keep the scope of the original request; findings beyond it are
   reported, not built.

6. Give the user what was fixed, the findings kept for their approval, the
   disagreements, the findings rejected with their reasons, the recommended next
   steps, and the scores per round:

   ```markdown
   | Member   | R1     | R2     |
   | -------- | ------ | ------ |
   | <member> | N.N/10 | N.N/10 |
   ```

   The table has one column per round that ran. A member that gave no score is
   entered as `no score`.

## Harnesses

A member is a model at an effort level, run by the harness that carries it, and
known by its model's name in the answers to the user and in the score table.
Each harness's command reads the brief from its file, prints the member's
answer, and holds the member to read-only work. For a model whose harness is not
listed, settle that harness's command first, for a read-only run that takes the
brief from a file.

### Claude Code

Runs the Claude models, with `<model>` as the model's id, `claude-opus-5-5` for
Opus 5.5. The member runs only the commands Claude Code knows as read-only and
loads no settings files, so no permission rule of the user or the project widens
that.

```bash
claude -p --model <model> --effort <effort> --permission-mode dontAsk --setting-sources "" --tools Read Grep Glob Bash < <brief file>
```

### Codex

Runs the GPT models, with `<model>` as the model's id, `gpt-6.3-astra` for
Astra 6.3. Its sandbox is read-only.

```bash
codex exec --model <model> -c model_reasoning_effort=<effort> -c approval_policy=never --sandbox read-only --skip-git-repo-check - < <brief file>
```

### Antigravity

Runs the Gemini models, with `<model>` as the model's id, `gemini-4-neon` for
Neon 4. The effort is part of the id. The member starts in an empty temporary
folder and gets the folder that holds the work as read-only: its sandbox mounts
that folder without write access, and its file-writing tools are denied. The
first line of its prompt tells it where the work is. A command that would leave
the sandbox ends the run with an empty answer.

```bash
work=$PWD; cd "$(mktemp -d)" && agy --model <model>-<effort> --sandbox --settings "{\"permissions\":{\"allow\":[\"command(*)\",\"read_file($work)\"],\"deny\":[\"write_file(*)\"]}}" -p="The work is in $work, and every path below is relative to it.
$(cat <brief file>)"
```
