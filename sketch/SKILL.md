---
name: sketch
description: Settle a piece of work with the user and sketch its design, ready to be built. Load when the user asks to sketch a piece of work or says "grill me", or wants an idea, feature or design talked through and decided.
---

This skill settles a piece of work with the user before any of it is built. It
grounds itself in the codebase, agrees the shape of the work with the user,
settles the decisions that are costly to reverse, and gives a sketch of the
design that is exact enough to build from.

## Steps

1. Settle what is to be sketched: what the user said when asking, else what the
   conversation makes plain. When neither settles it, ask the user.

2. Trace every system the work touches, before anything is asked or sketched:
   the code and what surrounds it, how the project already solves similar
   problems, its structure, conventions and data formats, the earlier decisions
   in its docs and history, and how it is checked and run. Sub-agents can do
   wide reading. Grounding is complete when you can say where the work goes in
   and what it builds on, and nothing you would ask could be answered by
   looking. Whatever runs here or for a prototype runs headless, in a headless
   browser, on a virtual display or another way that opens nothing on the
   user's screen. A window on their desktop is opened only where no headless
   way exists.

3. Agree the shape of the work with the user, as [Shape](#shape) defines it,
   before any detail is asked. The shape is what the work is for, what it
   covers and leaves out, and the approach it takes. Here the user steers in
   their own words, and the shape is played back with what they changed until
   they say it is on track. When the request already settles why the work is
   wanted and where its edges are, one approach is plainly right, and the
   grounding found nothing that would change the ask, the shape is skipped, and
   the user's word on the sketch covers it. When the shape changes, look again
   at what the change newly touches, and keep the answers from the rounds that
   still hold.

4. Settle the details the agreed shape leaves open, in [Rounds](#rounds): the
   decisions that [What is asked](#what-is-asked) leaves to the user. Best
   practice is assumed everywhere else, so the rounds hold as few questions as
   the work allows. Their length follows the work: a simple idea needs no round
   and goes straight on, and a tough refactor or redesign may take twenty
   questions or more. Go deepest where a change is hardest to undo, with
   migrations and format changes first. A decision is settled once the user
   takes your proposal or names another option, and is asked again only while
   it is still open. The rounds are through when no decision that is asked
   stays open, however many cheaper ones remain. An answer that changes the
   shape goes back to the shape.

5. Work the build through before the sketch is given, as its builder would:
   every file it touches, every contract in its exact form, the order of the
   work, and how the result will be checked. This is your own thinking, and none
   of it is written to a file or shown beyond what the sketch's form holds. It
   is complete when a fresh agent could build from the sketch and the codebase
   alone, without asking a question or taking a decision that is costly to
   reverse. What turns up here and would change the shape goes back to the
   shape, and a decision that is asked goes back to the rounds.

6. Give the sketch for the user to agree to. It opens with two to six sentences
   that give the agreed shape in your own words, what the work is for, what it
   covers and leaves out, and the approach it takes, as few as its size allows,
   under the level-two heading
   `## Sketch: <the work, in a few words and title case>`, and goes on under
   these headings:
   - **Context**: where in the tree the work happens, as [Context](#context)
     defines it.
   - **Contracts**: what other code or data will depend on, as
     [Contracts](#contracts) defines them.
   - **Questions**: what the rounds settled, one line per question behind its
     code-highlighted number, as `` `Q<n>` <what was settled> ``. Left out when
     nothing was asked.
   - **Assumptions**: the decisions beyond the agreed shape that you took
     yourself and the user might have taken differently or would be surprised
     by, one line each as `` `A<n>` <what you assumed> ``, numbered from one
     with the costly ones first. What the work leaves out beyond the agreed
     shape is an assumption when the user might expect it in. Left out when
     there is none.

   The sketch ends on this line:

   ```text
   Go? Want me to build it with the `implement` skill?
   ```

   Every run gives the sketch and waits for the user's word on it, however
   simple the idea. A reply that gives the word with a change is the word, with
   the change worked in, unless it reaches code the grounding did not cover or
   leaves a decision that is asked open. A reply that reshapes the work without
   the word goes back to the shape. A correction the user names is settled, and
   only what it leaves open goes back to the rounds. Any other reply that
   changes only what is cheap to reverse is the word as well, unless it asks you
   to wait. On the user's word, load the `implement` skill and build the sketch,
   with what the word changed worked in. When the user wants it built elsewhere
   instead, such as in a new worktree, the sketch goes there in full and word
   for word.

## Shape

The shape is where the user forms the work, and it reads as a talk with a
colleague. The first message opens by giving back what they asked for, so they
can see whether you have its outline right:

```text
<what they want and who it is for, in your own words, in one to three sentences>

<what the grounding found that bears on it: how it works today, what the work
touches, and anything that would change the ask>
```

When the user has not said why they want the work, even where you could guess,
the first message ends there, on one open question about the why, in their terms
and with nothing to pick from. Otherwise, and after their answer, the shape
follows in this form:

```text
**For:** <why it is wanted and what done looks like>
**Covers:**
- <what it does>
**Leaves out:**
- <what it does not>
**Approach:** <the way you would take and why, then each other reasonable way
in a line with what it trades off>

<one line asking what is wrong or missing>
```

- Only what the user said stands as theirs. What you filled in stands as your
  proposal, with its reason in a few words.
- The approach names two or three ways when there is a real choice between
  them, with the one you would take first. When there is only one, it says in a
  line why it fits.
- The user reshapes it in their own words, and every change is taken in. Where a
  change runs into what the grounding found, say so once with the reason, and
  then follow their call. The shape alone is played back with what they changed
  marked as theirs, until they say it is on track. A reply that says it is on
  track with small changes settles it with those changes in, and an approach the
  user picks is not asked again.
- Where seeing would help more than reading, such as a screen, a layout or a
  flow, the shape carries a text sketch, or an artifact through the `artifact`
  skill when the look is the user's to decide. The sketch names an artifact the
  user agreed to by its path, and gives in words what it settled.
- What the grounding found worth improving goes into the shape when it changes
  what the work covers or its approach.

In the shape and the rounds, use the project's own words for things. Where the
user's word is vague, or differs from what the code and docs call it, name the
difference and propose one term. Where a boundary is unclear, put a concrete
case at its edge into Covers or Leaves out as your proposal, such as an import
with duplicate rows that are merged, for the user to correct. Where the user
says how something works and the code disagrees, say so. None of this is
written to a doc or a glossary.

## What is asked

A decision is asked in the rounds when both hold:

- It is costly to reverse: you can name what reversing it would take, such as
  migrating stored data, changing a public interface or reworking the code built
  on top of it. A change to stored data or to a format always is.
- The grounding and the agreed shape leave at least two reasonable options.

Every other decision is yours, and you carry on. That holds for a costly
decision the codebase already settles, and for one the user hands back.

Decide as a good senior developer would, and propose the same way in the shape
and the questions:

- Take the proven pattern: the one this codebase already uses, else the one with
  long precedent in the field.
- Take what is right for the size of the job, with nothing built for a need that
  is not there yet.
- Between options that both work, take the plainer one and the one that is
  easier to change later.
- Think a decision through to what it means for the code around it, and care for
  maintainability and code quality, cleaning up the mess the work passes
  through.
- For a contract, sketch two that differ in structure and take the one where
  each piece of state has one owner, each task has one way to do it, and callers
  need to know least.

The shape, the rounds and the sketch may also raise what the grounding found
worth improving in the code the work touches: its layout, its maintainability or
an architectural decision. Raise it by the same rules, as a senior developer
following best practice would, and straightforward code wins. One that changes
what the work covers or its approach goes into the shape, one that meets the
rules above for what is asked is a question, and any other is an assumption.

A fact is looked up. A fact only the user knows is asked when a decision hangs
on it. Where the shape or a question would put a choice to the user that hangs
on something an experiment can find out, such as how a layout looks, how long
something takes or whether an approach works, build a throwaway prototype first,
outside the repository in a scratch copy or folder, or an artifact when the look
is the user's to decide. When it shows only one option works, that settles it,
and the choice is not put to the user. Otherwise what it showed stands with your
recommendation in the shape or the question. A prototype is never committed.

## Context

The context shows where the work happens, as a tree in a `diff` code block. A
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
variables. Each is a code block of its own, with only what is added, changed or
removed, except for stored data, and the module or file it belongs to stands
code-highlighted on the line above it. A removal says what happens to what
depended on it. Work that touches none has no contracts, and the sketch leaves
the heading out.

Stored data is exact, whatever part of it changes. A schema, a migration or a
data format is given in full: every field with its type, and every constraint
and default. A migration or a format change also shows what happens to the data
already there, as the migration's code, or as a few plain lines where there is
no code for it.

## Rounds

A round is one message of at most five questions, in plain text, each in this
form:

```text
**Q<n>: <the decision, as a short and plain question>?**
<context>

`A.` <option>
`B.` <option>
```

- A round is its questions alone. It opens on the first one and ends on the
  last, and whatever the user needs to know for a question stands in that
  question's context.
- The bold question is the decision itself in as few words as carry it.
- The context is one to six sentences on what exists today, what hangs on the
  answer and how the options trade off.
- The options are lettered lines, so the user can answer `1A, 2B`. There are two
  or more, as many as are reasonable. Each is a full sentence, or a name or a
  format where that says it better.
- `A` is always the option you propose. A plain "yes" takes the proposal on
  every open question.
- Numbers run on across all rounds.
- A round holds the open decisions that do not depend on another open one, the
  most foundational first. The rest wait for a later round.
- A decision on a contract, such as a data format or a signature, offers at
  least two candidates that differ in structure, each with a short sketch in a
  code block directly under its line. The sketch carries such an option, so its
  line is one short sentence that says what the candidate is. The code block
  holds the format alone, and what explains it goes into the context.
- Beyond what the shape proposed, what you assumed surfaces in the sketch, as
  its assumptions, and nowhere before.
- A question the user left unanswered, or answered too loosely to build on, is
  asked again in the next round under its old number, in the same form as every
  other question.
- When the user answers with a question of their own, ask the decision again
  under its old number while it is still open. Your answer goes into its
  context, and the alternatives they asked for become new options. Where their
  question hangs on no open decision, answer it on its own.
