---
name: herdr-dissolve
description: Dissolve the herdr worktree this session runs in, by finishing its work, landing it on main and removing the worktree. Load when the user asks to dissolve, conclude or wrap up a herdr worktree.
---

This skill dissolves a herdr worktree into `main`. It takes nearly finished work
the rest of the way: it finishes it, brings it up to date, proves it, merges it
into the local `main`, and removes the worktree, its branch and this session
with them. Asking for it is the user's permission to merge, and the user is not
watching: the skill owns the work to the end and decides what it can decide
itself. Whatever needs the user is asked before the merge; after it, the
worktree leaves without a word.

## Steps

1. Check that this session runs in a herdr worktree and that its work can land:

   ```bash
   test "${HERDR_ENV:-}" = 1 || { echo "outside herdr"; exit 1; }
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   [ "$(git rev-parse --show-toplevel)" != "$parent" ] || { echo "main checkout"; exit 1; }
   echo "branch $(git branch --show-current), parent checkout $parent, on $(git -C "$parent" branch --show-current), $(git -C "$parent" status --porcelain | wc -l) uncommitted there"
   ```

   This skill needs a worktree and never runs from the main checkout: on
   `outside herdr` or `main checkout`, tell the user and stop. Stop as well when
   the parent checkout is off `main` or has uncommitted changes, since the work
   cannot land there cleanly.

2. Finish the work. Review everything the branch changes (`git diff main...HEAD`
   and what is uncommitted), fix the bugs the review finds, complete what is
   nearly done, and commit. The scope is the work already under way, finished
   with the smallest change that works. When more than finishing touches are
   missing, stop.

3. Modernize the work, the idea and not just the branch. Read what landed on
   `main` since the branch split off (`git log HEAD..main` and its diff) and
   judge whether the work still belongs:
   - Has the same problem been solved on `main` already?
   - Did the code, types or formats it builds on change shape?
   - Would landing it bring back old behaviour, or leave two ways to do one
     thing?

   When it no longer belongs, or needs reworking to fit, stop. Otherwise rebase
   the branch onto `main`, resolving each conflict by what the work intends and
   what `main` now requires. A conflict that turns out to be a disagreement
   about the design stops the skill as well.

4. Prove the work on the rebased branch, properly and with evidence seen in this
   session:
   - Run the project's checks in full: its tests, types and lint.
   - Where the work changes what a user sees or does, run it and look.
   - Every change the branch makes is covered by one of the two.

   Benchmarks, performance measurements and other long-running comparisons are
   not part of this proof, unless the user asked for one. An open point of that
   kind, such as a figure not yet measured, does not hold the work back. Fix a
   failure the work caused and prove it again. Stop when a failure remains, when
   it is not the work's to fix, or when a change cannot be proven.

5. Land the work with a fast-forward of `main`, once nothing is left that needs
   the user. A gap in the proof or a decision they should make is a stop: it is
   put to them now, before the merge, and never after it. Then:
   `git -C "<parent checkout>" merge --ff-only <branch>`.

6. Clean up what would otherwise be left behind or lost:
   - Files this session itself created in the temporary folder are deleted.
     Other sessions' files stay.
   - Local files in the worktree that git ignores and the user would miss, such
     as local artifacts, move to the same place in the parent checkout.

7. Disappear. Removing the worktree closes this session, so hand the removal to
   a process that outlives it:

   ```bash
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-); branch=$(git branch --show-current)
   setsid nohup sh -c "sleep 2; herdr worktree remove --workspace $HERDR_WORKSPACE_ID && git -C '$parent' branch -d $branch" >/dev/null 2>&1 &
   ```

   A landed worktree leaves without a word to the user: the commits on `main`
   are its report.

## Stopping

A stop leaves the worktree as it is, with the work committed as far as it got.
Since the user is not watching, a stop is put to them with the harness's
question tool, so the session shows as waiting in herdr: say what stopped the
skill, what it needs, and the options with your recommendation first. Their
answer decides how the work goes on.
