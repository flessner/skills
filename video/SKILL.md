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

1. Start at least seven sub-agents at once:

   - `general`: its whole life or history, with the key events, highs and lows,
     results, facts and figures
   - `video`: links to footage, each with what it shows, and its length and
     resolution if given
   - `images`: links to photos and stills, each with what it shows, and its
     resolution if given
   - `news`: the latest news and what it announces, headlines, interviews and
     quotes
   - `works`: its life in other works and in popular culture
   - two or more that divide up the rest, each named after something only this
     subject has. The more general the request, the more.

   Give each only the brief below, word for word, with <subject> as the request
   means it, and none of this conversation:

   > Research <subject> from its origins to today, only this part: <part>.
   > Search broadly for what is out there, the famous and what few people know.
   > If applicable, search in local languages too. Write plain lines to
   > `./research/<name>.md`, at most five from one page. One line is one fact,
   > quote or link, with its date and a source you opened. No headings,
   > introduction, notes or em dashes. No fan-made videos, downloads, comments
   > or ideas. Don't bypass a refusal. Work alone, without sub-agents.

   Wait for all of them without searching or choosing a story yourself. Leave
   the song, any reference and all downloads for later.
2. Then give a fresh sub-agent only this brief, in the same way:

   > Read every file in `./research/` whole and write `./research/story.md`
   > about <subject>, in three parts:
   >
   > - First, without a title, the facts and figures that matter most, in its
   >   own life and in other works: only what fits a quick view, in lines of a
   >   few words. What belongs together shares a line. Name the greatest
   >   achievements, not only how many.
   > - **Known**: up to five narratives that anyone who knows the subject would
   >   expect.
   > - **Little Known**: up to five narratives that few people know.
   >
   > Each is a single scene or a longer stretch an edit could be about, told in
   > one or two short, plain sentences, at most forty words, without a title.
   > Where it only matters because of what led to it, tell that too. No two
   > share an idea. Look for connections across all the files, but use one only
   > if it makes a better story. Footage doesn't matter yet. Use nothing from
   > memory. Say what happened, never how it should feel. Under each, put the
   > lines it rests on, indented and starting with `from:`. No em dashes.

   Check every line against the files and correct only wrong facts. Send all of
   them word for word, without the `from:` lines:

   ```text
   ## Story: <the subject's name, nothing else>

   - <fact or figure>

   **Known**
   - <narrative>

   **Little Known**
   - <narrative>

   <one short question that asks the user for what the request leaves open of
   `story`, `mood` and `genre`, each named as code>
   ```

   The genre is the music's, and a named song settles it. Which song it is
   comes later, so don't ask. Don't rank them, recommend one or suggest a mood,
   genre or song. Send exactly this, colons included, with no links and nothing
   added, as your final message and end your turn. Don't continue until the user
   has settled what the piece is about and how it feels, at least by genre. Then
   say back what you understood.

   If the request already settles this, don't send or ask it. Say back what
   you understood and go on.
3. Gather what Story settled first, and note every source. Get the named song's
   recordings, or songs that fit what Story settled, and check that each is the
   recording it claims to be. Don't bypass a refused download.
4. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run `sheet.py
   song`.
