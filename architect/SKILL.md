---
name: architect
description: Architect a piece of work with the user, then build it. Load when the user asks to architect something or says "grill me", or wants an idea, feature or design talked through and then built.
---

This skill architects a piece of work with the user and then builds it. It
grounds itself in the codebase, settles the decisions that are costly to
reverse, sketches the design for the user to agree to, and builds from that
sketch until the work is committed and ready for review.

## Defaults

Used unless the user says otherwise.

- Council: yes

## Steps

1. Settle what is to be architected: what the user said when asking, else what
   the conversation makes plain. When neither settles it, ask the user.

2. Trace every system the work touches, before anything is asked or sketched:
   the code and what surrounds it, how the project already solves similar
   problems, its structure, conventions and data formats, the earlier decisions
   in its docs and history, and how it is checked and run. Sub-agents can do
   wide reading. Grounding is complete when you can say where the work goes in
   and what it builds on, and nothing you would ask could be answered by
   looking.

3. Interview the user on the decisions that [What is asked](#what-is-asked)
   leaves to them, in [Rounds](#rounds). A simple idea leaves none, and goes
   straight to the sketch. Open the first round with what the user wants and
   why, in two or three sentences of your own words. It is on the what and the
   foundation: what is being built, where it ends, and what it stands on. Keep
   the interview short: a decision is settled once the user takes your proposal
   or names another option, and only one the user pushes back on is stayed with.
   The interview is through when no decision that is asked stays open, however
   many cheaper ones remain.

4. Give the sketch for the user to agree to, written so that a fresh agent could
   build from it alone. It opens with two to six sentences that explain the work
   in your own words, as few as its size allows, under the heading
   `Sketch: <the work, in a few words and title case>`, and goes on under these
   headings:
   - **Layout**: where in the tree the work happens, as [Layout](#layout)
     defines it.
   - **Contracts**: what other code or data will depend on, as
     [Contracts](#contracts) defines them.
   - **Questions**: what the interview settled, one line per question behind its
     code-highlighted number, as `` `Q<n>` <what was settled> ``. Left out when
     nothing was asked.
   - **Assumptions**: the decisions you took yourself that change what gets
     built, one line each as `` `A<n>` <what you assumed> ``, numbered from one
     with the costly ones first. What the work leaves out is an assumption when
     the user might expect it in.

   The sketch ends on one line that asks for the user's word. Every run gives
   the sketch and waits for the user's word on it, however simple the idea. A
   reply that changes only what is cheap to reverse is the word as well, unless
   it asks you to wait. A change that is costly to reverse goes back to the
   interview.

5. Build what the sketch says. A decision that comes up while building is sorted
   by [What is asked](#what-is-asked) like any other: one that is asked stops
   the work it touches and goes to the user, and the rest is decided and added
   to the assumptions. While building and proving, leave the user's desktop
   undisturbed: work headless wherever there is an easy way to, such as a
   headless browser or a virtual display. Where there is none, a window may
   open.

6. Prove the work against the sketch, with evidence seen in this session: run
   the project's checks in full, and where the work changes what someone sees or
   does, run it and look. Fix what fails and prove again. With the council
   default, then run the `council` skill on the built work, with the sketch in
   its brief as what is settled, and prove again what its fixes touched. Work
   that cannot be proven stays uncommitted, and the user is told what is
   missing.

7. Commit the work and leave it ready to jump into. The commit takes only what
   this work changed, by the repository's commit rules, on the branch and in the
   checkout the session works in. Then prepare the review:
   - A website or service is running locally, and the user gets its address.
   - A program or game is built, and the user gets the command that starts it.
   - Whatever would open on the user's screen is prepared and left for the user
     to start.

   Close with the message that [Ready](#ready) defines.

## What is asked

A decision is asked when both hold:

- It is costly to reverse: you can name what reversing it would take, such as
  migrating stored data, changing a public interface or reworking the code built
  on top of it. A change to stored data or to a format always is.
- The grounding leaves at least two reasonable options.

Every other decision is yours, and you carry on. That holds for a costly
decision the codebase already settles, and for one the user hands back.

Decide as a good senior developer would, and propose the same way in the
questions:

- Take the proven pattern: the one this codebase already uses, else the one with
  long precedent in the field.
- Take what is right for the size of the job, with nothing built for a need that
  is not there yet.
- Between options that both work, take the plainer one and the one that is
  easier to change later.
- For a contract, sketch two that differ in structure and take the one where
  each piece of state has one owner, each task has one way to do it, and callers
  need to know least.

The interview and the sketch may also raise what the grounding found worth
improving in the code the work touches: its layout, its maintainability or an
architectural decision. Raise it by the same rules, as a senior developer
following best practice would, and straightforward code wins. An improvement
that is costly to reverse is a question, and a cheap one is an assumption.

A fact is looked up. A fact only the user knows is asked when a decision hangs
on it.

## Layout

The layout shows where the work happens, as a tree in a `diff` code block. A
marker in a line's first column says what happens there: `+` for added, `-` for
removed, `~` for changed. It goes down to the files where that tells the user
what the work is about, and stays at folders where it does not. Lines without a
marker are the surroundings, and they are generous: the parents and the
neighbours, as much as the user needs to know where in the system the work
lands.

## Contracts

The contracts are what other code or data will depend on, shown as code: the
types and functions other modules use, declared without bodies, and the routes,
commands, schemas, migrations, data formats, state machines and environment
variables. Each is a code block of its own, with only what is added or changed,
and the module or file it belongs to stands code-highlighted on the line above
it. Work that adds or changes none has no contracts, and the sketch leaves the
heading out.

Stored data is exact. A schema, a migration or a data format is given in full:
every field with its type, and every constraint and default. A migration or a
format change also shows what happens to the data already there, as the
migration's code, or as a few plain lines where there is no code for it. The
build follows it to the letter, and a change to it goes to the user first.

## Ready

The closing message opens under the heading `Ready: <the sketch's title>`, with
one to three sentences in your own words on what exists now, and the commit with
its branch. It goes on under these headings:

- **Proof**: what was run and seen and what was not, with the council's score
  table when it ran.
- **Issues**: what needs the user's review, one line each behind a
  code-highlighted label. Left out when there is none.
  - `Q<n>` is where the build diverged from what that question settled.
  - `A<n>` is an assumption added while building, numbered on from the sketch.
  - `C<n>` is a council finding left for the user.
  - `I<n>` is any other issue.
- **Review**: the address to open or the command that starts it. The message
  ends here.

Work that could not be proven closes under `Blocked: <the sketch's title>`
instead, with what is missing and that nothing is committed.

## Rounds

A round is one message of at most five questions, in plain text, each in this
form:

```text
**Q<n>: <the decision, as a short and plain question>?**
<context>

`A.` <option>
`B.` <option>
```

- The bold question is the decision itself in as few words as carry it.
- The context is one to six sentences on what exists today, what hangs on the
  answer and how the options trade off.
- The options are lettered lines, so the user can answer `1A, 2B`. There are two
  or more, as many as are reasonable. Each is a full sentence, or a name or a
  format where that says it better.
- `A` is always the option you propose. A plain "yes" takes it.
- Numbers run on across all rounds.
- A round holds the open decisions that do not depend on another open one, the
  most foundational first. The rest wait for a later round.
- A decision on a contract, such as a data format or a signature, offers at
  least two candidates that differ in structure, each with a short sketch in a
  code block directly under its line. The sketch carries such an option, so its
  line is one short sentence that says what the candidate is. The code block
  holds the format alone, and what explains it goes into the context.
- A round ends on its last question. What you decided yourself surfaces in the
  sketch, as its assumptions, and nowhere before.
- A question the user left unanswered, or answered too loosely to build on, is
  asked again in the next round under its old number, in the same form as every
  other question.
- When the user answers with a question of their own, answer it first, with the
  alternatives they asked for as new options, and ask the decision again under
  its old number while it is still open.
