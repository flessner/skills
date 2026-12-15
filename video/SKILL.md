---
name: video
description: Make a short video that the person directs at two stops, Story and Form. For now it makes edits, footage cut to a song. Load when the user asks for an edit, a fan edit, or footage cut to a song.
---

This skill makes a short video with the person who asked for it. They direct it
at two stops: at Story they settle what the piece is about and how it feels, at
Form the song and the form. The session researches, gathers and makes the
piece, and decides only what nobody settled. It works from the conversation,
and nothing of an earlier piece is read or reused. The project's `AGENTS.md`
holds its taste. No model judges the piece in the person's place.

## Defaults

Used unless the request or the project's `AGENTS.md` says otherwise.

- Frame: 1080x1920 at 30 fps
- Length: the stretch of the song settled at Form

## Steps

1. Research the subject: what exists about it and what is available of it,
   in its own languages, past the first page of results, from independent
   sources, as facts with their date and source. Nothing is gathered yet, and
   other people's edits of the subject are not studied.
2. Story: a stop, as [Stops](#stops) gives it.
3. Gather with `yt-dlp`, from what is posted in public and noting each source,
   the footage the story needs, and the named song's recordings or else songs
   that fit the feel, found by more than one search. A recording is checked to
   be the version it is named as: whose upload it is, and its length beside the
   release's. A site that refuses a download is not worked around.
4. Mine each file into its own `--out sheets/<file>`. Footage: `sheet.py
   --shots` (`--overview` for long takes) and a timed log of what happens, its
   source facts, watermarks and burned-in subtitles. Songs: `sheet.py song`,
   and where they have lyrics, a transcript of the whole recording (`npx -y
   hyperframes@0.10 transcribe`) and `words.py --transcript-at 0`, so that what
   is said about them is timed on the recording itself.
5. Form: a stop, as [Stops](#stops) gives it.
6. Make: cut each shot to a clip that starts at 0 at a constant rate, and the
   stretch of the song to a lossless file that starts at 0. An edge given
   roughly is set where no word is sung. Build the piece in HyperFrames (`npx
   -y hyperframes@0.10 docs`, read for how to build, not for what to make), and
   mix its sound there. Beats come from `npx -y hyperframes@0.10 beats <song>
   --json` only where the form ties cuts to the beat, checked against the
   onsets of `sheet.py song --beats` first, since a tempo can be found half or
   double. The other tools are used where the form needs them.
7. Look at the render: consecutive frames around every cut and every moment the
   person named (`sheet.py render.mp4 --range`), each crop at its shot's first,
   middle and last frame, its sound (`sheet.py song render.mp4 --cuts
   render.mp4`) beside the song's over the same stretch, and `check.py` with
   the piece's `--size`, `--fps` and `--length`. Fix faults and departures from
   what was settled, and look again.
8. Deliver `render.mp4` in the folder the session works in, with this message:

   ```text
   ## <the piece>
   render.mp4, <length>, <width>x<height>
   **Made from**
   - <source> <from–to>
   **Decided alone**
   - <each choice nobody settled, and each item answered "your call">
   ```

## Stops

A stop is one message, and then the session waits for the reply. It asks in
the message itself, never through a tool for questions.

```text
## <the subject, as the person named it>

<what was asked for, in the session's words, one to three sentences>

**Found**
- <date, or time in the footage> <what exists, plainly> (<source>)

**Questions**
**Q<n>: <an item still unanswered, or what is unclear>?**
```

- Story locks what the piece is about, beyond naming its subject, and how it
  feels, at least a genre or a vibe. It is skipped only when the request answers
  both. Form locks the song, which recording; its stretch, from and to; and the
  form: what becomes of the picture, whether words are on screen and what they
  do, and how it moves. It is never skipped.
- Finds stand in order of date or time, not ranked, not called notable, and
  not written as angles or ideas for the piece. At Form a footage find names
  its sheet. A song find is a song that fits the feel, with its recording,
  version, source and sheet, and, where it has lyrics that bear on the story,
  where and how, timed and in the session's words. No find is picked for the
  person.
- Questions are asked only for a locked item still unanswered, or for what is
  unclear: no options to pick from, no proposal, no plan to accept.
  **Questions** is left out when nothing is open. After a reply, what is still
  open is asked again, without the rest of the message.
- The work goes on only when every locked item has an answer from the person.
  "Your call" is an answer, and the item is then decided alone, from this
  piece's finds and the person's words. What they say beyond the items, such
  as a critique, is followed.

## Craft

- A shot to be slowed is cut at its source's rate: its distinct frames a second
  (`sheet.py`) times its speed must reach the piece's rate, or frames repeat.
- Sharp footage is taken over soft footage, and low-quality footage is kept to
  a minimum.
- A cut or a move is judged from consecutive frames, never from one still.
- Pixel positions for a crop, `matte.py --keep`, `track.py point --at` or
  `track.py plane --quad` are read off `sheet.py --at <time> --grid`.
- Every piece of sound gets a fade of a few milliseconds at each edge it is cut
  at, so no edge clicks. A mix that peaks too high is turned down as a whole,
  not limited.
- `check.py --beats <beats.json> --from <from>` is run only where the form ties
  cuts to the beat. `check.py` exits 1 on a fault of the file or of its input;
  its observations are facts about the piece, not faults.

The tools in `scripts/`, each with `--help`, need ffmpeg, numpy and opencv, and
`matte.py` rembg. `sheet.py` shows frames and the sound of a stretch, `check.py`
measures a render, `matte.py` cuts out a subject, `track.py` follows a point, a
surface or the camera, and `words.py` places the words of timed lyrics, closely
only with a transcript, and says when an edge of the stretch cuts a word.
