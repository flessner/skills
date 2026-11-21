---
name: forge
description: Build what is settled, validate it and commit it, ready for review. Load when the user asks to forge something, or wants settled work such as an agreed design built through to a commit.
---

This skill builds a piece of work that is already settled with the user. It
validates the result, and leaves it committed and ready for the user to review.

## Defaults

Used unless the user says otherwise.

- Council: yes

## Steps

1. Settle what is to be built: what the user said when asking, else what the
   conversation makes plain, such as an agreed design, a spec or an issue. When
   neither settles it, ask the user.

2. Read what the build needs and the conversation does not already hold: the
   code the work goes into, the conventions it follows, and how the project is
   checked and run.

3. Build what is settled. A decision that comes up while building is sorted by
   [Decisions](#decisions). While building and validating, leave the user's
   desktop undisturbed: work headless wherever there is an easy way to, such as
   a headless browser or a virtual display. Where there is none, a window may
   open.

4. Validate the work against what is settled, with evidence seen in this
   session: run the project's checks in full, and where the work changes what
   someone sees or does, run it and look. Fix what fails and validate again.
   With the council default, then run the `council` skill on the built work,
   with what is settled named as such in its brief, and validate again what its
   fixes touched. Work that cannot be validated stays uncommitted, and the user
   is told what is missing.

5. Commit the work and leave it ready to jump into. The commit takes only what
   this work changed, by the repository's commit rules, on the branch and in the
   checkout the session works in. Then prepare the review:
   - A website or service is running locally, and the user gets its address.
   - A program or game is built, and the user gets the command that starts it.
   - Whatever would open on the user's screen is prepared and left for the user
     to start.

   Close with the message that [Message](#message) defines.

## Decisions

A decision that comes up while building goes to the user when both hold:

- It is costly to reverse: you can name what reversing it would take, such as
  migrating stored data, changing a public interface or reworking the code built
  on top of it. A change to stored data or to a format always is.
- What is settled leaves it open with at least two reasonable options, or it
  would change what is settled.

Such a decision is asked right away, in the form [Message](#message) gives for
an issue. The work it touches waits for the answer, and the rest carries on.
Every other decision is yours, and you carry on. That holds for a costly
decision the codebase already settles, for one the user hands back, and for a
cheap departure from what is settled where the build shows it does not hold.
Decide as a good senior developer would, by the pattern the codebase already
uses and the size of the job, and between options that both work, take the
plainer one that is easier to change later. A decision the user might have taken
differently or would be surprised by is reported as a note, and so is every
departure from what is settled.

What is settled about stored data, such as a schema, a migration or a data
format, is followed to the letter, and a change to it goes to the user first.

## Message

The closing message opens under the heading
`Forge: <the work, in a few words and title case>`, with the title the settled
work already carries where it has one. One to three sentences in your own words
say what exists now, with the commit and its branch. It goes on under these
headings:

- **Validation**: a list of what was run and seen and what was not, with the
  figures that matter, and the council's score table when it ran.
- **Notes**: what the user should know and need not answer, one line each as
  `` `N<n>` <the note> ``, numbered from one. A note is a decision taken while
  building or a departure from what is settled, and it says in its own words
  what it touches. Left out when there is none.
- **Issues**: what needs the user's input or approval, each behind `I<n>` in the
  form below, numbered from one. A council finding or disagreement left for the
  user is an issue like any other, marked `(Council)` after its question. Issues
  that are similar enough are merged into one. Left out when there is none.
- **Review**: the address to open or the command that starts it, else the files
  to read. The message ends here.

An issue is put as a decision the user can answer in a word:

```text
`I<n>`: <the issue, as a short and plain question>? (Council)
<context>

`A.` <option>
`B.` <option>
```

- The question is the issue itself in as few words as carry it, in plain text
  behind its code-highlighted label.
- `(Council)` stands only behind an issue that comes from the council.
- The context is one to four sentences on what was found, where, and what hangs
  on the answer.
- The options are lettered lines, so the user can answer `1A, 2B`. There are two
  or more. `A` is always the option you propose, and a plain "yes" takes the
  proposal on every open issue.

What the user's answers change is built, validated and committed as the steps
say.

Work that could not be validated closes under `Blocked: <the same title>`
instead, with what is missing and that nothing is committed.
