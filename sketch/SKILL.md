---
name: sketch
description: Settle a piece of work with the user and sketch its design, ready to be built. Load when the user asks to sketch a piece of work or says "grill me", or wants an idea, feature or design talked through and decided.
---

This skill settles a piece of work with the user before any of it is built. It
grounds itself in the codebase, settles the decisions that are costly to
reverse, and gives a sketch of the design that is exact enough to build from.

## Defaults

Used unless the user says otherwise.

- Council: yes
- Model: Fable 5.2 at high effort

The model is what a session started for this skill runs on, as the `worktree`
skill starts one. A session that already runs keeps its own.

## Steps

1. Settle what is to be sketched: what the user said when asking, else what the
   conversation makes plain. When neither settles it, ask the user.

2. Trace every system the work touches, before anything is asked or sketched:
   the code and what surrounds it, how the project already solves similar
   problems, its structure, conventions and data formats, the earlier decisions
   in its docs and history, and how it is checked and run. Sub-agents can do
   wide reading. Grounding is complete when you can say where the work goes in
   and what it builds on, and nothing you would ask could be answered by
   looking.

3. With the council default, and when the work is difficult enough, run the
   `council` skill for one round of advice. The work is difficult enough when
   the grounding leaves several decisions that would be asked, or approaches
   that differ in structure. The brief gives what the user wants and what the
   grounding found, and asks each member to propose an approach and to name the
   decisions it would take to the user. The council only advises here: nothing
   is edited on its answers, and they feed the interview instead of being
   reported to the user. Of the decisions that [What is asked](#what-is-asked)
   leaves to the user, one on which the members and you all agree has one
   straightforward option and is yours, unless it changes stored data or a
   format, and one on which any of you differ is asked, with the positions taken
   as its options. A decision a member names that the grounding missed is sorted
   like any other. The council runs here or not at all: once the interview's
   first question is asked, none is run unless the user or another skill asks
   for it.

4. Interview the user on the decisions that [What is asked](#what-is-asked)
   leaves to them, in [Rounds](#rounds). It settles what the user wants built
   and how, so that the sketch lands as close as it can to what they had in
   mind: what is being built, where it ends, and what it stands on. It does not
   keep the user in the loop on everything, and best practice is assumed
   everywhere else. It reads as a conversation with a colleague, in which you
   propose the way you would take and ask for theirs. Its length follows the
   work: a simple idea needs no round and goes straight on, and a tough refactor
   or redesign may take twenty questions or more. Go deepest where a change is
   hardest to undo, with migrations and format changes first. A decision is
   settled once the user takes your proposal or names another option, and is
   asked again only while it is still open. The interview is through when no
   decision that is asked stays open, however many cheaper ones remain.

5. Work the build through before the sketch is given, as its builder would:
   every file it touches, every contract in its exact form, the order of the
   work, and how the result will be checked. This is your own thinking, and none
   of it is written to a file or shown beyond what the sketch's form holds. It
   is complete when a fresh agent could build from the sketch and the codebase
   without asking a question or taking a decision that is costly to reverse. A
   decision that is asked and turns up here goes back to the interview.

6. Give the sketch for the user to agree to. It opens with two to six sentences
   that explain the work in your own words, as few as its size allows, under the
   heading `Sketch: <the work, in a few words and title case>`, and goes on
   under these headings:
   - **Context**: where in the tree the work happens, as [Context](#context)
     defines it.
   - **Contracts**: what other code or data will depend on, as
     [Contracts](#contracts) defines them.
   - **Questions**: what the interview settled, one line per question behind its
     code-highlighted number, as `` `Q<n>` <what was settled> ``. Left out when
     nothing was asked.
   - **Assumptions**: the decisions you took yourself that the user might have
     taken differently or would be surprised by, one line each as
     `` `A<n>` <what you assumed> ``, numbered from one with the costly ones
     first. What the work leaves out is an assumption when the user might expect
     it in. Left out when there is none.

   The sketch ends on one line that asks for the user's word and recommends
   building it now with the `forge` skill. Every run gives the sketch and waits
   for the user's word on it, however simple the idea. A reply that changes only
   what is cheap to reverse is the word as well, unless it asks you to wait. A
   change that is costly to reverse goes back to the interview. On the user's
   word, load the `forge` skill and run it on the sketch, with what that word
   changed.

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
- Think a decision through to what it means for the code around it, and care for
  maintainability and code quality, cleaning up the mess the work passes
  through.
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
- What you assumed surfaces in the sketch, as its assumptions, and nowhere
  before.
- A question the user left unanswered, or answered too loosely to build on, is
  asked again in the next round under its old number, in the same form as every
  other question.
- When the user answers with a question of their own, ask the decision again
  under its old number while it is still open. Your answer goes into its
  context, and the alternatives they asked for become new options. Where their
  question hangs on no open decision, answer it on its own.
