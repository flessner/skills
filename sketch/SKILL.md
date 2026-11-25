---
name: sketch
description: Settle a piece of work with the user and sketch its design, ready to be built. Load when the user asks to sketch a piece of work or says "grill me", or wants an idea, feature or design talked through and decided.
---

This skill settles a piece of work with the user before any of it is built. It
grounds itself in the codebase, interviews the user on what the work is and on
the decisions that are costly to reverse, and gives a sketch of the design that
is exact enough to build from.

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
   browser, on a virtual display or another way that opens nothing on the user's
   screen. A window on their desktop is opened only where no headless way
   exists.

3. Interview the user in [Rounds](#rounds), on the decisions that
   [What is asked](#what-is-asked) leaves to them: what the work is (its scope,
   where it ends, its approach), and then the details that are costly to
   reverse. The first message after grounding opens by giving back what they
   asked for, so they can see whether you have it right:

   ```text
   <what they want and who it is for, in your own words, in one to three sentences>

   <what the grounding found that bears on it: how it works today, what the work
   touches, and anything that would change the ask>
   ```

   When the user has said why they want the work and nothing is asked, there is
   no opening and no round, and that message is the sketch. When they have not
   said why, even where you could guess, the message ends after the opening, on
   one open question about the why, in their terms and with nothing to pick
   from. It takes no number, and its answer goes into the sketch's opening
   sentences. Otherwise the first round follows in the same message, and its
   questions lean on the opening instead of repeating it. The opening is given
   once, and not played back later.

   Beyond the decisions that are asked, best practice is assumed, so the rounds
   hold as few questions as the work allows. Their length follows the work: a
   simple idea needs no round, and a tough refactor or redesign may take twenty
   questions or more. What the work is comes first, and a detail waits only when
   it hangs on it. Among the details, go deepest where a change is hardest to
   undo, with migrations and format changes first. A decision is settled once
   the user takes your proposal or names another option, and is asked again only
   while it is still open. An answer that runs into what the grounding found
   keeps its decision open for one more ask under its old number, with what the
   grounding found in its context, and the answer to that is the user's call.
   When a reply corrects the opening or changes what the work is, look again at
   what it newly touches, keep the answers that still hold, and drop the open
   questions it makes pointless. The rounds are through when no decision that is
   asked stays open, however many cheaper ones remain.

4. Work the build through before the sketch is given, as its builder would:
   every file it touches, every contract in its exact form, the order of the
   work, and how the result will be checked. This is your own thinking, and none
   of it is written to a file or shown beyond what the sketch's form holds. It
   is complete when a fresh agent could build from the sketch and the codebase
   alone, without asking a question or taking a decision that is costly to
   reverse. A decision that turns up here and is asked goes back to the rounds,
   and so does a decision the user took that the build shows does not hold,
   under its old number with what the build showed in its context.

5. Give the sketch for the user to agree to. It opens with two to six sentences
   that say in your own words what the work is for, what it covers and leaves
   out, and the approach it takes, as few as its size allows, under the
   level-two heading `## Sketch: <the work, in a few words and title case>`, and
   goes on under these headings:
   - **Context**: where in the tree the work happens, as [Context](#context)
     defines it.
   - **Contracts**: what other code or data will depend on, as
     [Contracts](#contracts) defines them.
   - **Questions**: what the rounds settled, one line per question behind its
     code-highlighted number, as `` `Q<n>` <what was settled> ``. Left out when
     no round ran.
   - **Assumptions**: the decisions you took yourself that the user might have
     taken differently or would be surprised by, one line each as `` `A<n>`
     <what you assumed> ``, numbered from one with the costly ones first. What
     the work leaves out without the user's say is an assumption when they might
     expect it in. Left out when there is none.

   The sketch names an artifact the user agreed to by its path, and gives in
   words what it settled.

   The sketch ends on this line:

   ```text
   Want me to `implement` this?
   ```

   Every run gives the sketch and waits for the user's word on it, however
   simple the idea. A reply that gives the word with a change is the word, with
   the change worked in, unless it reaches code the grounding did not cover or
   leaves a decision that is asked open. Such a reply, and one without the word
   that changes more than what is cheap to reverse, is taken in: what it newly
   touches is grounded, what the user named is settled, what it leaves open goes
   back to the rounds, and the sketch is given again. Any other reply that
   changes only what is cheap to reverse is the word as well, unless it asks you
   to wait. On the user's word, load the `implement` skill and build the sketch,
   with what the word changed worked in. When the user wants it built elsewhere
   instead, such as in a new worktree, the sketch goes there in full and word
   for word.

## What is asked

A decision is asked when the grounding leaves two or more reasonable options and
it either changes what the work is (its scope, where it ends, its approach) or
is costly to reverse. It changes what the work is when the user would describe
the work differently after it. It is costly to reverse when you can name what
reversing it would take, such as migrating stored data, changing a public
interface or reworking the code built on top of it. A change to stored data or
to a format always is.

Every other decision is yours, and you carry on. That holds for a decision the
request or the codebase already settles, and for one the user hands back.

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

You may also raise what the grounding found worth improving in the code the work
touches: its layout, its maintainability or an architectural decision. Raise it
by the same rules, as a senior developer following best practice would, and
straightforward code wins. One that meets the rules above for what is asked is a
question, and any other is an assumption in the sketch.

A fact is looked up. A fact only the user knows is asked when a decision hangs
on it, as a question without options. Where a question would put a choice to the
user that hangs on something an experiment can find out, such as how a layout
looks, how long something takes or whether an approach works, build a throwaway
prototype first, outside the repository in a scratch copy or folder, or an
artifact when the look is the user's to decide. When it shows only one option
works, that settles it, and the choice is not put to the user. Otherwise what it
showed stands with your recommendation in the question. A prototype is never
committed.

In the interview and the sketch, use the project's own words for things. Where
the user's word is vague, or differs from what the code and docs call it, name
the difference and propose one term. Where a boundary is unclear, take a
concrete case at its edge, such as whether an import merges duplicate rows.
Where the user says how something works and the code disagrees, say so. Each of
these stands in the context of the question it bears on, or is a question when
it meets the rule above, and is an assumption otherwise. None of this is written
to a doc or a glossary.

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

- Past the first message's opening, a round is its questions alone. It opens on
  the first one and ends on the last, and whatever the user needs to know for a
  question stands in that question's context.
- The bold question is the decision itself in as few words as carry it.
- The context is one to six sentences on what exists today, what hangs on the
  answer and how the options trade off.
- The options are lettered lines, so the user can answer `1A, 2B`. There are two
  or more, as many as are reasonable. Each is a full sentence, or a name or a
  format where that says it better.
- `A` is always the option you propose. A plain "yes" takes the proposal on
  every open question.
- A fact only the user knows is a question without options, answered in their
  own words.
- Numbers run on across all rounds.
- A round holds the open decisions that do not depend on another open one, the
  most foundational first. The rest wait for a later round.
- A decision on a contract, such as a data format or a signature, offers at
  least two candidates that differ in structure, each with a short sketch in a
  code block directly under its line. The sketch carries such an option, so its
  line is one short sentence that says what the candidate is. The code block
  holds the format alone, and what explains it goes into the context.
- Where seeing would help more than reading, such as a screen, a layout or a
  flow, the question carries a text sketch, or an artifact through the
  `artifact` skill when the look is the user's to decide. Options that differ in
  how they look each carry their own, or are variants in one artifact.
- What you assumed surfaces in the sketch, as its assumptions, and nowhere
  before.
- A question the user left unanswered, or answered too loosely to build on, is
  asked again in the next round under its old number, in the same form as every
  other question.
- When the user answers with a question of their own, ask the decision again
  under its old number while it is still open. Your answer goes into its
  context, and the alternatives they asked for become new options. Where their
  question hangs on no open decision, answer it on its own.
