---
name: video
description: Make a short video set to a song, which the person directs at two stops, Story and Form. Load when the user asks for a short video, an edit or a fan edit set to a song.
---

This skill makes a short video with the person who asked for it. They direct it
at two stops: at Story they settle what the piece is about and how it feels, at
Form the song and the form. The session researches, gathers and makes the
piece, and decides only what nobody settled. It works from the conversation,
and nothing of an earlier piece is read or reused. The project's `AGENTS.md`
holds its taste. No model judges the piece in the person's place.

## Defaults

Used unless the request, the project's `AGENTS.md` or the settled form says
otherwise.

- Frame: 1080x1920 at 30 fps
- Length: the stretch of the song settled at Form

## Steps

1. Research what the request names: what exists about it and what is available
   of it, in its own languages, past the first page of results, from
   independent sources, as plain notes with their source, and their date where
   they have one. Nothing is gathered yet, and other people's edits are not
   studied.
2. Story: a stop, as [Stops](#stops) gives it.
3. Gather material of any kind the piece could use, noting each source, with
   `yt-dlp` for video and sound posted in public; and the named song's
   recordings or else songs that fit the feel, found by more than one search. A
   recording is checked to be the version it is named as: whose upload it is,
   and its length beside the release's. A site that refuses a download is not
   worked around.
4. Mine each file into its own `--out sheets/<file>`. Video: `sheet.py --shots`
   (`--overview` for long takes) and a timed log of what is seen and heard, its
   source facts, watermarks and burned-in subtitles. Songs: `sheet.py song`,
   and where they have lyrics, a transcript of the whole recording (`npx -y
   hyperframes@0.10 transcribe`) and `words.py --transcript-at 0`, so that what
   is said about them is timed on the recording itself.
5. Form: a stop, as [Stops](#stops) gives it.
6. Make: gather what the settled form still needs, then make it, its own
   elements included, in HyperFrames (`npx -y hyperframes@0.10 docs`, read for
   how to build, not for what to make) or another tool that fits the form, and
   mix its sound there. Video that is used is first cut to a clip that starts
   at 0 at a constant rate, and the song to a lossless file that starts at 0;
   an edge given roughly is set where no word is sung, unless the form wants
   the cut. Where the form times anything to the beat, beats come from `npx -y
   hyperframes@0.10 beats <song> --json`, checked against the onsets of
   `sheet.py song --beats` first, since a tempo can be found half or double.
7. Look at the whole render in order against what was settled, then closely:
   consecutive frames around every cut, every fast move and every moment the
   person named (`sheet.py render.mp4 --range`), its sound (`sheet.py song
   render.mp4 --cuts render.mp4`) beside the song's over the same stretch, and
   `check.py` with the piece's `--size`, `--fps` and `--length`. Fix faults and
   departures from what was settled, and look again.
8. Deliver `render.mp4` in the folder the session works in, with this message:

   ```text
   ## <the piece>
   render.mp4, <length>, <width>x<height>
   **Made from**
   - <source>, <what was taken from it>
   **Decided alone**
   - <each choice nobody settled, and each item answered "your call">
   ```

## Stops

A stop is one message, and then the session waits for the reply. It asks in
the message itself, never through a tool for questions.

```text
## <the request, as the person put it>

<what was asked for, in the session's words, one to three sentences>

**Found**
- <what exists, plainly> (<source>, <its date or time, where it has one>)

**Questions**
**Q<n>: <an item still unanswered, or what is unclear>?**
```

- Story locks what the piece is about, beyond naming its subject, and how it
  feels, at least a genre or a vibe. It is skipped only when the request answers
  both. Form locks the song, which recording; its stretch, from and to; and the
  form: what becomes of the picture, whether words are on screen and what they
  do, and how it moves. It is never skipped.
- Finds stand in the order of their sources or dates, never of interest; they
  are not called notable, and not written as angles or ideas for the piece. At
  Form a find from video names its sheet. A song find is a song that fits the
  feel, with its recording, version, source and sheet, and, where it has lyrics
  that bear on what the piece is about, where and how, timed and in the
  session's words. No find is picked for the person.
- Questions are asked only for a locked item still unanswered, or for what is
  unclear: no options to pick from, no proposal, no plan to accept.
  **Questions** is left out when nothing is open. After a reply, what is still
  open is asked again, without the rest of the message.
- The work goes on only when every locked item has an answer from the person.
  "Your call" is an answer, and the item is then decided alone, from this
  piece's finds, the person's words and the project's taste. What they say
  beyond the items, such as a critique, is followed.

## Craft

- Where smooth slow motion is wanted, the shot is cut at its source's rate: its
  distinct frames a second (`sheet.py`) times its speed must reach the piece's
  rate, or frames repeat.
- Sharp footage is taken over soft footage, and low-quality footage is kept to
  a minimum.
- A cut or a move is judged from consecutive frames, never from one still.
- Pixel positions for a crop or for a tool are read off `sheet.py --at <time>
  --grid`.
- Every piece of sound gets a fade of a few milliseconds at each edge it is cut
  at, unless an abrupt edge is meant. A mix that peaks too high is turned down
  as a whole, not limited.
- `check.py` exits 1 on a fault of the file or of its input. `--beats
  <beats.json> --from <from>` measures cuts against the beat where the form
  times them to it.

The tools in `scripts/` each explain themselves with `--help`. They need
ffmpeg, numpy and opencv, and `matte.py` also rembg.
