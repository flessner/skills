---
name: video
description: Make videos and edits.
---

Make the video the user asks for, directed by them from research to the
finished file. Each section below is one style of video, with its own steps.
Never write an em dash.

Run a tool's `--help` before using it. Run HyperFrames as
`npx -y hyperframes@0.10`.

## Edit

A vertical video, 1080x1920 at 30 fps unless asked otherwise, set to a song.
Never use other people's edits.

1. Give a sub-agent only this brief, word for word, and none of this
   conversation:

   > Research <subject> from its origins to today, as broad and deep as you can:
   > life, career, events, statistics, interviews, news and headlines. Use
   > first-hand sources. Write it to `./RESEARCH.md` as plain lines under a few
   > short headings, without an introduction, notes or em dashes. Give famous
   > events one line each and dig for what few people know. One line is one fact
   > or quote, with its date and a source you opened. Facts and sources only: no
   > footage, photos, audio, comments or ideas. Delete what repeats. Work alone,
   > without sub-agents. Stop when fresh sources add nothing.

   Wait for it without searching or choosing a story yourself.
2. Then give a fresh sub-agent only this brief, in the same way:

   > Read `./RESEARCH.md`. Search widely for original footage, photos and audio
   > of <subject>: life, career, environment, family, interviews and news, also
   > what the file doesn't mention. Never download a video or a song. Run
   > `<path to this skill>/scripts/sheet.py preview <url>` for every video and
   > look at the sheet. Add each find to the file as one plain line: the link,
   > what it shows, length, resolution, and any text, logo or border over the
   > picture. Add no introduction, notes or em dashes. No fan-made videos. Don't
   > bypass a refusal. Correct what proves wrong in the file. Work alone, without
   > sub-agents. Stop when fresh searches add nothing.

   Wait for it, then read the whole file. Leave the song, any reference and all
   downloads for later.
3. Find up to ten narratives in `./RESEARCH.md` that fit the request, the
   well-known ones and the ones few people know. A narrative is anything the
   footage in it can carry, not only an event. Tell each by its own facts, so it
   couldn't be about anyone else. Its title says what it is about, never how it
   should feel.

   ```text
   ## Story: <the subject's name, nothing else>

   <two to three sentences on the subject alone>

   **Narratives**
   - **<Title in Title Case>**: <what it is about, in one sentence>
   ```

   Don't rank them, recommend one or suggest a mood. Send exactly this, with
   nothing added, as your final message and end your turn. Don't continue until
   the user has settled what the piece is about and how it feels. Then say back
   what you understood.
4. Gather what Story settled first, and note every source. Get the named song's
   recordings, or songs that fit what Story settled, and check that each is the
   recording it claims to be. Don't bypass a refused download.
5. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run `sheet.py
   song`.
