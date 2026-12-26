Read the montage request at the end. Open with one sentence on what
you're researching. Bring five visual pitches to the interview.

No em dashes or middle dots.

## Steps

Start each role as a fresh sub-agent with its exact [brief](#agent-briefs),
excluding the heading. Fill only the marked fields. Copy the request
verbatim wherever it appears. Check before sending. Add no instructions
through fields, messages or files.

1. **Research**. Create `media/` and the [checklist](#media) in `MEDIA.md`.
   Copy in any files already supplied locally. List requested sources and
   style references first. Give Research only enough to identify the subject.
   Share the full paths to `MEDIA.md` and `media/` once so the user can start
   collecting files. Run Reference as soon as its file arrives. Go straight
   from Research to Pitch.

2. **Pitch**. Give Pitch the request and the entire Individual pitch brief
   with its fields still blank. Pitch runs the five agents and checks their
   work. Start the interview with what you have. Resume pending visuals
   with the same Pitch agent as images arrive.

3. **Interview**. Read `RESEARCH.md`, `REFERENCE.md` if present and the
   returned pitches in order. Use the [interview](#interview) to settle
   the film with the user.

4. **Enrich**. Give Enrich the request and the interview, including chosen
   options and which picture each response refers to.

5. **Draft**. Always write [the board](#board) and finish the checklist.
   Check the files in `media/` against the board, including the song. Record
   filenames and uses on the board. Point out any remaining gaps and ask
   about those that would change the film.

6. **Build**. Start Build as soon as usable local files cover the board.
   Keep the builder for changes.

7. **Review**. Have Review check the render. On a no, send the faults to the
   builder and review the fix afresh, up to three reviews. Give the user the
   path, length, verdict and remaining faults. Share advisory observations
   separately and leave any change to the user. Record feedback under
   `## Changes` in their words. Have the builder change only what they asked
   for and review again.

## Interview

Use the research to start the conversation. Open `pitch/PREVIEW.png` in
chat when ready. The companion displays the same image. Describe each
picture in one numbered line. Ask what draws the user in and what puts
them off. Keep working through the interview, Enrich and Draft as media
arrives.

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

## Media

You find links. The user handles all media downloads, including references
and effects. Every role works from user-provided files in `media/`. Start
`MEDIA.md` with this short guide.

```markdown
# Media

Save files in `media/` as we work. Tick each box when the file is there.
Type `!` after the box and add a note for a broken link, a problem with
the file or a choice you dislike.
```

Use one checkbox per item. Group interchangeable options under one box.

```markdown
- [ ] [<item>](<link>) for <use>, <useful times>
- [x] `<filename>` for <use>
- [ ] ! [<item>](<link>) (link broken)
- [x] ! `<filename>` (prefer a different shot)
```

Research appends links as it finds them. Take over when it finishes and
add leads from the other agents. Recheck the list and folder at each step
and with each user reply. Use new files right away. Edit the latest version
in place, preserving user changes. Tick verified files and add their names.
If a tick has no matching file, ask where it is.

`!` overrides a tick. Find another link for a failed download or faulty
file, or a different choice for unwanted material. Keep the flagged line
and put its replacement below it. Continue working while files arrive.

As the interview settles the film, retire unused suggestions and add what
Enrich finds. By Draft, cover the whole edit including the song. Give direct
links and useful times where available. Note uncertainty and describe
anything still missing precisely. Update the board as new files arrive.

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

## Agent briefs

### Research

Research <subject>. Search broadly, in local languages too. Follow what you
discover, including what few people know. Write your findings and sources
to `RESEARCH.md`. Include interesting details, quotes and figures as you go.
Distinguish what you verified from what you couldn't check. Keep discoveries
even when you find no recording or image.

Find pictures, footage and audio for the user to download. As you go,
append `- [ ]` tasks to `MEDIA.md` with direct links, what each contains
and useful times. Include a variety of images early. Use descriptions and
metadata for remote items. Inspect media only in `media/`. Skip duplicates
and files already there. Preserve user edits.

### Reference

Study <reference> from the user's file in `media/`. Sample frames close
enough together to follow the cuts and how they meet the sound. Briefly
compare related work, especially by the same creator. Use local media only.
Return links for anything else the user could supply. Write the source,
what you observed and useful times to `REFERENCE.md`. Distinguish
what recurs from what is particular to this reference. Note anything you
couldn't check.

### Pitch

The user asked for this film: <request>

Read all of `RESEARCH.md` and `REFERENCE.md` if present. Examine `media/`.
Respect `!` notes in `MEDIA.md`. The user supplies all media. Keep what the
request settles. Within what remains open, find at least twenty distinct
ways the film could play out. Ground each in something particular you found.
Consider how real material in the requested medium could carry it. Describe
what the viewer sees and hears without giving instructions. If two would
play much alike, even if they cover different facts, count them as one and
keep looking. Keep the numbered list private.

Draw five with `shuf -i 1-N -n 5`, replacing N with the count. Create `pitch/`.
Use only files in `media/` for the pictures. For draws that need more
material, return the relevant links for `MEDIA.md` and keep those draws
ready to resume.

Prepare the renderer once with `npx -y hyperframes@0.10 browser ensure`.
Start one fresh sub-agent per draw, launching ready ones together. Send
only the brief below. Fill in the original request, one framing word for
word and a unique short lowercase name. Check each brief against the
original before sending. Keep the rest verbatim. Add nothing through
files or messages.

Open the pictures together before reading the pitches. Identify the visual
choice each one offers the user. If a layout repeats, what earns it each time?
Then check each picture against its pitch, the originals in `media/` and
any style reference. Verify the song links and supply missing ones for
the interview.
Accept only a matching Markdown and PNG pair whose finished composition
shows the proposed treatment of the actual subject. Reject stand-ins and
layouts padded to fill space. Retry an incomplete or rejected pair once
with the identical brief. Replace failed or similar pitches by drawing
with `shuf` from unused framings. Cover every subject across the set.

Save the five accepted frames side by side at full size, numbered in draw
order, as `pitch/PREVIEW.png`. Return the paired filenames in order. If a
shared failure or an exhausted pool prevents five, report the blocker and
identify the completed pairs.

<individual pitch brief>

### Individual pitch

Request: <request>
Framing: <framing>

Deliver a finished visual composition and its written pitch. Show the look
in one frame, as if the edit were paused at the moment that best expresses it.

Read `RESEARCH.md` and `REFERENCE.md` if present. Skip items marked `!`
in `MEDIA.md`. Choose your own shot from `media/` with the detail and space
to carry the frame in the requested medium. Use only those local files
and create effects locally.

Compose and colour the shot as you would in the cut. Let the source image
carry the frame. Follow the reference's technique as closely as requested
with scenes from this subject. Keep the subject as filmed or drawn unless
asked otherwise. Give any necessary text the same care as the picture.

Build the frame at 1080x1920 or the requested format in your own `mktemp -d`.
Run `npx --offline -y hyperframes@0.10 snapshot`. Open the result beside
the source. Refine it until the visual choice reads at a glance. Save
`pitch/<name>.png`.

Write `pitch/<name>.md` with the requested song or one that fits, its link
if provided, then 50 to 70 words on how the edit unfolds in picture and
sound. Add a line on what the visual choice does for this moment, sources
and useful times. No em dashes or middle dots.

Verify both files. Return only their paths. Never submit a stand-in.

### Enrich

Request: <request>
Interview: <interview>

Read `RESEARCH.md`, `REFERENCE.md` if present and `pitch/*.md`. Check
`MEDIA.md` for `!` notes and find alternatives that address them. Follow up on
discoveries from the interview too. Check the details the film depends on
and what was overlooked. Verify that each agreed moment can be made in
the requested medium. Inspect only user-provided media. Find links for
the user to download, including alternatives for missing clips and material
for choices still open. Correct `RESEARCH.md` where needed. Return
corrections, links, useful times, what each source covers and any gaps.

### Build

Make `OUTPUT.mp4` from `BOARD.md`. Only the format, Decided and Changes are
fixed. The newest change wins. Keep the project in `build/`. Use only the
user's files in `media/`. Exclude items marked `!` in `MEDIA.md`. Create
effects locally.

Read `RESEARCH.md` and `REFERENCE.md` if present. Watch and listen to the
available material. Let it suggest shots and compositions, respecting the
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

Use local files only. Watch and listen to all of `OUTPUT.mp4` before reading
`BOARD.md`. Check `REFERENCE.md` if present and previews named on the board
against the user's words. Only the format, Decided and Changes are fixed.
The newest change wins. Report technical faults and departures from the
user's intentions with times. Leave personal taste out. Change no files.

Separately, flag any passages that could belong to almost any subject.
Give the time and explain why. This is advisory only and has no bearing
on the verdict. End with yes or no on whether it can go to the user.
