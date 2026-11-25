---
name: implement
description: Build settled work, prove it works and commit it, ready for review. Load when the user asks to implement work that is already settled, such as an agreed sketch, design or spec, or gives the word on a sketch. Not for a coding request with nothing settled.
---

This skill builds a piece of work that is already settled with the user. It
proves the result works, and leaves it committed and ready for the user to
review.

## Defaults

Used unless the user says otherwise.

- Council: yes

## Steps

1. Settle what is to be built: what the user said when asking, else what the
   conversation makes plain, such as an agreed design, a spec or an issue. When
   neither settles it, ask the user.

2. Read what the build needs and the conversation does not already hold: the
   code the work goes into, the conventions it follows, and how the project is
   checked and run. Settle what will prove the work, as [Proof](#proof) defines
   it, and run the project's checks once before anything changes, so what
   already fails is known before the work begins. A failure from before the
   work that would keep it from being proven is asked right away, as an issue.

3. Build what is settled, with the smallest change that does it: the case that
   was asked, not every case that could come up. Where [Proof](#proof) asks to
   see a failure first, see it before the change is built. Build in small
   steps, and check each as it lands, with the typecheck and the tests for what
   it touched. Where the project has tests and the settled work names
   contracts, the tests sit at those contracts. A decision that comes up while
   building is sorted by [Decisions](#decisions).

4. Prove the work against what is settled, as [Proof](#proof) defines it. With
   the council default, then run the `council` skill on the built work, with
   what is settled named as such in its brief, and build and prove its fixes as
   step 3 builds the work. Once the last change is in, run the project's checks
   in full, and again after whatever they made you fix, so the tree that is
   committed passed them. Fix only what the work broke. Work that cannot be
   proven, such as where a failure from before the work keeps it from being
   proven, stays uncommitted and goes straight to the closing message.

5. Commit the proven work and leave it ready to jump into. The commit takes only
   what this work changed, by the repository's commit rules, on the branch and
   in the checkout the session works in. Then prepare the review:
   - A website or service is running locally, and the user gets its address.
   - A program or game is built, and the user gets the command that starts it.
   - Whatever would open on the user's screen is prepared and left for the user
     to start.

   Close with the message that [Message](#message) defines.

Whatever this skill runs, from the first checks to what is prepared for the
review, runs headless, in a headless browser, on a virtual display or another
way that opens nothing on the user's screen. A window on their desktop is opened
only where no headless way exists.

## Proof

Proof is evidence seen in this session, on the real thing. A stand-in, such as a
report of success, a file's date or code that compiles, is not proof.

- A fix: reproduce the failure before the fix, then watch the same reproduction
  pass.
- A behaviour the project's tests can reach and none covers yet: one focused
  test, seen failing for the expected reason before the change and passing
  after it.
- What someone sees or does: run it and look. Passing tests with mocked parts do
  not prove it.
- A check that can be scripted is scripted, so it can run again. A script that
  is not part of the project's tests lives in a temporary folder outside the
  repository, and is never committed.
- When a check passes too easily, suspect the check before the system.

What failed before the work began and still fails the same way is named as such,
and is neither counted against the work, fixed by it, nor hidden by it.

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

The closing message opens under the level-two heading
`## Implement: <the work, in a few words and title case>`, with the title the
settled work already carries where it has one. One to three sentences in your
own words say what exists now, with the commit and its branch where there is
one. It goes on under these headings:

- **Proof**: a list of what was run and seen and what was not, with the figures
  that matter, what already failed before the work began, and the council's
  score table when it ran. Work that could not be proven says here what is
  missing and that nothing is committed.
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

What the user's answers change is built, proven and committed as the steps say.
