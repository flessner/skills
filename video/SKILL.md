---
name: video
description: Make videos and edits.
---

Make the video the user asks for, directed by them from research to the
finished file. Each section below is one style of video, with its own steps.

List `scripts/` and run a tool's `--help` before using it. Run HyperFrames as
`npx -y hyperframes@0.10`.

## Edit

A vertical video, 1080x1920 at 30 fps, set to one stretch of a song. Never use
other people's edits, and study only one the request gives, after Story.

1. Research each subject past the first results, from independent sources: its
   whole course, the people around it, how it was received. Note sources and
   dates. Leave the song, any reference and all downloads for later.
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
   Write each in one sentence of at most 20 words that stands on its own. Leave
   out judgement. List up to 12 characters from the events, in order of first
   appearance, each role in at most eight words.

   Don't continue until the user settles what the piece is about and how it
   feels, in their own words. Skip this step only if the request states both.
   A subject, artist, song or reference states neither.
3. Gather what Story settled first, past the first results, from video sites
   (`yt-dlp`), broadcasters, archives and social media. Material posted in
   public is fine to use. Take the sharpest copy of each and note every source.
   Get the named song's recordings, or songs that fit what Story settled, and
   check each uploader and length against the release. Don't bypass a refused
   download.
4. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run `sheet.py
   song`, and transcribe a sung recording whole with `hyperframes transcribe`.
