---
name: video
description: Make a video, edit or fan edit with the user.
---

Run `scripts/<tool> --help` before using a tool. Run HyperFrames as
`npx -y hyperframes@0.10`.

## Edit

Footage cut to a song. Never use or study other people's edits.

1. Research each subject in its own languages, past the first results, from
   independent sources: its whole course, the people around it, how it was
   received. Note sources and dates. Leave the song, any reference and all
   downloads for later.
2. Story:

   ```text
   ## Story: <subject>

   <vita, up to three sentences>

   **Events**
   - <YYYY-MM-DD> <event>

   **Characters**
   - <name>, <role>
   ```

   List up to 100 notable events across each subject's course, oldest first.
   Write each in one sentence of at most 20 words that stands on its own. Give
   judgement only as a quote, with its source. List up to 12 characters from
   the events, in order of first appearance, each role in at most eight words.

   Don't continue until the person settles what the piece is about and how it
   feels, in their own words. Skip this step only if the request states both.
   A subject or a reference states neither.
3. Gather what Story settled first, in the subject's languages, from video
   sites (`yt-dlp`), broadcasters, archives and social media. Take the sharpest
   copy and note every source. Get any reference only to study it. Get the
   named song's recordings, or songs that fit the feel, and check each
   uploader and length against the release. Don't bypass a refused download.
4. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run
   `sheet.py song`. If a song is sung, transcribe the whole recording with
   `hyperframes transcribe`, then place the lyrics with `words.py --find
   --transcript --out sheets/<file>/words.json`.
5. Form: show `## Form: <subject>`, the material with its sheets and, unless
   the song is named, at least five songs that fit the feel. Give each song's
   recording, version, source and sheet, and where its words touch the piece,
   timed, in your words.

   Don't continue until the person settles the song and recording, the
   stretch, and the form: the picture, words on screen and their role, the
   movement.
6. Make: build and mix the piece in HyperFrames, using `hyperframes docs` for
   how, not for what. Cut clips at a constant rate and the song's stretch as a
   lossless file, each starting at 0. Count word and beat times from the
   stretch's start (`words.py --from --to --transcript-at 0`, `check.py
   --beats --from`). If the form needs beats, run `hyperframes beats --json`
   on the whole song and check it with `sheet.py song --beats`, since a tempo
   can come out half or double.
7. Look: go through the whole render against what was settled (`sheet.py`),
   anything unclear frame by frame (`--range`), and its sound against the
   stretch's (`sheet.py song`). Run `check.py --size --fps --length`. Fix, and
   look again.
8. Deliver `render.mp4` with:

   ```text
   ## <subject>
   render.mp4, <length>, <width>x<height>
   **Made from**
   - <source>, <what was taken>
   **Decided alone**
   - <each choice nobody settled, and each item handed over>
   ```
