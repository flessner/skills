---
name: design
description: Design or polish a user interface. Load when the user asks to design, redesign, restyle or polish a screen, page or component, or says an interface looks generic or machine-made.
---

This skill designs the visual side of a user interface, or polishes one that
exists. It works in the project's own code, holds every choice to the experience
of the person using the interface, and cuts what makes a design look
machine-made.

## Steps

1. Settle the request: which screen, page or component is designed, who uses it,
   and what they come to do there. Take it from what the user said when asking,
   else from what the conversation makes plain. When neither settles it, ask the
   user.

2. Ground the design in what exists. Read how the project already looks: its
   colours, type, spacing, components and how similar screens are built. Read
   the content the interface will hold, with real data where there is some. A
   project without a design of its own takes its direction from its subject and
   its users.

3. Name the purpose before any design. Say what kind of thing this is, such as a
   website, an app's screen or a game's interface. Then write down what
   [Kinds](#kinds) lists for that kind, and for each screen what a user wants to
   do from there and how it moves between its [States](#states). Pick the visual
   language that fits the subject. The design starts from that list.

4. Design it by the [Principles](#principles), in the project's own components
   and styles, and clear of the [Tells](#tells) from the start.

5. Run it and look, in a headless browser or another headless way where there is
   one, which is preferred and leaves the user's desktop undisturbed. Look at
   each screen in full, from top to bottom, at a phone's width and a desktop's,
   and in light and dark where the project has both. Then do each line of the
   states from step 3 as a user would, with the pointer and with the keyboard,
   and look at the screen before and after it.

6. Check what you saw against the list from step 3, item by item. Then go
   through the [Tells](#tells) one group at a time, fix each one found, and look
   again. Behaviour stays as it was, unless a fix is for a clear bug.

7. Tell the user what was designed or changed and which tells were fixed, in a
   few sentences, and how to look at it.

## States

A short chart of how a screen moves between its states, written before the
design and driven after it. It covers the main paths and stops there, since a
full model is more than a design needs. Each line is one move:

```text
<state> -- <what the user does> --> <state>
```

- A state is what the user sees, in their words, such as "menu open", "item
  selected" or "upload failed". The filled, empty, loading and failed states of
  the content are states as well.
- Every state is reached from the first one, and every state has a way out.
- When a line is driven, what is around the change stays in place, the action
  gets its feedback, and the hover, focus and selected marks show whole.

## Principles

Two things are aimed at above all. Immersion: it feels like the real thing of
its kind, made for a real business or product. Cohesion: every part belongs to
one design. The look itself is yours to choose, from the subject.

- A screen has one main action, the thing most users come to do. The eye finds
  it first, and it takes the fewest steps.
- Fewer things, finished. A part that is shown works, at least in outline. A
  control, a label or a whole system that nobody asked for stays out.
- Each platform has the interaction its users expect, such as a right click for
  a context menu in a desktop app, a swipe or a long press on a phone, and
  tooltips and a controller in a game. Think of who uses it and with what in
  their hands.
- Strong devices, such as a texture or an accent colour, stay rare: one or two
  places, each for a reason.
- The details are the design: alignment, spacing, and a hover, focus and
  selected state on everything that can be clicked, with room so none is cut
  off. Motion is subtle and answers what the user does.
- Nothing shifts the layout. A change of state or of content leaves what is
  around it in place.
- Type is chosen for reading first, and text is readable against what is behind
  it and clear of the picture beside it.
- Controls that sit together look like one set: the same height, corner radius
  and weight, with a gap between the items of a list.
- The project's own system comes first. A new colour, size or component needs a
  reason the existing ones cannot serve.
- The words are short, in sentence case, and speak as the real business or
  product would.

## Kinds

What people expect of the common kinds:

- A business's website carries what such a business really puts on its site. For
  a restaurant that is the menu, the hours, the place, how to reach it and how
  to order, by a link or a phone number, with photographs of the food.
- A landing page shows the product as itself, early and plainly, with real
  screens or the real object set into the page. Its hero is the centrepiece: a
  few words in large type, one sentence, one main button and one crafted visual.
  A hero that only presents itself, like a poster, fails it. A clear call to
  action and social proof follow.
- Both have a footer with the contact details, the social links and the legal
  pages.
- An app or a console is shown filled with believable content of the kind it
  holds. Its navigation, and the actions used often, carry an icon beside the
  label.
- A game's interface is stylised in the game's own art and sits in its world.

## Tells

These mark a design as machine-made. Some name what to do in their place, and
the rest are simply not done. Each holds unless the user asks for the thing
itself.

### Layout and motion

1. Every block in a rounded card with a shadow. Group with spacing and
   alignment, and keep a card for what is one object.
2. A centred headline over three equal feature cards, and a product shown as a
   row of cards that read like blog posts. Lay the page out by its content, and
   show the product's own screen or object.
3. The same generous padding everywhere, and sections that all share one
   structure. Set spacing and form by the content.
4. Sections that fade or slide in as they scroll into view.
5. Motion that carries no information or pulls at the eye, such as cards that
   lift on hover.

### Surfaces and colour

6. A gradient as decoration, on a background, a heading or a button. Use a flat
   colour.
7. Glow and glass as decoration. Where a surface must be translucent, blur what
   passes under it.
8. A brutalist look, with heavy black borders and hard offset shadows, as a
   shortcut to character.
9. A border on one side of a rounded box. Border it all round, or not at all.
10. A texture on every surface, or a material rendered as the literal thing,
    such as photographic wood.
11. Colours that clash where one sits on the other, such as a red action on a
    tinted bar. Put a strong colour on a neutral ground.
12. A drawn or cartoon picture where the real thing is expected, such as a
    sketched burger. Use a photograph.

### Type and words

13. Many type sizes and weights. Hold to a small scale.
14. A small line in capitals or in a monospaced face above every heading. Keep
    it for where it is at home, such as a group's label in a sidebar, and keep
    monospace for code, commands and data.
15. Em dashes in the copy, and centred dots that string labels together. Write a
    sentence, or set the parts apart by layout.
16. Small ornaments beside a label or a tagline, such as a diamond, a tick, a
    dot or a short coloured dash.
17. Copy that could sit on any product's page, jokes in labels, and a note that
    the thing is a demo or made up. Say what this one does, in the user's words.
18. Text that tells the user what they can already see, such as a caption under
    a clear control or a line saying what a section is.
19. An invented logo, an icon beside the wordmark, and a wordmark in two colours
    or with a full stop after it. Set the name in type, in one colour.

### Icons and controls

20. Emoji standing in for icons. Use an icon set, or no icon.
21. An icon on every heading and list item, or set in a tinted rounded square
    above each feature. Keep an icon where it is recognised faster than its
    word.
22. Badges, pills and status chips on things with no state to show, or in a
    hero, an eyebrow or a footer. Keep them for a state that changes, shown
    where the user checks it.
23. A selected item in bold beside an icon that stays thin. Thicken the icon
    with it, or mark the selection another way.
24. A marker laid on top of a line, such as a tab's indicator over a border.
    Draw it as a part of that line.
