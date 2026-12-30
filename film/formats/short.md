Make a short film. Read the request below. Introduce your research in
one sentence. Let the subject and request suggest the form. A montage
is one possibility. The film can work without music.

No em dashes or middle dots.

## Steps

Follow the [working rules](#working-rules). Give each fresh sub-agent
those rules followed by its exact [brief](#agent-briefs), without headings.
Fill only marked fields. Copy requests verbatim. Check before sending.
Add no instructions through fields, files or messages.

1. **Research**. Create `media/` and [the checklist](#media) in `MEDIA.md`.
   Request only missing style references. Start Research with just the
   subject. Run Reference in parallel as references become available.

2. **Pitch**. Wait for Research to finish and every requested reference
   to be analysed or marked `[!]`. Give Pitch the request and the complete
   unfilled Individual pitch brief. Resume pending pitches with Pitch.

3. **Interview**. Wait for all six finished visual pitches. Read
   `RESEARCH.md`, `REFERENCE.md` if present and the pitches in order.
   [Interview](#interview) the user.

4. **Enrich**. Pass the request and interview, including chosen options,
   picture reactions and accepted pitch paths.

5. **Draft**. Wait until requests for agreed media are resolved.
   Ask about gaps that change the film.
   Where the builder would have to guess at the user's intent, ask.
   Write [the board](#board).

6. **Build**. Start when all required sources are ready locally.
   Keep the builder for changes.

7. **Review**. Send faults back to Build and review fixes afresh, up to
   three reviews. Link each deliverable in `output/`. Report durations
   where applicable, verdict and faults. Share advisory observations
   separately. Record user feedback verbatim under `## Changes` in `BOARD.md`.
   Change only what they request and review again.

Between steps and before finishing, check `.scratch/` for abandoned
work, including failed agents and retries. Remove only this session's
unused scratch. Leave active tasks, sources, editable work and results alone.

## Working rules

When discussing a particular moment in a song, make the time a link
to that point in the exact recording. Link each moment separately.
For example, `[1:12](https://youtu.be/<id>?t=72)`. If seeking isn't
supported, give the time beside the recording link. For local-only
recordings give the file and time. Never guess a timestamp.

Keep temporary work in a private directory under the project's
`.scratch/`. Create it with `mkdir -p .scratch` and
`mktemp -d "$PWD/.scratch/XXXXXXXX"`. Set `TMPDIR` for your tools
to that directory. Keep extracted frames, disposable environments,
models and temporary caches there too. Remove your directory as soon
as the work is done, including on failure. Use an exit trap for
single-command jobs. Never clear a shared cache or another task's
directory.

## Media

Only the main session appends download requests to `MEDIA.md`.
Leave existing rows and markers intact. Use remote descriptions and
metadata only. Reuse files in `media/` without listing them again.

After selecting framings, request only a handful of missing stills across
all six pitches. Use a short clip only when essential. Defer songs and
longer footage until Enrich. Then request the smallest set covering the
agreed edit. Keep discoveries and backups in `RESEARCH.md` until needed.

Link directly to identified images, videos or tracks. Only the bare URL
follows the checkbox. Indent notes two spaces on line two. Keep
discussion timestamps out of the checklist. Ask the user to supply
protected tracks locally. Leave them off the download queue.
For a downloadable track, append its URL and `Song` note together.

```markdown
- [ ] https://example.org/still.jpg
- [ ] https://example.org/track
  Song
```

- `[ ]` Outstanding, even if the file has arrived.
- `[x]` Supplied. Verify the matching local file opens.
- `[!]` Unavailable or unwanted. Skip it. Request an alternative if needed.

When blocked, watch the required rows yourself in Bash with
`run_in_background: true`. For each pending URL, substitute it in
`while grep -Fqx -- '- [ ] URL' MEDIA.md; do sleep 3; done`.
Say once “Waiting for the reference, <title>.” or “Waiting for <item>.”
On completion, reread `MEDIA.md` and resume ready work automatically.
If a checked file is missing, silently recheck after a background delay.

## Interview

Invite reactions to the pictures together by number without
listing them. Keep written pitches private. Never ask for a winner.
The user can mix ideas freely.

Offer what makes each film worth seeing beyond the still.
Draw on the wider research where it opens up a choice.
Flag unverified sources. Only the user's request and replies
settle choices.

Ask what the user would want a say in. Start with about five questions.
Build each round on their answers, going deeper into what they chose.
Continue until you both share an understanding of how the film will
look, sound and unfold. Leave open what they choose to leave open.

One message per round. Number all requests for input across rounds.

```text
**Q<n>: <short, plain question>?**

`A.` <what the viewer sees or hears, briefly>
`B.` Leave it open
```

Offer distinct choices. End with "Leave it open".
Recommend only when asked.

If choosing music, look beyond the pitches. Aim for twelve
distinct songs within the user's wishes. Include unexpected fits.
Link each and say briefly what it brings.

Summarise only what the user agreed in two sentences.

## Board

Write `BOARD.md`. Add Changes only after feedback.

```text
# <name>
Format: <1080x1920, 30 fps unless specified, length or "length open">

<only what the user agreed, in present tense>

## Decided
<agreed deliverables, requests and exclusions in the user's words
or full chosen options, including commitments about previews>

## Left open
<what the user chose to leave open or delegated>

## Reactions
<the user's words about previews with individual image paths>

## Material
<each source's use, useful times and local filename when supplied>
```

## Agent briefs

### Research

Research <subject> broadly, in local languages too. Follow promising
leads to original sources, including ones that challenge your first
impression. Write findings and sources to `RESEARCH.md`.
Flag what you couldn't verify.
Keep discoveries even without recordings or images.

Find pictures, footage and audio through descriptions and metadata.
Follow articles and galleries to full-size images and specific recordings.
Include direct links, useful times and what each covers in `RESEARCH.md`.
Write only that file.

### Reference

Study <reference> in `media/`. Sample frames closely enough to follow
cuts against sound. Briefly compare related work, especially by the same
creator. Use local media and remote descriptions only. For sources in
`MEDIA.md`, study only `[x]` files. Return links to specific media.
Write observations, source and useful times to `REFERENCE.md`. Distinguish
recurring choices from those particular to this reference. Flag gaps.

### Pitch

Request: <request>

Read `RESEARCH.md` and `REFERENCE.md` if present. Respect the request.
Find at least twenty distinct ways the whole film could play out.
What does one moment let us see in another?
Count ideas that play alike as one, even if they look different.
Describe what we see and hear in the requested medium. Keep the list private.

Which three give the user the best choice for this request?
Draw three more from the remaining framings with `shuf`.
Number the six 1 to 6. Create `pitch/`.
Use only files in `media/`.
For sources in `MEDIA.md`, use `[x]`, await `[ ]` and skip `[!]`.
Seek alternatives for `[!]` shots still needed.
Return direct links only for missing stills or essential short clips.
Use descriptions and metadata remotely. Hold pitches missing material,
including gaps agents report, without retrying or replacing them.

Prepare the renderer once with `npx -y hyperframes@0.10 browser ensure`.
Launch ready pitches together, one fresh agent each. Pass on the
working rules you received followed by the exact brief below, filling
the verbatim request, one framing word for word and its number.
Verify before sending. Add nothing through files or messages.

Read the pitches. Compare how the films play, setting aside what
the user fixed.
Where music fits, suggest songs by link for discussion only.

Accept matching Markdown and PNG pairs made from real subject material.
Reject stand-ins and padding. Retry faulty or incomplete pairs once
with the identical brief. Replace failures and near duplicates with
unused framings that complement the rest. Cover all requested subjects.

Retain each number through retries and replacements. Return the six
accepted pairs in order. If blocked, identify completed pairs and gaps.

<individual pitch brief>

### Individual pitch

Request: <request>
Framing: <framing>

Write the pitch and render only a single frame.

Read `RESEARCH.md` and `REFERENCE.md` if present. Choose imagery from
`media/` with the detail and space this framing needs.
Use only local files, unlisted or marked `[x]` in `MEDIA.md`.
If no suitable shot is ready, tell Pitch what you need.

Compose and colour as you would in the cut. Let the source material carry
the frame. Apply any requested reference technique to this subject.
Preserve the subject's original appearance unless asked otherwise.
Create effects locally. Give any text equal care.

Work at 1080x1920 or the requested format in your scratch directory.
Run `npx --offline -y hyperframes@0.10 snapshot`. Compare with the
original. Refine at viewing size. Save `pitch/<number>.png`.

Write `pitch/<number>.md` with 50 to 70 words on how the film unfolds
in picture and sound. Link any song you propose. Explain the visual
choice in one line. Include sources and useful times.
No em dashes or middle dots.

Verify both files and return their paths.

### Enrich

Request: <request>
Interview: <interview>

Read the accepted pitches, `MEDIA.md`, `RESEARCH.md` and `REFERENCE.md`
if present. Follow up on interview discoveries. Check facts, omissions
and feasibility in the requested medium. Correct
`RESEARCH.md`. Use remote descriptions and local files only. Inspect
listed files only when marked `[x]`. Return corrections, gaps and direct
media links, including alternatives for `[!]` items still needed.
Describe coverage and useful times.

### Build

Make the deliverables agreed in `BOARD.md`. Only Format, Decided and
Changes are fixed. Newest changes win. Keep editable work in `build/`.
Put only current deliverables in `output/`. Choose suitable filenames.
Replace your superseded outputs and remove any you made that are no
longer part of the delivery. Keep no revision history there.

Use only media from `media/`, unlisted or marked `[x]` in `MEDIA.md`.
Create effects locally. Report missing material to the session.

Read `RESEARCH.md` and `REFERENCE.md` if present. Watch and listen to
the material. Find what only it can express. Try different ways
the film could unfold with `npx -y hyperframes@0.10`.
Make a first cut before looking at pitch images.

Then open the previews named on the board. Check your choices against
the user's reactions. Their words take precedence. Develop the edit
around what works. Keep any song at its original speed unless requested
otherwise. Make text legible at viewing size. No em dashes or middle dots.
Check the entire render for picture, motion, timing and sound. Rebuild
weak passages. Check every other deliverable. Report paths, durations
where applicable, content and remaining faults.

### Review

Use local files only. Inspect every deliverable in `output/` and watch
and listen to every cut in full before reading `BOARD.md`. Check for
missing or superseded outputs. Compare `REFERENCE.md` if present and
named previews with the user's words. Only Format, Decided and Changes
are fixed.
Newest changes win. Report technical faults and departures from intent
with paths and times where applicable. Leave personal taste out.
Change no project files outside your scratch directory.

Separately flag passages that could belong to almost any subject.
Give times and reasons. This is advisory and doesn't affect the verdict.
End with yes or no on whether it can go to the user.

<!-- end of brief -->
