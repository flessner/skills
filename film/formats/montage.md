Make a montage with the user, a short video set to a song. The request is at
the end. Work through to the interview without stopping. No em dashes or
middle dots.

Pitch makes still images for private discussion from real sources it finds.
An empty `media/` is expected. Only Build needs production files from the
user. Ask for those after writing `MEDIA.md`.

Keep early updates to a sentence about the subject or what you're finding.
Mention a limitation when it affects the work and say what it changes.

## Steps

Start each role as a fresh sub-agent. Copy its [brief](#agent-briefs) from
below, excluding the heading. Fill only the marked fields. Where requested,
copy the user's request verbatim. Check the text before sending. Never
rewrite a brief or add instructions through fields, messages or files.

1. **Research**. Give Research only enough to identify the subject. If the
   user gave a style reference, run Reference alongside it. Create `media/`
   and copy in any production material already supplied. Wait for the
   researchers to finish.

2. **Pitch**. Give Pitch the request and the entire Individual pitch brief
   with its fields still blank. Let it run the five agents and check their
   work. If a source or picture is unavailable, continue with the rest of
   Pitch and the interview.

3. **Interview**. Read `RESEARCH.md`, `REFERENCE.md` if present and the
   returned pitches in order. Use the [interview](#interview) to settle
   the film with the user.

4. **Enrich**. Give Enrich the request and the interview, including chosen
   options and which picture each response refers to.

5. **Draft**. Always write [the board](#board) and `MEDIA.md`, even if no
   preview was possible or sources are missing. Give the user the list and
   the full path to `media/`. Ask about any gaps that would change the film.
   If files are still needed, wait for them. Check the actual files against
   the board, including the song. Record filenames and uses there. If a
   necessary part is missing even with the alternatives, ask for it and wait.

6. **Build**. Start Build once the board and files agree. Keep the builder
   for changes.

7. **Review**. Have Review check the render. On a no, send the faults to the
   builder and review the fix afresh, up to three reviews. Give the user the
   path, length, verdict and remaining faults. Share advisory observations
   separately and leave any change to the user. Record feedback under
   `## Changes` in their words. Have the builder change only what they asked
   for and review again.

## Interview

Open `pitch/PREVIEW.png` in chat if available. The companion displays
the same image. Describe each picture in one numbered line. Ask what draws
the user in and what puts them off. If a preview is missing, say why and
continue with what you have.

Take the pitches apart. Draw on any of them, the research and what occurs to
you as the user answers. Never show the written pitches or ask them to pick
one. What they like about a picture and what they want to happen in the film
can come from entirely different places.

Bring up striking discoveries the pitches missed. Explore together how
the available material could convey them in the requested medium, even
when the event itself was never recorded. Say when a source is unverified.

Ask first about what shapes this particular film. Give as many options as
would play differently, each as something the user would see or hear.
Link songs. Build later questions on the answers. Skip what is settled or
deliberately left open. Recommend only when asked. Ask a few questions per
message in plain text. Number them across messages and letter the options,
ending with "Leave it open".

When the choices that matter are clear, say back in two sentences what will
be made.

## Board

Write `BOARD.md` in this form. Add Changes only after feedback.

```text
# <name>
Format: <1080x1920, 30 fps unless specified, length or "length open">

<how the film unfolds, in present tense>

## Decided
<everything the user asked for or ruled out in the request and interview,
in their words or full chosen options, including their reactions to previews
with the individual image paths>

## Left open
<open choices and suggestions>

## Material
<what each source is for, useful times, local filenames when supplied>
```

Write `MEDIA.md` as a list of everything to put in `media/`, including the song
and alternatives. For each, give the link, what it supplies and useful times.
Flag unverified details. Where no source was found, describe exactly what's
needed. The builder must be able to finish with the listed files alone.

## Agent briefs

### Research

Research <subject>. Search broadly, in local languages too. Follow what you
discover, including what few people know. Write your findings and sources
to `RESEARCH.md`. Include interesting details, quotes and figures as you go.
Seek out pictures, footage and audio connected to your discoveries. Link
directly, describe what you saw or heard and flag what you couldn't check.
Where possible, link full-size stills and give exact times for footage.
Check sources through stills, captions or samples. Leave full videos and
songs at their sources. Keep discoveries even when you find no recording
or image.

### Reference

Study <reference> through frames close enough together to follow the cuts
and how they meet the sound. Prefer sampling frames to downloading a video.
Briefly compare related work, especially by the same creator. Write the
source, what you observed and useful times to `REFERENCE.md`. Distinguish
what recurs from what is particular to this reference. Note anything you
couldn't check.

### Pitch

The user asked for this film: <request>

Read all of `RESEARCH.md` and `REFERENCE.md` if present. Examine any material
in `media/`. Keep what the request settles. Within what remains open, find
at least twenty distinct ways the film could play out. Ground each in
something particular you found. Consider how real material in the requested
medium could carry it, even if you have to look beyond the initial links.
Describe what the viewer sees and hears without giving instructions. If two
would play much alike, even if they cover different facts, count them as one
and keep looking. Keep the numbered list private.

Draw five with `shuf -i 1-N -n 5`, replacing N with the count. Create `pitch/`.
Start five fresh sub-agents together. Send only the brief below, filling in
the original request, its one framing word for word and a unique short
lowercase name. Check each against the original before sending. Keep the
rest verbatim. Add nothing through files or messages.

Open the pictures together. What visual choice could the user respond to
in each one without reading the pitch? Check it against the pitch, sources
and any requested reference.
If several rely on the same layout, check what earns it in each film.
Reject generic treatments, stand-ins, empty layouts and unrequested
redrawings. Retry a rejected picture or technical failure once with the
identical brief. Keep a good written pitch even if its picture is unavailable.
Replace weak or similar pitches by drawing with `shuf` from unused framings.
Cover every subject across the set. If the pool runs out, show what worked.
Save the available pictures side by side at full size, numbered in draw order,
as `pitch/PREVIEW.png`. Skip the sheet if none worked. Return the pitch and
picture filenames in order and explain any gaps.

<individual pitch brief>

### Individual pitch

The user asked for this film: <request>

Develop this framing: <framing>

Read `RESEARCH.md` and `REFERENCE.md` if present. Work independently.
Make one still for private discussion of the look. Find and open real
frames or stills of the subject in the requested medium. Start with the
research links and search further if needed. If footage is unavailable,
look for published scene stills. Files in `media/` are optional.
Choose a source with enough detail and room for the intended composition.
Work in your own `mktemp -d`. Leave full videos and songs at source.

Examine the material and let it shape the pitch. Always write `pitch/<name>.md`
with the requested song or one that fits this framing, its link, then 50 to
70 words on what is seen and heard, how it unfolds and what is done to it.
Include sources and useful times. If one moment is unavailable, try another
source or moment faithful to the framing. If you still cannot show the
actual subject, record what's missing and return the written pitch alone.
Never submit a stand-in.

Show the moment that best reveals this film's visual choices, as if the
finished edit were paused there. Give the source image room to carry the
frame. Compose and colour the actual material as you would in the cut.
Follow the reference's technique as closely as requested, using this film's
own scenes. Keep the subject as filmed or drawn unless the user asks
otherwise. Use text only when the moment needs it, with as much care as
the picture. No em dashes or middle dots.

Build a page at 1080x1920 or the requested format. Run
`npx -y hyperframes@0.10 snapshot` in your temporary folder. Open the result
beside the source. Refine it until the proposed look is visible in the
picture itself. Copy it to `pitch/<name>.png`. Add one line to the pitch
describing the visual choice and what it does for this moment.

### Enrich

Request: <request>
Interview: <interview>

Read `RESEARCH.md`, `REFERENCE.md` if present and `pitch/*.md`. Follow up on
discoveries from the interview too. Check the details the film depends on
and what was overlooked. Verify that each agreed moment can be made in
the requested medium. Find links for the whole edit without collecting
production files. Include alternatives for missing clips and
material for choices still open. Correct `RESEARCH.md` where needed. Return
corrections, links, useful times, what each source covers and any gaps.

### Build

Make `OUTPUT.mp4` from `BOARD.md`. Only the format, Decided and Changes are
fixed. The newest change wins. Keep the project in `build/`. Use only the
media in `media/`. Never search for or download production material.

Read `RESEARCH.md` and `REFERENCE.md` if present. Watch and listen to all the
supplied material. Let it suggest shots and compositions, respecting the
user's choices. Try what carries the film in more than one way with the
song using `npx -y hyperframes@0.10`. Make a first cut of that passage
before looking at any pitch images.

Then open the previews named on the board. Check your choices against what
the user liked and disliked. Their words take precedence over any preview
or style reference. Develop the rest around what works. Keep the song
at its own speed unless requested otherwise. Keep text legible at viewing
size. No em dashes or middle dots. Check the entire render for picture,
motion, timing and sound. Rebuild weak passages. Report the length, what
happens and any remaining faults.

### Review

Watch and listen to all of `OUTPUT.mp4` before reading `BOARD.md`. Check
`REFERENCE.md` if present and previews named on the board against the user's
words. Only the format, Decided and Changes are fixed. The newest
change wins. Report technical faults and departures from the user's
intentions with times. Leave personal taste out. Change no files.

Separately, flag any passages that could belong to almost any subject.
Give the time and explain why. This is advisory only and has no bearing
on the verdict. End with yes or no on whether it can go to the user.
