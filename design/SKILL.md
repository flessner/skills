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
   website, an app's screen or a game's interface, and what people expect of
   that kind, with [Kinds](#kinds) for the common ones. Then list, for each
   screen, what a user wants to do from there. The design starts from those
   lists.

4. Design it by the [Principles](#principles), in the project's own components
   and styles.

5. Run it and look, at a phone's width and a desktop's, in light and dark where
   the project has both, and in every state it has: filled, empty, loading and
   failed. Leave the user's desktop undisturbed where there is an easy way to,
   such as a headless browser.

6. Check what you saw against the purpose from step 3: can a user do each thing
   they came for from where they land, does it look and behave as its kind is
   expected to, and does it hold everything [Kinds](#kinds) lists for its kind?
   Then go through the [Tells](#tells), fix each one found, and look again.
   Behaviour stays as it was, unless a fix is for a clear bug.

7. Tell the user what was designed or changed, in a few sentences, and how to
   look at it.

## Principles

Two things are aimed at above all. Immersion: it feels like the real thing of
its kind, made for a real business or product. Cohesion: every part belongs to
one design. The look itself is yours to choose, from the subject.

- A design is for use. For every screen, ask what a user wants to do from there,
  and put those things within reach of where they land. A first screen that only
  presents itself, like a poster, fails a website.
- A design is the kind of thing it is. Ask what is expected here: a website
  reads and navigates as a website, an app as an app, and a game's interface as
  a part of its game.
- Every element earns its place. A control, a label or a whole system that
  nobody asked for stays out.
- Fewer things, finished. A part that is shown works, at least in outline, and
  one that cannot is left out.
- Strong devices are used in few places and for a reason: texture, tilted text,
  a monospaced line, an accent colour.
- The details are the design: alignment, spacing, and a hover, focus and
  selected state on everything that can be clicked, each fully visible. Motion
  is subtle and answers what the user does.
- Nothing shifts the layout. A change of state or of content leaves everything
  around it in place and at its size.
- Type is chosen for reading first, and text is readable against what is behind
  it and clear of the picture beside it.
- Things that sit together look like one set: the same height, corner radius and
  weight, with a gap between the items of a list.
- The project's own system comes first. A new colour, size or component needs a
  reason the existing ones cannot serve.
- The words are short, in sentence case, and speak as the real business or
  product would.

## Kinds

What people expect of the common kinds, checked in step 6:

- A business's website carries what such a business really puts on its site. For
  a restaurant that is the menu, the hours, the place, how to reach it and how
  to order, with photographs of the food. Its footer holds the contact details,
  the social links and the legal pages.
- A landing page shows the product as itself, early and plainly, with real
  screens or the real object set into the page. Its hero is the centrepiece: a
  few words in large type, one sentence, one main button and one crafted visual.
  A showcase of what the product does, such as a bento grid of unequal tiles,
  concrete proof and a real footer follow. Clean is its aim, and plain is short
  of it.
- An app or a console is shown filled with believable content of the kind it
  holds. Its navigation and actions carry an icon beside the label.
- A game's interface is stylised in the game's own art and sits in its world. A
  key is shown small on the thing it triggers, and an item's details come as a
  tooltip.

## Tells

These mark a design as machine-made. Each names what to do in its place, and
each holds unless the user asks for the thing itself.

1. A gradient as decoration, on a background, a heading or a button. Use a flat
   colour.
2. Every block in a rounded card with a shadow. Group with spacing and
   alignment, and keep a card for what is one object.
3. Emoji standing in for icons. Use an icon set, or no icon.
4. An icon on every heading and list item. Keep an icon where it is recognised
   faster than its word.
5. A centred headline over three equal feature cards. Lay the page out by what
   its content is.
6. Badges, pills and status chips on things with no state to show, or in a hero,
   an eyebrow or a footer. Keep them for a state that changes, shown where the
   user checks it.
7. The same generous padding everywhere, and sections that all share one
   structure. Set spacing and form by the content.
8. Many type sizes and weights. Hold to a small scale.
9. Motion that carries no information or pulls at the eye, such as cards that
   lift on hover.
10. Glow and glass as decoration. A translucent surface that content passes
    under is blurred as well, so what is on it stays readable.
11. Copy that could sit on any product's page, jokes in labels, and a note that
    the thing is a demo or made up. Say what this one does, in the user's words.
12. Text that explains or narrates the interface. Remove it.
13. An invented logo, an icon beside the wordmark, and a wordmark in two colours
    or with a full stop after it. Set the name in type, in one colour.
14. A brutalist look, with heavy black borders and hard offset shadows, as a
    shortcut to character.
15. Em dashes in the copy, and centred dots that string labels together. Write a
    sentence, or set the parts apart by layout.
16. A border on one side of a rounded box. Border it all round, or not at all.
17. A small line in capitals or in a monospaced face above every heading. Keep
    it for where it is at home, such as a group's label in a sidebar, and keep
    monospace for code, commands and data.
18. Small ornaments beside a label or a tagline, such as a diamond, a tick, a
    dot or a short coloured dash.
19. A texture on every surface, or a material rendered as the literal thing,
    such as photographic wood.
20. A drawn or cartoon picture where the real thing is expected, such as a
    sketched burger. Use a photograph.
21. A selected item in bold beside an icon that stays thin. Thicken the icon
    with it, or mark the selection another way.
22. A marker laid on top of a line, such as a tab's indicator over a border.
    Draw it as a part of that line.
23. A warning colour on a tinted bar. Put a destructive action on a neutral
    ground.
24. A product shown as a row of cards that read like blog posts. Show its own
    screen or object.
