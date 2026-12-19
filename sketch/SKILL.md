---
name: sketch
description: Settle a piece of work with the user and sketch its design, ready to be built. Load when the user asks to sketch a piece of work or says "grill me", or wants an idea, feature or design talked through and decided.
---

This skill settles with the user what is to be built and exactly how, before
any of it is built. It ends on a sketch that shows the user what will happen.

## Steps

1. Settle what is to be sketched: what the user said when asking, else what the
   conversation makes plain. When neither settles it, ask the user.

2. Read the code deeply and form your own view, before anything is asked. Trace
   how what the work touches works today and why it is that way, how the project
   solves similar problems, and how it is checked and run. From that, work out
   the smallest change that meets the goal, what a top professional would add,
   and what the user has not mentioned but should care about. For an open
   design, weigh at least two whole shapes, with advice from the `council` skill
   where it is available and the design is large. This is done when nothing you
   would ask could be found by looking, and nothing you would propose is ruled
   out by the code.

3. Ask [what is the user's](#what-is-asked) in [Rounds](#rounds), until you both
   share one understanding of what is built and exactly how. The first message
   opens on one line in your own words, with the user's goal and the smallest
   change that meets it, and the first round follows. When an answer changes
   what is built, read what it newly touches. When nothing needs asking, skip
   the rounds and the opening line.

4. Go through it once more when you think you are done: every file the build
   touches, every contract in its exact form, and how the result is checked.
   What is still open and the user's to decide goes back to the rounds. This is
   done when a fresh agent could build from the sketch and the code alone,
   without having to guess.

5. Give the [Sketch](#sketch) and wait for the user's word, however simple the
   work. A change that leaves something open goes back to the rounds, and the
   sketch is given again. On the word, load the `implement` skill and build the
   sketch, with any change the word brought worked in. When the user wants it
   built elsewhere, such as in a new worktree, the sketch goes there in full.

## What is asked

Ask what is the user's to decide: scope, product, preference, approach,
contracts and stored data, wherever two or more reasonable options are left.
Every other decision is yours, and so is one the user hands back.

- A fact is looked up. One only the user knows is asked without options. Why
  they want the work is never asked.
- What an experiment can settle is prototyped first, outside the repository and
  without opening anything on the user's screen.
- Propose as a good senior developer would: the proven pattern, the right size
  for the job, and the plainer option that is easier to change later. When the
  user's own idea loses to a better one, say so once and propose that. Their
  answer stands.
- Use the project's own words, and say where the user's differ.

## Rounds

A round is one message of questions, written in the reply and not through a
question tool, each in this form:

```text
**Q<n>: <the decision, as a short and plain question>?**
<context>

`A.` <option>
`B.` <option>
```

- A round asks every open question that does not depend on another open one,
  however many that is. What is built comes before how, and stored data and
  formats lead the how. Numbers run on across all rounds.
- The context is one to six sentences: what exists today, what hangs on the
  answer and how the options trade off. Each question can be understood on its
  own.
- The options are every one a senior developer would seriously weigh, never cut
  down to two: a decision with five reasonable answers shows five.
- `A` is always the option you propose. The user can answer `1A, 2B`, and a
  plain "yes" takes every proposal.
- Options for a contract differ in structure, and each shows its format in a
  code block. Where seeing helps more than reading, the question carries a text
  sketch, or an artifact through the `artifact` skill.
- A question that is still open after the reply is asked again under its old
  number, with the answer to whatever the user asked back in its context.

## Sketch

The sketch opens under `## Sketch: <the work, in a few words and title case>`
with two to six sentences on what will happen: what changes and what stays. It
goes on under these headings, and leaves out one that would be empty:

- **Context**: where the work happens, as a tree in a `diff` code block, with
  `+` for added, `-` for removed and `~` for changed in the first column. It
  goes down to the files where that helps, and shows enough of the surroundings
  to place the work.
- **Contracts**: what other code or data will depend on, as code: types and
  functions without bodies, routes, commands, schemas, formats, environment
  variables. Each is a code block with only what changes, under the
  code-highlighted name of its file. Stored data is given in full, with every
  field, type, constraint and default, and with what happens to the data already
  there.
- **Questions**: what the rounds settled, one line each as
  `` `Q<n>` <what was settled> ``.
- **Assumptions**: what you decided that the user might have decided
  differently, one line each as `` `A<n>` <what you assumed> ``, the costly ones
  first. That includes what is left out when the user might expect it in.

It ends on this line:

```text
Want me to `implement` this?
```
