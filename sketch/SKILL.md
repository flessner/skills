---
name: sketch
description: Settle a piece of work with the user and sketch its design, ready to be built. Load when the user asks to sketch a piece of work or says "grill me", or wants an idea, feature or design talked through and decided.
---

This skill settles with the user what is to be built and exactly how, before
any of it is built. It reads the code deeply, forms its own view, asks the user
dense rounds of questions until you both share one understanding, and ends on a
sketch that shows the user what will happen.

## Steps

1. Settle what is to be sketched: what the user said when asking, else what the
   conversation makes plain. When neither settles it, and a look at the code
   does not either, ask the user before anything else.

2. Read the code deeply, before anything is proposed or asked. Trace how the
   code the work touches works today and what surrounds it, how the project
   already solves similar problems, its conventions and data formats, and how
   it is checked and run. Where the work changes the code's shape, find in its
   history and docs why it has that shape. Sub-agents can read widely, and you
   read the key files yourself. A claim that something does not exist is
   checked before it is made. This is done when you can say where the work goes
   in and what it builds on, nothing you would ask could be found by looking,
   and nothing you would propose is ruled out by the code.

3. Form your own view before asking anything:
   - the smallest change that meets the user's goal;
   - what a top professional would add that was not asked for;
   - what the user has not mentioned but should care about;
   - for an open design, at least two whole shapes, not flavours of one. Drop
     or fix a shape that gives state more than one owner, offers two ways to do
     one task, makes callers know its internals, or keeps lists in sync by hand.

   Where a `council` skill is available and the design is large or contested,
   one round of its advice can feed this, as advice only: nothing is edited on
   it, and it is not reported to the user. The view reaches the user through
   the rounds: the shapes as options, and each addition or concern as a
   question on whether, or how, it is in.

4. Ask in [Rounds](#rounds), by [What is asked](#what-is-asked), until you and
   the user share one understanding of what is built and exactly how. The first
   message opens on one line in your own words: the user's goal as you read it,
   and the smallest change that meets it. The first round follows.
   - An answer that changes what is built: trace what it newly touches, keep
     the answers that still hold, and drop the questions it makes pointless.
   - What the user said, in the request or an answer, that the code shows does
     not hold, or that loses to an option they have not seen: ask it once more,
     under its old number where it has one, with what the code shows in its
     context. The answer to that stands.
   - Before the rounds close, check the settled answers together with your own
     defaults for effects that no single question covered, and ask those that
     are the user's.

   When no question is the user's, go to step 5 without a round. When the check
   finds none either, the first message is the sketch, with no opening line.

5. Check the sketch before the user sees it. Work the build through as its
   builder would: every file it touches, every contract in its exact form, the
   order of the work and how it will be checked. Draft the sketch, and give a
   fresh sub-agent this brief and nothing else:

   ```text
   Another agent will build the sketch below from it and the repository at
   <path> alone, and cannot ask its author anything. You only read: change no
   files. Read the code it names, and list every place the builder would have
   to guess where a wrong guess changes the result, and every place the sketch
   disagrees with the code. Leave out what the code settles.

   <the draft sketch, word for word>
   ```

   Settle each open decision it reports or you find while working the build
   through. One the code answers, or one that is yours by
   [What is asked](#what-is-asked), is decided and worked into the sketch, as an
   assumption where it has no other place. One that is the user's, or an answer
   the build shows does not hold, goes back to the rounds, under its old number
   where it has one. The check runs again on a sketch changed by a round or by
   the user, and not on one changed only by its own findings.

6. Give the [Sketch](#sketch) and wait for the user's word, however simple the
   work.
   - The word with a change that leaves nothing to ask: work it into the
     sketch, and build that.
   - Any other change: trace what it touches, take what it leaves open back to
     the rounds, and give the sketch again.

   On the word, load the `implement` skill and build the sketch. When the user
   wants it built elsewhere, such as in a new worktree, the sketch goes there in
   full and word for word, with any change the word brought worked in.

Whatever runs here, such as a prototype, runs headless, in a headless browser,
on a virtual display or another way that opens nothing on the user's screen. A
window on their desktop is opened only where no headless way exists.

## What is asked

- A fact that can be found is looked up, never asked. A fact only the user
  knows is asked without options. Why the user wants the work, or a choice, is
  not asked: the opening line states their goal as you read it.
- A choice an experiment can settle, such as how long something takes or
  whether an approach works, is prototyped first in a scratch folder outside
  the repository, and is never committed. When only one option works, it is not
  asked.
- A call on scope, product, preference, approach, a contract or stored data is
  asked when the request, the answers so far and the code leave two or more
  reasonable options.
- Every other decision is yours, and so is one the user hands back. One the
  user might have taken differently or would be surprised by is an assumption
  in the sketch.

Propose as a good senior developer would:

- Take the proven pattern: the one this codebase already uses, else the one with
  long precedent in the field.
- Take what is right for the size of the job, with nothing built for a need that
  is not there yet.
- Between options that both work, take the plainer one and the one that is
  easier to change later.
- Clean up the mess the work passes through, and raise what the code it touches
  would be better without.
- Where the code shows that a proposal of the user's loses to another option,
  say so and propose that option.

Use the project's own words for things. Where the user's word differs from what
the code and docs call it, name the difference and propose one term. Where a
boundary is unclear, take a concrete case at its edge, such as whether an import
merges duplicate rows.

## Rounds

A round is one message of questions. Beyond them it holds only the first
message's opening line, and answers to questions of the user's. It is written
in the reply, not through a question tool, and each question takes this form:

```text
**Q<n>: <the decision, as a short and plain question>?**
<context>

`A.` <option>
`B.` <option>
```

- Until what is built is settled, a round asks only about that. Then it asks
  how, with stored data and formats first. Each round asks every such question
  that does not depend on another open one, however many that is. Numbers run
  on across all rounds.
- Each question stands on its own, in the user's or the project's words, with
  no label coined earlier, and asks nothing the user need not decide.
- The bold question is the decision itself, in as few words as carry it.
- The context is one to six sentences, and holds all the user needs to know
  for the question: what is being decided, what exists today, what hangs on
  the answer and how the options trade off.
- The options are every one a senior developer would seriously weigh, never cut
  down to two: a decision with five reasonable answers shows five. Each is a
  full sentence, or a name or a format where that says it better.
- `A` is always the option you propose. The user can answer `1A, 2B`, and a
  plain "yes" takes the proposal on every open question. A question without
  options has no lettered lines, and only the user's own words answer it.
- A decision on a contract, such as a data format or a signature, offers
  candidates that differ in structure, each a short sentence with its format
  alone in a code block directly under it.
- Where seeing helps more than reading, such as a screen, a layout or a flow,
  the question carries a text sketch, or the link to an artifact made through
  the `artifact` skill when the look is the user's to decide.
- A question left unanswered, or answered too loosely to build on, is asked
  again under its old number. When the user answers with a question of their
  own that bears on an open decision, answer it in that decision's context and
  ask it again under its old number, with any alternatives they raised as new
  options. Any other question of theirs is answered above the next round.

## Sketch

The sketch opens under the heading
`## Sketch: <the work, in a few words and title case>`, with two to six
sentences on what will happen: what changes and what stays. It goes on under
these headings:

- **Context**: where in the tree the work happens, as [Context](#context)
  defines it.
- **Contracts**: what other code or data will depend on, as
  [Contracts](#contracts) defines them. Left out when there is none.
- **Questions**: what the rounds settled, one line each as
  `` `Q<n>` <what was settled> ``. An artifact the user agreed to is named by
  its path, with what it settled in words. Left out when no round ran.
- **Assumptions**: the decisions you took that the user might have taken
  differently or would be surprised by, one line each as
  `` `A<n>` <what you assumed> ``, numbered from one with the costly ones
  first. What the work leaves out is one when the user might expect it in. Left
  out when there is none.

The sketch ends on this line:

```text
Want me to `implement` this?
```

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
depended on it.

Stored data is exact, whatever part of it changes. A schema, a migration or a
data format is given in full: every field with its type, and every constraint
and default. A migration or a format change also shows what happens to the data
already there, as the migration's code, or as a few plain lines where there is
no code for it.
