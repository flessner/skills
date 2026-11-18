---
name: herdr-dissolve
description: Dissolve the herdr worktree this session runs in, by finishing its work, landing it on main and removing the worktree. Load when the user asks to dissolve, conclude or wrap up a herdr worktree.
---

This skill dissolves a herdr worktree into `main`. It takes nearly finished work the rest of the way: it finishes it, brings it up to date, proves it, merges it into the local `main`, and removes the worktree, its branch and this session with them. Asking for it is the user's permission to merge, and the user is not watching: the skill owns the work to the end and decides what it can decide itself. It stops only where a step says so, always before the merge.

## Steps

1. Check that this session runs in a herdr worktree and that its work can land:

   ```bash
   test "${HERDR_ENV:-}" = 1 || { echo "outside herdr"; exit 1; }
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   [ "$(git rev-parse --show-toplevel)" != "$parent" ] || { echo "main checkout"; exit 1; }
   echo "branch $(git branch --show-current), parent checkout $parent, on $(git -C "$parent" branch --show-current), $(git -C "$parent" status --porcelain | wc -l) uncommitted there"
   ```

   This skill needs a worktree and never runs from the main checkout: on `outside herdr` or `main checkout`, tell the user and stop. Stop as well when the parent checkout is off `main` or has uncommitted changes, since the work cannot land there cleanly.

2. Finish the work. Review everything the branch changes (`git diff main...HEAD` and what is uncommitted), fix the bugs the review finds, complete what is nearly done, and commit. The scope is the work already under way, finished with the smallest change that works. When more than finishing touches are missing, stop.

3. Modernize the work, the idea and not just the branch. Read what landed on `main` since the branch split off (`git log HEAD..main` and its diff) and judge whether the work still belongs:
   - Has the same problem been solved on `main` already?
   - Did the code, types or formats it builds on change shape?
   - Would landing it bring back old behaviour, or leave two ways to do one thing?

   When it no longer belongs, or needs reworking to fit, stop. Otherwise rebase the branch onto `main`, resolving each conflict by what the work intends and what `main` now requires. A conflict that turns out to be a disagreement about the design stops the skill as well.

4. Prove the work on the rebased branch, properly and with evidence seen in this session:
   - Run the project's checks in full: its tests, types and lint.
   - Where the work changes what a user sees or does, run it and look.
   - Every change the branch makes is covered by one of the two.

   Benchmarks, performance measurements and other long-running comparisons are not part of this proof, unless the user asked for one. An open point of that kind, such as a figure not yet measured, goes into the report as a known gap. Fix a failure the work caused and prove it again. Stop when a failure remains, when it is not the work's to fix, or when a change cannot be proven.

5. Land the work with a fast-forward of `main`: `git -C "<parent checkout>" merge --ff-only <branch>`.

6. Clean up what would otherwise be left behind or lost:
   - Files this session itself created in the temporary folder are deleted. Other sessions' files stay.
   - Local files in the worktree that git ignores and the user would miss, such as local artifacts, move to the same place in the parent checkout.

7. Report in one message: what landed, the proof, the known gaps left unproven, what was cleaned up, and each decision made on the user's behalf.

8. Disappear. Removing the worktree closes this session, so hand the removal to a process that outlives it, and leave the user a notification in place of a last message:

   ```bash
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-); branch=$(git branch --show-current)
   setsid nohup sh -c "sleep 2; herdr worktree remove --workspace $HERDR_WORKSPACE_ID && git -C '$parent' branch -d $branch; herdr notification show '$branch dissolved into main' --body '<what landed, in one line>' --sound done" >/dev/null 2>&1 &
   ```

## Stopping

A stop leaves the worktree as it is, with the work committed as far as it got. Since the user is not watching, a stop is announced where they will see it: say in the session what stopped the skill and what it needs, and send `herdr notification show '<branch> could not be dissolved' --body '<the reason, in one line>' --sound request`.
