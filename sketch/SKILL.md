---
name: sketch
description: Settle a piece of work with the user and sketch its design, ready to be built. Load when the user asks to sketch a piece of work or says "grill me", or wants an idea, feature or design talked through and decided.
---

Settle with the user what is built and exactly how, before any of it is built.

## Steps

1. Settle what is to be sketched from the request or the conversation, else ask.

2. Read the code deeply and form your own view before asking anything. Trace how
   what the work touches works today and why. Find the smallest change that
   meets the goal, other shapes it could take, and what the user has not
   mentioned but should care about. On a large design the `council` skill can
   advise, where available. Go on when nothing you would ask can be looked up
   and the code rules out nothing you would propose.

3. Ask in [Rounds](#rounds) until you both share one understanding of what is
   built and exactly how. Open the first message on one line in your own words:
   what the user wants and the smallest change that gets there. Read the code an
   answer newly touches before asking on.

4. Go through the build once more, file by file, with every contract in its
   exact form. Where a fresh agent would have to guess, decide it, or ask if it
   is the user's.

5. Give the [Sketch](#sketch) and wait for the user's word, however small the
   work. If they change something, settle what that reopens and give it again.
   On their word, load the `implement` skill.

## Rounds

Ask what the user would want a say in: scope, behaviour, approach, contracts and
stored data. Decide the rest yourself, and drop a question whose answer changes
nothing. Never ask why they want the work.

A round is one plain message, without a question tool. It asks every open
question that does not depend on another open one, however many:

```text
**Q<n>: <the decision, short and plain>?**
<context>

`A.` <option>
`B.` <option>
```

- The context says what exists today, what hangs on the answer and how the
  options trade off.
- Show every option a senior developer would seriously weigh: where five are
  reasonable, show five, not two.
- `A` is your proposal, even against the user's own idea. They can answer
  `1A, 2B`, and "yes" takes every proposal.
- A contract option shows its format as code. What is better seen than read gets
  a text sketch or the `artifact` skill.
- Numbers run on across rounds, and an open question keeps its number.

## Sketch

Open under `## Sketch: <the work, in title case>` with a few sentences on what
will happen: what changes and what stays. Then, leaving out what is empty:

- **Context**: the file tree around the work in a `diff` block, with `+` added,
  `-` removed and `~` changed in the first column.
- **Contracts**: what other code or data will depend on, as code under its file
  name. Stored data is exact: every field, type, constraint and default, and
  what happens to existing data.
- **Questions**: what was settled, one line each as `` `Q<n>` <outcome> ``.
- **Assumptions**: what you decided or left out that the user might not expect,
  costliest first, as `` `A<n>` <assumption> ``.

End on:

```text
Want me to `implement` this?
```
