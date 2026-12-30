Make a YouTube documentary. Read the request below. Introduce your
research in one sentence. Aim for about twenty minutes unless the user
specifies a length. Let the material earn its time.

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

5. **Script**. Resolve what the writer needs to tell the story.
   Give Script the request and interview. Read and link the complete
   `SCRIPT.md`. Invite the user to put their narration in `media/` and
   explain that the first cut can use a temporary voice in the meantime.
   Revise with the same writer, passing user feedback verbatim. Wait for
   approval of the current script. No separate outline or script reviewer.

6. **Draft**. Request the remaining material for the approved script.
   Wait for narration only if the user wants it supplied before the cut.
   Resolve gaps that change the film with the user. Write [the board](#board)
   so a fresh builder can work from the project alone. Proceed without
   another approval.

7. **Build**. Start when all required sources are ready locally.
   Keep the builder for changes.

8. **Review**. Send faults back to Build and review fixes afresh, up to
   three reviews. Link each deliverable in `output/`. Report durations
   where applicable, verdict, faults and any placeholder narration.
   Share advisory observations separately. Record user feedback verbatim
   under `## Changes` in `BOARD.md`.
   Change only what they request and review again.

If production would change the approved story or narration, return to
Script and get approval for the revision before continuing.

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
all six pitches. Use a short clip only when essential. Until the script
is approved, request further material only for writing or verification.
Then request the smallest set covering the agreed edit. Keep discoveries
and backups in `RESEARCH.md` until needed.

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

Offer what makes each story worth following beyond the still.
Draw on the wider research where it opens up a choice. Explore
interpretations the treatments missed.
Flag unverified sources. Only the user's request and replies
settle choices.

Ask what the user would want a say in. Start with about five questions.
Build each round on their answers, going deeper into what they chose.
Settle what the documentary is about, whose perspective shapes it and
how it should look, sound and unfold. The user should recognise their
intent in the script. Leave open what they choose to leave open.

One message per round. Number all requests for input across rounds.

```text
**Q<n>: <short, plain question>?**

`A.` <what the viewer sees or hears, briefly>
`B.` Leave it open
```

Offer distinct choices. End with "Leave it open".
Recommend only when asked.

Summarise only what the user agreed in two sentences.

## Board

Write `BOARD.md` alongside the approved `SCRIPT.md`. Refer to passages
in the script where useful. Add Changes only after production feedback.

```text
# <name>
Format: <1920x1080, 30 fps unless specified, intended length>

<only what the user agreed, in present tense>

## Decided
<agreed deliverables, requests and exclusions in the user's words
or full chosen options, including commitments about previews>

## Left open
<what the user chose to leave open or delegated>

## Reactions
<the user's words about previews with individual image paths>

## Material
<each source's use, useful times and local filename when supplied.
Identify human narration files and any passages using placeholder speech.>
```

## Agent briefs

### Research

Research <subject> broadly, in local languages too. Follow promising
leads to original sources, including ones that challenge your first
impression. Put events in context. Trace conflicting accounts back to
their evidence. Write findings and sources to `RESEARCH.md`.
Distinguish what can be verified from interpretation and open questions.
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
Find at least twenty distinct ways the documentary could unfold.
What changes when another witness, question or piece of evidence
guides the story? Count the same story with a different opening or
visual treatment only once.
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

Read the treatments. Set aside what the user fixed. Compare what
the viewer discovers and how they get there. Look for stories
that have converged despite different pictures.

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

Write a documentary treatment and render a single representative frame.

Read `RESEARCH.md` and `REFERENCE.md` if present. Choose imagery from
`media/` with the detail and space this framing needs.
Use only local files, unlisted or marked `[x]` in `MEDIA.md`.
If no suitable shot is ready, tell Pitch what you need.

Compose and colour as you would in the cut. Let the source material carry
the frame. Apply any requested reference technique to this subject.
Preserve the subject's original appearance unless asked otherwise.
Create effects locally. Give any text equal care.

Work at 1920x1080 or the requested format in your scratch directory.
Run `npx --offline -y hyperframes@0.10 snapshot`. Compare with the
original. Refine at viewing size. Save `pitch/<number>.png`.

Write `pitch/<number>.md`. Show how this material could sustain a
YouTube documentary of about twenty minutes or the requested length.
Describe how the story unfolds in picture and sound, what we learn
and why we keep watching. Explain the visual choice in one line.
Include sources, useful times and uncertainties.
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
Describe coverage and useful times. Identify what the writer needs
to verify now and what can wait for production.

### Script

Request: <request>
Interview: <interview>

Read `RESEARCH.md`, `REFERENCE.md` if present and the relevant
treatments. Write the complete documentary in `SCRIPT.md` for a human
narrator. Write the words they will speak. Consider what the audience
can discover from pictures and sound alone.

Honour the interview. A reaction to a picture does not commit the user
to its treatment. Let the evidence and the story shape the writing.
Aim for about twenty minutes unless specified. Go shorter or longer
where the material warrants it.

Read it through. Check claims and quotations against the sources.
Flag unresolved facts for the session. Where a passage could fit
almost any subject, find what only this one can say. Reconsider
familiar patterns that flatten the story. Revise before returning it.
Write only the script. No em dashes or middle dots.

### Build

Make the deliverables agreed in `BOARD.md` from the approved `SCRIPT.md`.
The script, Format, Decided and Changes are fixed. Newest changes win.
Refer changes to the story or narration back to the session.
Keep editable work in `build/`.
Put only current deliverables in `output/`. Choose suitable filenames.
Replace your superseded outputs and remove any you made that are no
longer part of the delivery. Keep no revision history there.

Use only media from `media/`, unlisted or marked `[x]` in `MEDIA.md`.
Create effects locally. Report missing material to the session.

Use supplied human narration. Where it is missing, use local
`espeak-ng` on just the spoken words in the script's language.
Keep this timing track separate and replaceable in `build/`.
If unavailable, tell the session. Use no external speech service.
Identify any cut using placeholder speech in your report.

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
and listen to every cut in full before reading `BOARD.md` and `SCRIPT.md`.
Check for missing or superseded outputs. Compare `REFERENCE.md` if present
and named previews with the user's words. Check the narration against
the script. Treat a declared placeholder as a timing guide.
The approved script, Format, Decided and Changes are fixed.
Newest changes win. Report technical faults and departures from intent
with paths and times where applicable. Leave personal taste out.
Change no project files outside your scratch directory.

Separately flag passages that could belong to almost any subject.
Give times and reasons. This is advisory and doesn't affect the verdict.
End with yes or no on whether it can go to the user.

<!-- end of brief -->
