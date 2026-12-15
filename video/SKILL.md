---
name: video
description: Make a short video set to a song, which the person directs at two stops, Story and Form. Load when the user asks for a short video, an edit or a fan edit set to a song.
---

Make a short video set to a song with the person who asked for it. They direct
it at two stops: Story settles what the piece is about and how it feels, Form
settles the song and the form. You research, gather and make. Work from the
conversation alone: no earlier piece is read or reused, and no model judges the
piece in the person's place.

## Defaults

Unless the request or the form says otherwise:

- Frame: 1080x1920, 30 fps
- Length: the stretch settled at Form

## Steps

1. Research each subject in the request, in its own languages, past the first
   page of results, from independent sources: its whole course to today, the
   people around it, how the press and the public took it. Note each finding
   with its source and date. Leave the song and any reference for later,
   download nothing, and don't study other people's edits.
2. Story: a stop.
3. Gather, starting with what Story settled: material from video sites,
   broadcasters, archives and social media, in the subject's languages, and any
   reference the person gave. Search video sites with `yt-dlp --flat-playlist
   --print "%(channel)s | %(title)s | %(duration_string)s | %(webpage_url)s"
   "ytsearch20:<query>"`, check formats with `yt-dlp -F <url>`, download with
   `yt-dlp`, and note every source. Get the named song's recordings, or search
   for songs that fit the feel; don't recall them. Check that a recording is
   the version it claims to be: its uploader, and its length against the
   release. Don't work around a site that refuses a download.
4. Mine each file into `sheets/<file>`. Video: `sheet.py --shots`
   (`--overview` for long takes), and a timed log of what is seen and heard,
   with its source facts, watermarks and burned-in subtitles. Songs: `sheet.py
   song`; with lyrics, transcribe the whole recording (`npx -y hyperframes@0.10
   transcribe`) and place the synced lyrics on it (`words.py <song> --find
   "<artist> <title>" --transcript <transcript.json> --transcript-at 0 --out
   sheets/<file>/words.json`).
5. Form: a stop.
6. Make: gather what the form still needs, then build the piece and mix its
   sound in HyperFrames (`npx -y hyperframes@0.10 docs`, for how to build, not
   what to make). Cut used video to clips that start at 0 at a constant rate,
   and the song to a lossless file that starts at 0. Put a rough edge where no
   word is sung, unless the form wants the cut. Where the form follows the
   beat, take beats from `npx -y hyperframes@0.10 beats <song> --json` and check
   them against the onsets in `sheet.py song <song> --beats <beats.json>`; a
   tempo can come out half or double.
7. Look: go through the whole render against what was settled, then check
   consecutive frames around every cut, fast move and named moment (`sheet.py
   render.mp4 --range`), the sound beside the song's (`sheet.py song render.mp4
   --cuts render.mp4`), and `check.py` with the piece's `--size`, `--fps` and
   `--length`. Fix faults and departures, and look again.
8. Deliver `render.mp4` in the working folder with this message:

   ```text
   ## <the piece>
   render.mp4, <length>, <width>x<height>
   **Made from**
   - <source>, <what was taken>
   **Decided alone**
   - <each choice nobody settled, and each item handed over>
   ```

## Stops

A stop is one message in its form, with nothing before or after it. Then wait
for the reply. Ask nothing, offer nothing, name no default, and don't describe
a reference the person gave.

```text
## Story: <subject>

<vita, up to three sentences>

**Events**
- <YYYY-MM-DD> <event>

**Characters**
- <name>, <role>
```

- Events: the notable ones across each subject's whole course, up to 100,
  oldest first. One sentence each, at most 20 words, standing on its own. No
  judgement of your own; quote sources.
- Characters: up to 12 names from the events, in order of first appearance.
  Role in at most eight words.
- Form: `## Form: <subject>`, then the gathered material, each with its sheet,
  and, unless the song is named, at least five songs that fit the feel, each
  with its recording, version, source and sheet, and where its words bear on
  what the piece is about, timed, in your words.
- Story locks what the piece is about and how it feels, in the person's own
  words. Skip it only when the request states both. Form locks the song and
  its recording, the stretch, and the form: what becomes of the picture,
  whether words are on screen and what they do, how it moves. Form is never
  skipped.
- Go on only when every item the stop locks is answered. Ask only about what
  is still open or unclear, then wait again. Decide what the person hands over
  from the finds and their words, and follow whatever else they say.

## Craft

- For smooth slow motion, cut the shot at its source rate: its distinct frames
  a second (`sheet.py`) times its speed must reach the piece's rate, or frames
  repeat.
- Of two copies of the same material, take the sharper.
- Judge a cut or a move from consecutive frames, never from one still.
- Read pixel positions for crops and tools off `sheet.py --at <time> --grid`.
- Fade every cut edge of sound over a few milliseconds, unless it is meant to
  be abrupt. If the mix peaks too high, turn it down as a whole; don't limit
  it.
- `check.py` exits 1 on a fault of the file or its input. `--beats
  <beats.json> --from <from>` measures cuts against the beat where the form
  follows it.

Each tool in `scripts/` explains itself with `--help`. They need ffmpeg, numpy
and opencv; `matte.py` also rembg.
