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
one design. Where what is convenient to build and what is good to use pull
apart, take what is good to use.

- A design is for use. For every screen, ask what a user wants to do from there,
  and put those things within reach of where they land. A first screen that only
  presents itself, like a poster, fails a website.
- A design is the kind of thing it is. Ask what is expected here: a website
  reads and navigates as a website, an app as an app, and a game's interface is
  stylised as a part of its game.
- Character comes from the subject: its own colours, materials and type.
  Texture, grain and other strong devices are placed in few spots, subtly and
  for a reason. A real thing people come for, such as food, is shown as a
  photograph.
- Every element earns its place. A control, label or option serves what the user
  came to do, or it goes. A system nobody asked for, such as an order ticket on
  a restaurant's site, stays out.
- Fewer things, finished. Three polished parts are worth more than ten rough
  ones. A part that is shown works, at least in outline, and one that cannot is
  left out.
- A screen has one main action, and the eye finds it first.
- The details are the design: alignment, spacing, feedback on every action, and
  the empty, loading and failed states. Everything that can be clicked has its
  hover, focus and selected state, each fully visible.
- Motion is subtle and answers what the user does, such as a hover or a
  selection. It adds polish and never draws the eye from the task.
- Nothing shifts the layout. A change of state, such as a scrollbar that comes
  and goes, leaves everything else in place.
- Type is chosen for reading first. A face with character is welcome, and one
  that slows the reading of a menu or a paragraph is not.
- Text is readable against what is behind it, in every theme and state, and
  stays clear of the picture beside it.
- Controls that sit together look like one set: the same height, corner radius
  and weight. Items in a list or a sidebar keep a gap between them, so each
  one's hover and selection stands apart.
- A marker that sits on a line, such as a tab's indicator on a border, is drawn
  as a part of that line.
- A warning colour stands on a neutral ground. A destructive action is kept off
  a tinted bar.
- The project's own system comes first. A new colour, size or component needs a
  reason the existing ones cannot serve.
- Words are part of it. Labels are short and in sentence case, a button names
  what it does, and a message says what happened and what to do next. The copy
  speaks as the real business would, without jokes in its labels and with no
  note that it is a demo or made up.

## Kinds

What people expect of the common kinds. Each holds all of what is listed for it.

- A business's website carries what such a business really puts on its site. For
  a restaurant that is the menu, the hours, the place, how to reach it and how
  to order, with photographs of the food. Its footer holds the contact details,
  the social links and the legal pages.
- A landing page may captivate. Clean is its aim, and plain is short of it.
  - Its hero is the centrepiece and gets the most care: a headline of a few
    words in large type, one sentence under it, one main button with a quieter
    second one, and a single crafted visual with room around it.
  - It shows the product as itself, early and plainly: real screens or the real
    object, set into the page, so a visitor knows what it is and does before
    reading far.
  - What the product does is laid out as a showcase, such as a bento grid of
    tiles in unequal sizes, each with one short claim and a piece of the product
    in it.
  - Its sections differ in form and are set apart by generous space: a large
    single showcase, a grid, a customer's story with a picture and figures.
  - Its palette is restrained, a near-monochrome base with one accent, and the
    colour comes from the imagery. Fine lines give it structure where boxes
    would.
  - Its proof is concrete: named customers and real figures.
  - One visual idea drawn from the product runs through it, and its footer is a
    real one.
- An app or a console is worked in for hours. Its navigation and its actions
  carry an icon beside the label, and it answers selection and hover with subtle
  motion. It is shown filled with believable content of the kind it holds, such
  as pictures in a picture library.
- A game's interface belongs to the game's world. It is stylised in the game's
  own art, such as pixels and blocks for a game of blocks, and laid over the
  scene, where a bar across the top and one across the bottom would frame it
  like a web page. It follows the conventions players know, such as a hotbar,
  slots in a grid and bars for health. It is played from the keyboard or a
  controller, so a key is shown small on the thing it triggers. An item's
  details come as a tooltip, feedback appears in one place, and each screen is
  reached one way.

## Tells

These mark a design as machine-made. Each names what to do in its place, and
each holds unless the user asks for the thing itself.

1. A gradient as decoration, on a background, a heading or a button. Use a flat
   colour from the project's palette.
2. Every block in a rounded card with a shadow. Group with spacing and
   alignment, and keep a card for what is one object.
3. Emoji standing in for icons. Use the project's icon set, or no icon.
4. An icon on every heading and list item. Keep an icon where it is recognised
   faster than its word, as on navigation and actions.
5. A centred headline over three equal feature cards. Lay the page out by what
   its content is.
6. Badges, pills and tags on things that have no state to show. Keep them for a
   state that changes.
7. The same generous padding everywhere. Set spacing by how closely things
   belong together.
8. Many type sizes and weights. Hold to a small scale, and let size follow
   importance.
9. Motion that carries no information or pulls at the eye, such as cards that
   lift on hover. Animate a change the user caused, subtly.
10. Glow and glass as decoration. Use a plain surface. Where a surface is
    translucent and content passes under it, it is blurred as well, so what is
    on it stays readable.
11. Copy that could sit on any product's page. Say what this one does, in the
    user's words.
12. Text that explains or narrates the interface, beside a control that is
    already clear or as a caption on what the user can see. Remove it.
13. Sections that all share one structure. Give each the form its content asks
    for.
14. An invented logo or brand mark, and a wordmark in two colours or with a full
    stop after it. Set the name in type, in one colour.
15. A brutalist look, with heavy black borders, hard offset shadows and raw
    blocks, as a shortcut to character. Take the character from the subject.
16. Em dashes in the copy, and centred dots that string labels together, as in a
    name, a dot and a founding year. Write a sentence, or set the parts apart by
    layout.
17. A status chip or a live dot in a hero, an eyebrow or a footer. Show a status
    where the user goes to check it.
18. A border on one side of a rounded box. Border it all round, or not at all.
19. A small line in capitals or in a monospaced face above every heading, most
    of all on a landing page, where it repeats section after section. Keep such
    a line for where it is at home, such as a group's label in an app's sidebar,
    and keep monospace for code, commands and data.
20. A palette of green and gold, or gold and yellow as the accent. Take the
    colours from the subject.
21. Small ornaments beside a label, such as a diamond, a tick or a dot. Leave
    the label alone.
22. A texture or material on every surface, or one rendered as the literal
    thing, such as photographic wood. Keep it to a subtle grain in few places.
23. A drawn or cartoon picture where the real thing is expected, such as a
    sketched burger. Use a photograph.
24. A selected item set in bold beside an icon that stays thin. Fill or thicken
    the icon with it, or mark the selection another way.
25. A focus ring or a hover background cut off by its container. Give it the
    room to show whole.
26. A product shown as a row of cards that read like blog posts. Show the
    product's own screen or object.
