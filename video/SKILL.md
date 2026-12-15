---
name: video
description: Make videos with the user. Load when they ask for a video, an edit or a fan edit.
---

Make videos with the person who asked. Each type below gives its steps.

- Where a step says don't continue, send its message alone and wait. Ask
  nothing, offer nothing, don't describe a reference. Ask only about what the
  reply leaves open. Decide what they hand over; follow whatever else they say.
- No model judges the piece for the person. Nothing from earlier pieces is
  reused.
- Take the sharper of two copies.
- For slow motion, the shot's distinct frames a second times its speed must
  reach the piece's rate.
- Read pixel positions off `sheet.py <video> --at <time> --grid`.
- Fade cut sound edges over a few milliseconds unless meant abrupt. Turn a hot
  mix down; don't limit it.
- The tools in `scripts/` explain themselves with `--help`. They need ffmpeg,
  numpy and opencv; `matte.py` also rembg.

## Edit

Footage cut to a song.

1. Research each subject in its own languages, past the first results, from
   independent sources: its whole course, the people around it, how press and
   public took it. Note sources and dates. Leave for later: the song, any
   reference, downloads. Don't study other people's edits.
2. Story:

   ```text
   ## Story: <subject>

   <vita, up to three sentences>

   **Events**
   - <YYYY-MM-DD> <event>

   **Characters**
   - <name>, <role>
   ```

   Events: the notable ones across each subject's course, up to 100, oldest
   first. One sentence each, at most 20 words, standing alone. Judgement only
   quoted, with its source. Characters: up to 12 names from the events, by
   first appearance. Role in at most eight words.

   Don't continue until the person settles what the piece is about and how it
   feels, in their words. Skip only if the request states both; a subject or a
   reference states neither.
3. Gather, Story's settlement first, in the subject's languages: video sites,
   broadcasters, archives, social media; never other people's edits. Search
   YouTube with `yt-dlp --flat-playlist --print "%(channel)s | %(title)s |
   %(duration_string)s | %(webpage_url)s" "ytsearch20:<query>"`, check formats
   with `yt-dlp -F <url>`, download with `yt-dlp`. Note every source. Get any
   reference to study, not to cut from. Get the named song's recordings, or
   search for songs that fit the feel. Check each recording's uploader and
   length against the release. Don't bypass a refused download.
4. Mine each file into `sheets/<file>`. Video: `sheet.py <file> --shots --out
   sheets/<file>` (`--overview` for long takes), and a timed log of what is
   seen and heard, source facts, watermarks, burned-in subtitles. Songs:
   `sheet.py song <song> --out sheets/<file>`; if sung, transcribe the whole
   recording (`npx -y hyperframes@0.10 transcribe`) and place the synced
   lyrics (`words.py <song> --find "<artist> <title>" --transcript
   <transcript.json> --out sheets/<file>/words.json`).
5. Form: `## Form: <subject>`, the gathered material with its sheets, and,
   unless the song is named, at least five songs that fit the feel, each with
   recording, version, source, sheet, and where its words touch the piece,
   timed, in your words.

   Don't continue until the person settles the song and recording, the
   stretch, and the form: the picture, words on screen and their role, the
   movement.
6. Make: gather what's missing, then build and mix in HyperFrames (`npx -y
   hyperframes@0.10 docs`: how, not what). Cut used video to clips starting at
   0 at a constant rate, and the stretch to a lossless file starting at 0;
   start and end a rough stretch between sung words. Count word and beat times
   from the stretch's start (`words.py` with `--from <from> --to <to>
   --transcript-at 0`; `check.py --from <from>`). If the form follows the
   beat: `npx -y hyperframes@0.10 beats <whole song> --json`, checked against
   the onsets in `sheet.py song <song> --from <from> --to <to> --beats
   <beats.json>`; tempo can come out half or double.
7. Look: the whole render and its cuts against what was settled (`sheet.py
   render.mp4`), then every frame of fast moves, named moments and missed cuts
   (`--range <from> <to>`); its sound against the stretch's (`sheet.py song
   render.mp4`); `check.py` with `--size`, `--fps`, `--length`, and `--beats`
   if the form follows the beat. Fix, and look again.
8. Deliver `render.mp4` with:

   ```text
   ## <subject>
   render.mp4, <length>, <width>x<height>
   **Made from**
   - <source>, <what was taken>
   **Decided alone**
   - <each choice nobody settled, and each item handed over>
   ```
