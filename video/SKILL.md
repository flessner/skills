---
name: video
description: Make videos and edits.
---

Make the video the user asks for, directed by them from research to the finished
file. Each section below is one style of video, with its own steps. You run
every step yourself and stay the one the user talks to. Sub-agents only do what
a step gives them. Never write an em dash or a middle dot, in a file, in a
message or on screen.

Run a tool's `--help` before using it. Run HyperFrames as
`npx -y hyperframes@0.10`.

## Edit

A vertical video, 1080x1920 at 30 fps unless asked otherwise, set to a song.
Never use other people's edits.

1. **Research**: start at least seven sub-agents at once:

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
   > quote or link, with its date and a source you opened. Only list, never
   > download anything, not even to look at it. No fan-made videos. No headings,
   > introduction, notes, comments, ideas, em dashes or middle dots. Don't
   > bypass a refusal. Work alone, without sub-agents.

   Wait for all of them without searching or choosing a story yourself. Leave
   the song and any reference for later.
2. **Distill**: give one fresh sub-agent only this brief, in the same way:

   > Read every file in `./research/` whole and answer with a list about
   > <subject>, for someone who doesn't know it, in four parts:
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
   > put the lines it rests on, indented and starting with `from:`. No em dashes
   > or middle dots.

   Check every line against the files and correct only wrong facts.
3. **Focus**: send all of it word for word, without the `from:` lines:

   ```text
   ## Focus: <the subject's name, nothing else>

   - <fact or figure>

   **Narratives**
   - <narrative>

   **Quotes**
   - <quote, who said it and when>

   **Images**
   - <image>

   <What `story`, `mood` and `genre` do you want?, with all of the three the
   request leaves open, each as code, and not a word more>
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
4. **Enrich**: start at least three fresh sub-agents at once and divide between
   them what the settled story still needs: more footage, images and sound of
   exactly this, real songs in the settled genre unless the user named one, each
   with the words or the sound in it that meet the story, and more facts and
   quotes. Give each only this brief:

   > Read every file in `./research/` whole. For an edit about <subject>, the
   > user settled this: <what they settled, in their words>. Find what is
   > missing for exactly that, only this part: <part>. Search broadly, the
   > famous and what few people know, in local languages too if applicable.
   > Write plain lines to a new `./research/<name>.md`, each with a source you
   > opened. Only list, never download anything, not even to look at it. No
   > fan-made videos. No headings, introduction, notes, comments, ideas, em
   > dashes or middle dots. Don't bypass a refusal. Work alone, without
   > sub-agents.
5. **Pitch**: give one fresh sub-agent only this brief:

   > Read every file in `./research/` whole. For an edit about <subject>, the
   > user settled this: <what they settled, in their words>. Find twelve
   > framings of it, so far apart that no two could lead to the same edit: whose
   > eyes it is seen through, what it follows or what it leaves out. The first
   > two are the takes most people would expect and love, the other ten are not.
   > Give each a real song from the files that meets it, or the one the user
   > named, and a look of its own in a few words. No song and no look twice.
   > Answer with a numbered list, each in one or two plain sentences with its
   > song and look, resting on what the files hold. Work alone, without
   > sub-agents. No em dashes or middle dots.

   Keep the first two and draw three more by chance with `shuf -i 3-12 -n 3`.
   Then start five fresh sub-agents at once, each with one framing and only this
   brief:

   > Read every file in `./research/` whole. For an edit about <subject>, the
   > user settled this: <what they settled, in their words>. Turn this framing
   > into one idea for the edit: <framing, its song and look>. Write it to
   > `./pitches/<number>.md`: its name in a few words, the song and its artist,
   > and five short, plain sentences, at most 120 words, on what the edit tells
   > and how. Say which moments it shows, what it looks like and its colour,
   > what we read on screen and how it feels to watch, all of it grown from this
   > framing. Rest it on footage, images, quotes and sound in the files and on
   > the words of the song, and put the lines it rests on below it, each
   > starting with `from:`. Don't name parts, such as an opening, a peak or an
   > ending. Work alone, without sub-agents. No em dashes or middle dots.
6. **Settle**: send all five, word for word, without the `from:` lines:

   ```text
   ## Settle: <the subject's name, nothing else>

   **1. <name of the idea>**

   <song, artist>

   <what it tells and how, in five short sentences>

   **2. <name of the idea>**

   <and so on>

   Which idea do you want?
   ```

   Send exactly this, blank lines included, with nothing added, as your final
   message and end your turn.

   The user settles the edit. They may take an idea, mix several, change
   anything or bring their own. Say back what you understood, and ask for
   whatever is still open, until they have settled the song and what the edit
   tells and how. Never rank or recommend an idea, and never settle anything for
   them. What they settled before isn't asked again.
7. **Draft**: write `./STORYBOARD.md` yourself, as the finished version of
   exactly what the user settled, in the HyperFrames format:

   ```text
   ---
   format: <width>x<height>
   duration: <length of the edit>
   message: <what the edit is about, in one sentence>
   song: <title, artist>
   ---

   <what holds for the whole edit, as settled: its look, colour, words on
   screen and feel>

   ## Frame 1: <title>

   - scene: <what we see>
   - duration: <seconds, such as 2.5s>
   - transition_in: <how it follows from the frame before>
   - reads: <words on screen and when, left out if there are none>
   - sound: <the part of the song, a voice, a call, or silence>

   <the idea of this frame, so a builder can make it as the user meant it>
   ```

   Fill in only what a builder needs and the user left unsaid, such as times.
   Name a certain picture or clip only if the idea rests on it. Which footage is
   used, and which part of it, is up to the builder, who has `./research/`.
   Don't add a look, an effect, a changed speed or a word on screen they didn't
   settle. The format's other fields belong to the builder too. Then tell the
   user it is finished and end your turn. Build and download nothing.
