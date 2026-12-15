---
name: video
description: Make videos and edits.
---

Make the video the user asks for, directed by them from research to the
finished file. Each section below is one style of video, with its own steps.

Run a tool's `--help` before using it. Run HyperFrames as
`npx -y hyperframes@0.10`.

## Edit

A vertical video, 1080x1920 at 30 fps unless asked otherwise, set to a song.
Never use other people's edits.

1. Research the full record of each subject from independent sources: everything
   it did, where it comes from, the people around it, and what was said about it
   at the time. If the request is about one event, research that event as
   deeply. Note sources and dates. Don't look for storylines yet. Leave the
   song, any reference and all downloads for later.
2. Find the stories in that record, up to ten, each resting on different events.
   If the request names its story, give only that one. Keep the sources' own
   words for what happened, but don't suggest a mood.

   ```text
   ## Story: <subjects>

   <the request, restated in one or two sentences>

   **<story>**
   <what happened, up to three sentences>
   - <YYYY-MM-DD> <event>

   Footage: <what exists>

   **Still open:** <what the piece is about, how it feels, or both>
   ```

   Send exactly this as your final message and end your turn. Don't continue
   until the user has settled both. Then say back what you understood.
3. Gather what Story settled first, and note every source. Get the named song's
   recordings, or songs that fit what Story settled, and check that each is the
   recording it claims to be. Don't bypass a refused download.
4. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run `sheet.py
   song`.
