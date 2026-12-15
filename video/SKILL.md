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

1. Give a sub-agent only this brief, word for word, and none of this
   conversation:

   > Research <subject> from its origins to today, and the original footage,
   > photos and audio of it, from first-hand sources. Write it to
   > `./RESEARCH.md`. Give famous events one line each and dig for what few
   > people know. One line is one fact or quote, with its date and a source you
   > opened. Link the media beside the fact it shows, with length and
   > resolution. No comments, ideas or fan-made videos. Stop when fresh sources
   > add nothing.

   Wait for it without searching or choosing a story yourself. Then give a fresh
   sub-agent the same brief and the file, to dig where it is thin and delete
   what repeats. Read the whole file. Leave the song, any reference and all
   downloads for later.
2. Find up to ten narratives in `./RESEARCH.md` that fit the request, the
   well-known ones and the ones few people know. Each has footage. Tell each by
   its own facts, so it couldn't be about anyone else.

   ```text
   ## Story: <the subject's name, nothing else>

   <what the subject is, in two to three sentences>

   **Narratives**
   - **<Title in Title Case>**: <what happened, in one sentence>
   ```

   Don't rank them, recommend one or suggest a mood. Send exactly this, with
   nothing added, as your final message and end your turn. Don't continue until
   the user has settled what the piece is about and how it feels. Then say back
   what you understood.
3. Gather what Story settled first, and note every source. Get the named song's
   recordings, or songs that fit what Story settled, and check that each is the
   recording it claims to be. Don't bypass a refused download.
4. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run `sheet.py
   song`.
