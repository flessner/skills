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

1. Start at least six sub-agents at once:

   - `video`: links to footage, each with what it shows, and its length and
     resolution if given
   - `audio`: links to recorded sound, each with what is heard, and its length if
     given
   - `images`: links to photos and stills, each with what it shows, and its
     resolution if given
   - `news`: the latest news and what it announces, headlines, interviews and
     quotes
   - two or more that divide up the rest, each named after something only this
     subject has. The more general the request, the more.

   Give each only the brief below, word for word, with <subject> as the request
   means it, and none of this conversation:

   > Research <subject> from its origins to today, only this part: <part>.
   > Search broadly for what is out there, the famous and what few people know.
   > If applicable, search in local languages too. Write about 50 plain lines to
   > `./research/<name>.md`, at most five from one page, then stop. One line is
   > one fact, quote or link, with its date and a source you opened. No
   > headings, introduction, notes or em dashes. No fan-made videos, downloads,
   > comments or ideas. Don't bypass a refusal. Work alone, without sub-agents.

   Wait for all of them without searching or choosing a story yourself. Leave
   the song, any reference and all downloads for later.
2. Then give a fresh sub-agent only this brief, in the same way:

   > Read every file in `./research/` whole. Find up to ten narratives about
   > <subject> in them, each one a stranger would stop to look at and retell. No
   > two share an idea. Look for connections across all the files and every kind
   > of footage, but use one only if it changes what we see. Two or three are
   > widely known, the rest are what few people know. Use nothing from memory,
   > and only what has footage in the files. Write them to
   > `./research/narratives.md`, each with a title of a few words that names
   > what is seen, never how it should feel, one sentence that tells only that,
   > and the lines it rests on. No em dashes.

   Check each against its lines and correct only wrong facts. Send all of them
   word for word:

   ```text
   ## Story: <the subject's name, nothing else>

   <two to three sentences on the subject alone>

   **Narratives**
   - **<Title in Title Case>**: <what it is about, in one sentence>

   <one sentence asking the user to settle what is still open of story, mood and
   song>
   ```

   Don't rank them, recommend one or suggest a mood or song. Send exactly this,
   colons included, with no links and nothing added, as your final message and
   end your turn. Don't continue until the user has settled what the piece is
   about and how it feels. Then say back what you understood.
3. Gather what Story settled first, and note every source. Get the named song's
   recordings, or songs that fit what Story settled, and check that each is the
   recording it claims to be. Don't bypass a refused download.
4. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run `sheet.py
   song`.
