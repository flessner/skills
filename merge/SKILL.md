---
name: merge
description: Finish the work in this checkout, and in a worktree land it on main and remove the worktree. Load when the user asks to merge, finish or wrap up the work or a worktree.
---

This skill takes nearly finished work the rest of the way: it completes it,
proves it, cleans up and commits it. In a linked worktree it also brings the
work up to date, merges it into the local `main`, and removes the worktree and
its branch, and inside herdr the workspace and this session with them. Asking
for it is the user's permission to merge, and the user is not watching: the
skill owns the work to the end and decides what it can decide itself. Whatever
needs the user is asked before the merge.

## Steps

1. Check where this session runs:

   ```bash
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)
   if [ "$(git rev-parse --show-toplevel)" = "$parent" ]; then echo "main checkout, on $(git branch --show-current)"
   else echo "worktree on $(git branch --show-current), herdr ${HERDR_ENV:-0}, parent checkout $parent, on $(git -C "$parent" branch --show-current), $(git -C "$parent" status --porcelain | wc -l) uncommitted there"; fi
   ```

   In the main checkout the work is finished and committed where it is, and the
   steps marked for a worktree are left out. In a worktree, stop when the parent
   checkout is off `main` or has uncommitted changes, since the work cannot land
   there cleanly.

2. Finish the work. Review everything it changes, which is what is uncommitted
   and in a worktree `git diff main...HEAD` as well. Fix the bugs the review
   finds, complete what is nearly done, and commit. The scope is the work
   already under way, finished with the smallest change that works. When more
   than finishing touches are missing, stop.

3. In a worktree, modernize the work, the idea and not just the branch. Read
   what landed on `main` since the branch split off (`git log HEAD..main` and
   its diff) and judge whether the work still belongs:
   - Has the same problem been solved on `main` already?
   - Did the code, types or formats it builds on change shape?
   - Would landing it bring back old behaviour, or leave two ways to do one
     thing?

   When it no longer belongs, or needs reworking to fit, stop. Otherwise rebase
   the branch onto `main`, resolving each conflict by what the work intends and
   what `main` now requires. A conflict that turns out to be a disagreement
   about the design stops the skill as well.

4. Prove the work as it now stands, properly and with evidence seen in this
   session:
   - Run the project's checks in full: its tests, types and lint.
   - Where the work changes what a user sees or does, run it and look.
   - Every change the work makes is covered by one of the two.

   Benchmarks, performance measurements and other long-running comparisons are
   not part of this proof, unless the user asked for one. An open point of that
   kind, such as a figure not yet measured, does not hold the work back. Fix a
   failure the work caused, commit, and prove it again. Stop when a failure
   remains, when it is not the work's to fix, or when a change cannot be proven.

5. Clean up what would otherwise be left behind or lost:
   - Files this session itself created in the temporary folder are deleted.
     Other sessions' files stay.
   - In a worktree, local files that git ignores or does not track and the user
     would miss, such as local artifacts, move to the same place in the parent
     checkout. Nothing untracked stays behind, since it would block the removal.

   In the main checkout the skill ends here: tell the user what was committed
   and how it was proven.

6. In a worktree, land the work with a fast-forward of `main`, once nothing is
   left that needs the user. A gap in the proof or a decision they should make
   is a stop: it is put to them now, before the merge, and never after it. Check
   again that the parent checkout is on `main` and clean, then:
   `git -C "<parent checkout>" merge --ff-only <branch>`. When `main` has moved
   in the meantime, go back to step 3.

7. In a worktree, remove it and its branch. Inside herdr that closes this
   session, so the removal goes to a process that outlives it, and the worktree
   leaves without a word to the user: the commits on `main` are its report.

   ```bash
   parent=$(git worktree list --porcelain | head -1 | cut -d' ' -f2-); branch=$(git branch --show-current); folder=$(git rev-parse --show-toplevel)
   if [ "${HERDR_ENV:-}" = 1 ]; then
     setsid nohup sh -c "sleep 2; cd '$parent' && herdr worktree remove --workspace $HERDR_WORKSPACE_ID && git branch -d $branch" </dev/null >/dev/null 2>&1 &
   else
     cd "$parent" && git worktree remove "$folder" && git branch -d "$branch"
   fi
   ```

   Outside herdr the session lives on in the parent checkout: tell the user what
   landed on `main` and that the worktree is gone.

## Stopping

A stop leaves the checkout as it is, with the work committed as far as it got.
Since the user is not watching, a stop is put to them with the harness's
question tool, so the session shows as waiting: say what stopped the skill, what
it needs, and the options with your recommendation first. Their answer decides
how the work goes on.
