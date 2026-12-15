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

1. Give a sub-agent the request word for word and have it write `./RESEARCH.md`,
   with dates and sources. It covers everything that could shape a story or the
   edit: all the subject did, the people around it, what was said about it at
   the time, and the footage, photos and audio that exist. It looks for base
   material, not edits, and keeps searching until nothing new turns up.

   Wait for it without searching or choosing a story yourself. Then give a fresh
   sub-agent the request and the file, to find what is missing and add it.
   Repeat until one finds nothing to add, then read the whole file. Leave any
   reference and all downloads for later.
2. Story:

   ```text
   ## Story: <subject, in a few words>

   <what the subject is, in two to three sentences>
   ```

   Send exactly this as your final message and end your turn. Don't continue
   until the user has settled what the piece is about and how it feels. Then say
   back what you understood.
3. Gather what Story settled first, and note every source. Get the named song's
   recordings, or songs that fit what Story settled, and check that each is the
   recording it claims to be. Don't bypass a refused download.
4. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run `sheet.py
   song`.
