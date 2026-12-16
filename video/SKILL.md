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
   > about <subject>, for someone who doesn't know it, in four parts:
   >
   > - First, without a title, the facts and figures that matter most, in its
   >   own life and in other works, in at most fifteen lines of a few words.
   >   What belongs together shares a line. Name the greatest achievements, not
   >   only how many.
   > - **Narratives**: up to ten. Open with the stories anyone who knows the
   >   subject would tell first, each whole, from its beginning to its end, even
   >   when it shares events with another. Then go on to what few people know.
   > - **Quotes**: up to five lines said by, to or about the subject that people
   >   still repeat or that say it best, word for word, in English too if they
   >   aren't, with who said them and when.
   > - **Images**: up to five pictures the subject is recognised by or that stay
   >   with people, each in a few words.
   >
   > Each narrative is a single scene or a longer stretch an edit could be
   > about, told in one or two short, plain sentences, at most forty words,
   > without a title. Where what came before is part of it, tell that too. Say
   > who someone is when they first appear. No two share an idea. If the files
   > hold a progression, something tried, missed and tried again until its end,
   > tell it step by step as one story of its own, before any story that uses a
   > part of it. Footage doesn't matter yet. Use nothing from memory. Say what
   > happened, never how it should feel. Under each narrative, quote and image,
   > put the lines it rests on, indented and starting with `from:`. No em
   > dashes.

   Check every line against the files and correct only wrong facts. Send all of
   them word for word, without the `from:` lines:

   ```text
   ## Story: <the subject's name, nothing else>

   - <fact or figure>

   **Narratives**
   - <narrative>

   **Quotes**
   - <quote, who said it and when>

   **Images**
   - <image>

   <one short question that asks for what the request leaves open of `story`,
   `mood` and `genre`, each named as code, and says that anything from the list
   is a start>
   ```

   Send exactly this, colons included, with no links, no word about this skill
   and nothing added, as your final message and end your turn.

   The user picks the angle. They may answer with anything from the list, even
   one line. Say back the angle you understand from it, and ask for whatever is
   still open, until they have settled story, mood and genre. Never rank,
   recommend or offer a choice of any of them, here or in the message. The genre
   is the music's, and a named song settles it, but never the story or the mood.
   Which song it is comes later, so don't ask.

   Leave the message out only if the request itself names the story and the
   mood, and a genre or a song. Then say back what you understood and go on.
3. Gather what Story settled first, and note every source. Get the named song's
   recordings, or songs that fit what Story settled, and check that each is the
   recording it claims to be. Don't bypass a refused download.
4. Mine each file into its own folder (`--out sheets/<file>`). For video, run
   `sheet.py --shots` (`--overview` for long takes) and keep a timed log of
   picture, sound, watermarks and burned-in subtitles. For songs, run `sheet.py
   song`.
