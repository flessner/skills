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

1. Start at least five sub-agents at once: one for each part below, and one or
   more for areas that belong to this subject alone. The more general the
   request, the more areas it needs. Give each only the brief below, word for
   word, and none of this conversation:

   - `life`: life, family and environment
   - `career`: career, events and statistics
   - `news`: news, headlines, interviews and quotes
   - `media`: footage, photos and audio of all of it

   > Research <subject> from its origins to today, only this part: <part>.
   > Search broadly for what is out there, the famous and what few people know.
   > If applicable, search in local languages too. Write about 50 plain lines
   > to `./research/<name>.md`, then stop. One line is one fact or quote, with
   > its date and a source you opened. For media, one line is one link, with
   > what it shows, and its length and resolution where the page gives them. No
   > headings, introduction, notes or em dashes. No fan-made videos, downloads,
   > comments or ideas. Don't bypass a refusal. Work alone, without sub-agents.

   Wait for all of them without searching or choosing a story yourself, then
   read their files whole. Leave the song, any reference and all downloads for
   later.
2. Find up to ten narratives in the research that fit the request, the
   well-known ones and the ones few people know. A narrative is anything the
   footage in it can carry, not only an event. Tell each by its own facts, so it
   couldn't be about anyone else. Its title names something to be seen, never how
   it should feel.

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
3. Gather what Story settled first, and note every source. Get the named song's
   recordings, or songs that fit what Story settled, and check that each is the
   recording it claims to be. Don't bypass a refused download.
4. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run `sheet.py
   song`.
