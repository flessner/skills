---
name: video
description: Make a short video set to a song, which the person directs at two stops, Story and Form. Load when the user asks for a short video, an edit or a fan edit.
---

Make a short video set to a song with the person who asked for it. They direct
it at two stops, Story and Form. Work from the conversation alone: no earlier
piece is read or reused, and no model judges the piece in the person's place.

## Steps

1. Research each subject in the request, in its own languages, past the first
   page of results, from independent sources: its whole course to today, the
   people around it, how the press and the public took it. Note each finding
   with its source and date. Leave the song and any reference for later,
   download nothing, and don't study other people's edits.
2. Story: a stop.
3. Gather, starting with what Story settled: material from video sites,
   broadcasters, archives and social media, in the subject's languages, none
   of it from other people's edits. Search YouTube with `yt-dlp --flat-playlist
   --print "%(channel)s | %(title)s | %(duration_string)s | %(webpage_url)s"
   "ytsearch20:<query>"`, check formats with `yt-dlp -F <url>`, download with
   `yt-dlp`, and note every source. Get any reference the person gave, to
   study, not to cut from. Get the named song's recordings, or search for songs
   that fit the feel. Check that a recording is the version it claims to be:
   its uploader, and its length against the release. Don't work around a site
   that refuses a download.
4. Mine each file into its own folder: video with `sheet.py <file> --shots
   --out sheets/<file>` (`--overview` for long takes), and a timed log of what
   is seen and heard, with its source facts, watermarks and burned-in
   subtitles; songs with `sheet.py song <song> --out sheets/<file>`, and with
   lyrics, a transcript of the whole recording (`npx -y hyperframes@0.10
   transcribe`) with the synced lyrics placed on it (`words.py <song> --find
   "<artist> <title>" --transcript <transcript.json> --out
   sheets/<file>/words.json`).
5. Form: a stop.
6. Make: gather what the form still needs, then build the piece and mix its
   sound in HyperFrames (`npx -y hyperframes@0.10 docs`, for how to build, not
   what to make). Cut used video to clips that start at 0 at a constant rate,
   and the stretch of the song to a lossless file that starts at 0; where the
   stretch was given only roughly, start and end it between sung words. Take
   word and beat times on the whole song and count them from the stretch's start
   (`words.py` again with `--from <from> --to <to> --transcript-at 0`; `check.py
   --from <from>`). Where the form follows the beat, take beats from `npx -y
   hyperframes@0.10 beats <whole song> --json` and check them against the onsets
   in `sheet.py song <song> --from <from> --to <to> --beats <beats.json>`; a
   tempo can come out half or double.
7. Look: go through the whole render and its cuts (`sheet.py render.mp4`)
   against what was settled, then every frame of each fast move, named moment
   and missed cut (`sheet.py render.mp4 --range <from> <to>`). Compare the
   render's sound (`sheet.py song render.mp4`) with the stretch's, and run
   `check.py` with the piece's `--size`, `--fps` and `--length`, and `--beats`
   where the form follows the beat. Fix faults and departures, and look again.
8. Deliver `render.mp4` in the working folder with this message:

   ```text
   ## <subject>
   render.mp4, <length>, <width>x<height>
   **Made from**
   - <source>, <what was taken>
   **Decided alone**
   - <each choice nobody settled, and each item handed over>
   ```

## Stops

A stop is one message, laid out as below, with nothing before or after it.
Then wait for the reply. Ask nothing, offer nothing, and don't describe a
reference the person gave.

```text
## Story: <subject>

<vita, up to three sentences>

**Events**
- <YYYY-MM-DD> <event>

**Characters**
- <name>, <role>
```

- Events: the notable ones across each subject's whole course, up to 100,
  oldest first. One sentence each, at most 20 words, standing on its own.
  Judgement only as a quote, with who said it.
- Characters: up to 12 names from the events, in order of first appearance.
  Role in at most eight words.
- Form: `## Form: <subject>`, then the gathered material, each with its sheet,
  and, unless the song is named, at least five songs that fit the feel, each
  with its recording, version, source and sheet, and where its words bear on
  what the piece is about, timed, in your words.
- Story locks what the piece is about and how it feels, in the person's own
  words. Skip it only when the request states both; a subject or a reference
  states neither. Form locks the song and its recording, the stretch, and the
  form: what becomes of the picture, whether words are on screen and what they
  do, how it moves. Form is never skipped.
- If the reply leaves a locked item open or unclear, ask about that alone and
  wait again. What the person hands over, decide from the finds and their
  words. Follow whatever else they say.

## Craft

- For smooth slow motion, count the shot's own distinct frames a second: times
  its speed, they must reach the piece's rate, or frames repeat.
- Of two copies of the same material, take the sharper.
- Read pixel positions for crops and tools off `sheet.py <video> --at <time>
  --grid`.
- Fade every cut edge of sound over a few milliseconds, unless it is meant to
  be abrupt. If the mix peaks too high, turn it down as a whole; don't limit
  it.

Each tool in `scripts/` explains itself with `--help`. They need ffmpeg, numpy
and opencv; `matte.py` also rembg.
