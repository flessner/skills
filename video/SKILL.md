---
name: video
description: Make a short video that the person directs at two stops, Story and Form. For now it makes edits, footage cut to a song. Load when the user asks for an edit, a fan edit, or footage cut to a song.
---

This skill makes a short video with the person who asked for it. They direct it
at two stops: at Story they settle what the piece is about and how it feels, at
Form the song and the form. The session researches, gathers and makes the
piece, and decides only what nobody settled. It works from the conversation,
and nothing of an earlier piece is read or reused. The project's `AGENTS.md`
holds its taste. No model judges the piece in the person's place. Unless the
request or `AGENTS.md` says otherwise, the piece is 1080x1920 at 30 fps, as
long as the stretch of the song settled at Form.

## Steps

1. Research the subject: what exists about it and what is available of it,
   in its own languages, past the first page of results, from independent
   sources, as facts with their date and source. Nothing is gathered yet, and
   other people's edits of the subject are not studied.
2. Story: a stop, as [Stops](#stops) gives it.
3. Gather with `yt-dlp`, from what is posted in public and noting each source,
   the footage the story needs, and the named song's recordings or else songs
   that fit the feel. A site that refuses a download is not worked around.
4. Mine each file into its own `--out sheets/<file>`: footage with `sheet.py
   --shots` (`--overview` for long takes) and a timed log of what happens, its
   source facts, watermarks and burned-in subtitles; songs with `sheet.py song`.
5. Form: a stop, as [Stops](#stops) gives it.
6. Make: cut each shot to a clip that starts at 0 at a constant rate, build the
   piece in HyperFrames (`npx -y hyperframes@0.10 docs` for its use), and take
   beats from `npx -y hyperframes@0.10 beats <song> --json` only where the form
   ties cuts to the beat. The other tools are used where the form needs them.
7. Look at the render: consecutive frames around every cut and every moment the
   person named (`sheet.py render.mp4 --range`), each crop at its shot's first,
   middle and last frame, `sheet.py song <song> --from <from> --to <to> --cuts
   render.mp4`, and `check.py` with the piece's `--size`, `--fps` and
   `--length`. Fix faults and departures from what was settled; look again.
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

A stop is one message, then a wait; it asks in the message, never by a tool.

```text
## <the subject, as the person named it>

<what was asked for, in the session's words, one to three sentences>

**Found**
- <date, or time in the footage> <what exists, plainly> (<source>)

**Questions**
**Q<n>: <an item still unanswered, or what is unclear>?**
```

- Story locks what the piece is about, beyond naming its subject, and how it
  feels, at least a genre or a vibe; it is skipped only when the request
  answers both. Form locks the song, which recording; its stretch, from and to;
  and the form: what becomes of the picture, whether words are on screen and
  what they do, and how it moves; it is never skipped.
- Finds stand in order of date or time, not ranked, not called notable, and
  not written as angles or ideas for the piece. At Form a footage find names
  its sheet; a song find is a song that fits the feel, with its recording,
  source and sheet, and where its lyrics bear on the story, timed and in the
  session's words. No find is picked for the person.
- Questions are asked only for a locked item still unanswered, or for what is
  unclear: no options, no proposal, no plan. **Questions** is left out when
  nothing is open; after a reply, what is still open is asked again alone.
- The work goes on only when every locked item has an answer from the person.
  "Your call" is an answer, and the item is then decided alone, from this
  piece's finds and the person's words. What they say beyond the items, such
  as a critique, is followed.

## Craft

- A shot to be slowed is cut at its source's rate: its distinct frames a second
  (`sheet.py`) times its speed must reach the piece's rate, or frames repeat.
- A cut or a move is judged from consecutive frames, never from one still.
- Pixel positions for a crop, `matte.py --keep`, `track.py point --at` or
  `track.py plane --quad` are read off `sheet.py --at <time> --grid`.
- A song that peaks too high is turned down, not limited.
- `check.py --beats <beats.json> --from <from>` is run only where the form ties
  cuts to the beat. `check.py` exits 1 on a fault of the file or of its input;
  its observations are facts about the piece, not faults.

The tools in `scripts/`, each with `--help`, need ffmpeg, numpy and opencv, and
`matte.py` rembg. `sheet.py` shows frames and a stretch's sound, `check.py`
measures a render, `matte.py` cuts out a subject, `track.py` follows a point, a
surface or the camera, and `words.py` places the words of timed lyrics, closely
only with a transcript.
