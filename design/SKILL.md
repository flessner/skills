---
name: design
description: Design or polish a user interface. Load when the user asks to design, redesign, restyle or polish a screen, page or component, or says an interface looks generic or machine-made.
---

This skill designs a user interface, or polishes one that exists. It works in
the project's own code, holds every choice to the experience of the person using
the interface, and audits the result for the common problems of an interface.

## Steps

1. Settle the request: which screen, page or component is designed, who uses it,
   and what they come to do there. Take it from what the user said when asking,
   else from what the conversation makes plain. When neither settles it, ask the
   user.

2. Ground the design in what exists. Read how the project already looks: its
   colours, type, spacing, components and how similar screens are built. Read
   the content the interface will hold, with real data where there is some. In a
   redesign the look that exists is what gets replaced: read it for its content
   and for what its users do there, and keep of the look only what the user
   wants kept. In a polish the look that exists stays, and the work puts right
   what is wrong within it. A project without a design of its own, or one whose
   design is being replaced, takes its direction from its subject and its users.

3. Name the purpose before any design. Start from the person step 1 names: what
   they come for, and the journey they take to get it, from where they arrive to
   where they are done. Say what kind of thing this is, such as a website, an
   app's screen or a game's interface. Then write down that journey step by
   step, what [Kinds](#kinds) lists for that kind, and for each screen what a
   user wants to do from there and how it moves between its [States](#states).
   The design starts from that list.

4. Design it by the [Principles](#principles), in the project's own code and
   components. This step is for the design alone: make it great for the person
   and the journey that step 3 names.

5. Check the design. Run it headless, in a headless browser or another way that
   opens nothing on the user's screen. A window on their desktop is opened only
   where no headless way exists. Look at each screen in full, from top to
   bottom, at a phone's width and a desktop's where it runs on both, and in
   light and dark where the project has both. Walk the journey from step 3 and
   do each line of the states as a user would, with the pointer and with the
   keyboard, and look at the screen before and after each move. Reach the
   empty, loading and failed states, a slow answer and the longest content by
   stubbing, slowing or seeding what feeds them, and take that out again
   afterwards. Check what you
   saw against the list from step 3, item by item, and fix what falls short.
   Then go through the [Audit](#audit) one by one, from the first to the last:
   check it, try what it tests, fix what it finds, and look again at what the
   fix touched. What the product does stays as it was, apart from a clear bug
   and what an audit item calls for.

6. Tell the user what was designed or changed, in a few sentences, how to look
   at it, and what could not be checked.

## States

A short chart of how a screen moves between its states, written before the
design and driven after it. It covers the main paths and stops there, since a
full model is more than a design needs. Each line is one move:

```text
<state> -- <what the user does, or what happens> --> <state>
```

- A state is what the user sees, in their words, such as "menu open", "item
  selected" or "upload failed". The filled, empty, loading and failed states of
  the content are states as well.
- Every state is reached from the first one, and every state has a way out.

## Principles

Two things are aimed at above all. Immersion: it feels like the real thing of
its kind, made for a real business or product. Cohesion: every part belongs to
one design. Where the project has no look of its own, or its look is being
replaced, the look itself is yours to choose, from the subject.

- The actions a user can take from a screen are clear at a glance. Mostly one
  leads, and it may stand in more than one place, such as a header and a hero.
- Fewer things, finished. A part that is shown works, at least in outline. A
  control, a label or a whole system that nobody asked for stays out.
- Each platform has the interaction its users expect, such as a right click for
  a context menu in a desktop app, a swipe or a long press on a phone, and
  tooltips and a controller in a game. Think of who uses it and with what in
  their hands.
- Everything that can be clicked has a hover, focus and pressed state, and a
  selected one where it applies, with room so none is cut off. Motion is subtle
  and answers what the user does.
- Nothing shifts the layout. A change of state or of content leaves what is
  around it in place.
- A real thing people come for, such as food, a place or a product, is shown as
  a photograph. Where the project has none, search the internet for stock
  photographs that are free to use, and save them into the project.
- The first thing a user sees says what this is at a glance: a few words in
  large type, with one short line under them at most. What it does in detail
  comes further down.
- A typeface that is hard to read is bad UX. Text is readable against what is
  behind it and clear of the picture beside it.
- Controls that sit together look like one set: the same height, corner radius
  and border. A gap keeps the items of a list apart, and an item apart from a
  line beside it.

## Kinds

What people expect of the common kinds:

- A business's website carries what such a business really puts on its site.
- A landing page says what the product is, then leads to a clear call to action
  and social proof. Where the project has no proof of its own, believable proof
  is made up for it. The page shows the product only where seeing it says more
  than words, as it often does for an app or a self-hosted tool, though not on
  every such page. Where it is shown, it is a still picture at a real size, one
  that takes no clicks: a real screen at the proportions of a real screen, or
  the real object, set into the page. A live demo is kept for a product that
  can be tried in seconds, such as a converter or a formatter. Navigation
  within the page scrolls smoothly, unless the device asks for less motion.
- An app or a console is shown filled with real content, or with believable
  content of the kind it holds where there is none yet.
- A game's interface is stylised in the game's own art and sits in its world.

## Audit

The common problems of an interface, each one checked on the running design.
Many of them mark a design as machine-made. Where the fix is not plain, the item
names it. Each holds unless the user asks for the thing itself. A part of the
project's own look that the work keeps, such as a brand's gradient or a game's
art, stands as long as it can still be read and used.

### Layout

1. Every block in a rounded card with a shadow. Group with spacing and
   alignment, and keep a card for what is one object.
2. A stock layout that does not fit what the page is about, such as a centred
   headline over three equal feature cards, a product shown as a row of cards
   that read like blog posts, a screen or a demo shrunk small into a hero, or a
   large picture of a product that words explain better. Lay the page out by
   its content: show the product at a real size where seeing it says more than
   words, and leave the picture out where it does not.
3. Everything on a screen at the same weight, such as several buttons all
   filled in the strongest colour, so the eye has nowhere to land. What matters
   most is the strongest, and the rest steps down from it.
4. Edges that nearly line up, and gaps that say nothing of what belongs
   together. What belongs together shares an edge and sits closer, the same gap
   stands between the same kind of thing, and a heading sits nearer its own text
   than the text above it.
5. A layout that holds only for the content it was drawn with. Try it with the
   longest name, the largest number, no content at all and larger text: nothing
   overlaps, is cut off, spills out or scrolls sideways.
6. Content, a menu, a tooltip or a focused control that runs under a fixed bar,
   a notch or the edge of the screen.
7. A layout that jumps when a state or the content changes, such as a label
   that grows wider in bold, a button that changes size while it works, or a
   picture that pushes the text down as it loads. Keep the room from the start.
8. The same thing named or styled differently across the interface, such as
   buttons and fields of differing height or corner radius, or placed
   differently from one screen to the next.

### Surfaces and colour

9. A gradient, glow or glass as decoration, on a background, a heading or a
   button. Use a flat colour, and keep a translucent surface for where content
   passes under it, such as a fixed bar, blurred so that its text stays
   readable.
10. A brutalist look, with heavy black borders and hard offset shadows, as a
    shortcut to character.
11. A border on one side of a rounded box. Border it all round, or not at all.
12. Colours that clash where one sits on the other, such as a red action on a
    tinted bar. Put a strong colour on a neutral ground.
13. Text or a control too faint against its ground, such as pale grey on white,
    a field's faint border or words over a busy picture. Hold text to a contrast
    of 4.5 to 1, and large text and controls to 3 to 1.
14. Colour as the only sign of a meaning, such as red and green alone for failed
    and passed. Add a word, an icon or a shape.
15. A dark theme that is the light one inverted, with text that glares, shadows
    that no longer show and controls left light. Design it as its own theme.
16. A real thing people come for with no picture of it, or with a drawn or
    cartoon one, such as a sketched burger, and a picture that is broken,
    stretched, blurred or cropped through its subject. Use a photograph: the
    project's own, or a stock one found on the internet.

### Type

17. A small line in capitals or in a monospaced face above every heading. Keep
    it for where it is at home, such as a group's label in a sidebar, and keep
    monospace for code, commands and data.
18. Running text too small to read with ease, in lines too long to follow, or
    with its lines too close. Hold it to 45 to 90 characters a line, at a line
    height near 1.5.
19. Running text that is centred or in capitals. Centre a short title at most,
    and keep capitals for a short label, with its letters spaced a little.
20. A typeface that is hard to read, more than two typefaces besides a
    monospaced one for code, or sizes and weights that differ by too little to
    tell apart. Use few steps, clearly apart.
21. Figures in a column that do not line up, or a changing number that jitters.
    Set them in tabular figures, and align a column of them to the right.

### Words

22. Em dashes in the copy, centred dots that string labels together, and small
    ornaments that carry no meaning beside a label or a tagline, such as a
    diamond, a tick, a dot or a short coloured dash. Write a sentence, or set
    the parts apart by layout.
23. Copy that could sit on any product's page, filler such as lorem ipsum, jokes
    in labels, and a note that the thing is a demo or made up. Say what this one
    does, in the user's words.
24. A first screen that takes reading to understand, such as a paragraph under
    the headline that lists what the product does. Say what it is in a few
    words, with one short line under them at most, and move the rest further
    down.
25. Text that tells the user what they can already see, such as a caption under
    a clear control or a line saying what a section is.
26. An invented logo, an icon beside the wordmark, and a wordmark in two colours
    or with a full stop after it. Use the mark the project has, and where it has
    none, set the name in type, in one colour.
27. A button that does not say what it does, such as "Submit", "OK" or "Yes".
    Name the action, such as "Save address".
28. An error that says only that something went wrong, or says it in the
    system's words. Say what happened and what to do next, beside the place it
    happened, brought into view and kept there until it is put right.

### Icons and controls

29. Emoji in place of icons, or icons from more than one set or at mixed weights
    and sizes. Use one set, or no icon.
30. An icon on every heading and list item, or set in a tinted rounded square
    above each feature. Keep an icon where it is recognised faster than its
    word, and give one that stands alone its name on hover and focus.
31. Badges, pills and status chips on things with no state to show, or in a
    hero, an eyebrow or a footer. Keep them for a state that changes, shown
    where the user checks it.
32. A selected item in bold beside an icon that stays thin. Thicken the icon
    with it, or mark the selection another way.
33. A marker laid on top of a line, such as a tab's indicator over a border.
    Draw it as a part of that line.
34. Something that can be clicked or tapped and does not look it, something that
    looks it and cannot be, or an action that shows only on hover.
35. A button or a link that does nothing, or leads to a screen that is not
    there. Make it work, at least in outline, or leave it out.
36. A target too small for a finger or too close to its neighbour. Give it about
    44 points each way where it is touched.
37. A field labelled only by its placeholder, which is gone once the user types.
    Give it a label that stays.

### Motion and behaviour

38. Motion that carries no information or pulls at the eye, such as sections
    that fade or slide in as they scroll into view, or cards that lift on hover.
    Show a hover by a change of colour or of border.
39. Motion that makes the user wait for it, or that keeps running for someone
    whose device asks for less of it.
40. An action with no answer, where nothing shows between the click and the
    result. Answer at once, show that it is working when it takes time, and keep
    a second click from running it twice.
41. An empty, loading or failed state left blank or bare. An empty one says what
    belongs there and how to start, a loading one shows what is coming, and a
    failed one offers a way to try again.
42. An action that destroys something at one click, with no way back. Ask first,
    or offer to undo it.
43. What the user typed, chose or found lost to a failed submit, a dialog closed
    by accident, a step back or a return to the screen. Keep it, and bring the
    user back to where they were.
44. No sign of where the user is, such as navigation without a selected mark or
    a step without its place in the sequence.
45. A control that is switched off with no word of why. Say beside it what is
    missing, or leave it on and say so when it is used.
46. A dialog, drawer or menu with no plain way out, or one that lets focus or
    scrolling slip behind it. Escape and a click outside close it, asking first
    where work would be lost, and a dialog or a drawer has a visible close as
    well. Focus moves into it, stays there while it is open, and returns to what
    opened it.
47. A hover, focus, pressed or selected mark that is missing or cut off by its
    container.
48. A control the pointer reaches and the keyboard does not, or a focus that
    jumps around the screen out of reading order.
