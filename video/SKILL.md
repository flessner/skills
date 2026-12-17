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

A short vertical video set to a song, 1080x1920 at 30 fps, never over 90
seconds unless asked otherwise. Never use other people's edits.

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
   > quote or link, with its date and a source you opened. Only list, download
   > nothing. No fan-made videos. No headings, introduction, notes, comments,
   > ideas, em dashes or middle dots. Don't bypass a refusal. Work alone,
   > without sub-agents.

   Wait for all of them without searching or choosing a story yourself. Leave
   the song and any reference for later.

2. **Distill**: give one fresh sub-agent only this brief, in the same way:

   > Read every file in `./research/` whole and answer with a list about
   > <subject>, for someone who doesn't know it, in three parts:
   >
   > - First, without a title, ten key facts or figures from its life and from
   >   other works it appears in. One fact per line, as a note of a few words.
   > - **Narratives**: up to ten. Open with the stories anyone who knows the
   >   subject would tell first, then go on to what few people know.
   > - **Quotes**: up to five lines said by, to or about the subject that people
   >   still repeat or that say it best, word for word, in English too if they
   >   aren't, with who said them and when.
   >
   > Each narrative is a single scene or a longer stretch an edit could be
   > about, told in up to three short, readable, natural sentences, without a
   > title. No two share an idea. If the files hold a progression, something
   > tried, missed and tried again until its end, tell it step by step as one
   > story of its own, before any story that uses a part of it. Footage doesn't
   > matter yet. Use nothing from memory. Say what happened, never how it should
   > feel. Under each narrative and quote, put the lines it rests on, indented
   > and starting with `from:`. Download nothing. No em dashes or middle dots.

   Check every line against the files and correct only wrong facts.

3. **Focus**: send all of it word for word, without the `from:` lines:

   ```text
   ## Focus: <the subject's name, nothing else>

   - <fact or figure>

   **Narratives**
   - <narrative>

   **Quotes**
   - <quote, who said it and when>

   <What `story`, `mood` and `genre` do you want?, with all of the three the
   request leaves open, each as code, and not a word more>
   ```

   Send exactly this, colons included, with no links, no word about this skill
   and nothing added, as your final message and end your turn.

   The user picks the angle. They may answer with anything from the list, even
   one line. Say back the angle you understand from it, and ask for whatever is
   still open, until they have settled story, mood and genre. Never rank,
   recommend or offer a choice of any of them, here or in the message. The genre
   is the music's, and a named song or artist settles it, but never the story or
   the mood. Which song it is comes later, so don't ask.

   Leave the message out only if the request itself names the story and the
   mood, and a genre or a song. Then say back what you understood and go on.

4. **Enrich**: start at least five fresh sub-agents at once and divide between
   them what the settled story still needs: more footage, images and sound of
   exactly this, real songs in the settled genre unless the user named one, each
   with the words or the sound in it that meet the story, and more facts and
   quotes. Give each only this brief:

   > Read every file in `./research/` whole. For an edit about <subject>, the
   > user settled this: <what they settled, in their words>. Find what is
   > missing for exactly that, only this part: <part>. Search broadly, the
   > famous and what few people know, in local languages too if applicable.
   > Write plain lines to a new `./research/<name>.md`, each with a source you
   > opened. Only list, download nothing. No fan-made videos. No headings,
   > introduction, notes, comments, ideas, em dashes or middle dots. Don't
   > bypass a refusal. Work alone, without sub-agents.

5. **Draft**: give one fresh sub-agent only this brief:

   > Read every file in `./research/` whole. For an edit about <subject>, the
   > user settled this: <what they settled, in their words>. Find twelve
   > framings of it, so far apart that no two could lead to the same edit: whose
   > eyes it is seen through, what it follows or what it leaves out. The first
   > two are the takes most people would expect and love, the other ten are
   > unexpected. Each keeps all of what the user settled. Say what is seen and
   > heard in each that sets it apart from the others, and let that alone decide
   > how it ends. If two would play much alike, rethink one. Give each a
   > different song from the files that meets it, or the one the user named, and
   > the length it needs. An edit is short, around 30 seconds and never over 90,
   > unless the user asked otherwise. Answer with a numbered list, resting on
   > what the files hold. Work alone, without sub-agents. Download nothing. No
   > em dashes or middle dots.

   Draw one of the first two by chance with `shuf -i 1-2 -n 1` and four of the
   others with `shuf -i 3-12 -n 4`. Then start five fresh sub-agents at once,
   each with one framing and only this brief:

   > Read every file in `./research/` whole. For an edit about <subject> in <its
   > format>, turn this framing into a complete draft of the edit: <the framing,
   > word for word>. Write the whole edit, ready for production, to
   > `./drafts/<number>.md`: all that is seen and heard in it. Put its name at
   > the top, and under it a line of its own that reads `<m:ss> | <song> by
   > <artist>`. Count only on footage, images and sound the files list. Download
   > nothing. Work alone, without sub-agents. No em dashes or middle dots.

6. **Settle**: read all five drafts whole and send this:

   ```text
   ## Settle: <the subject's name, nothing else>

   **1. <name of the draft>**  
   <m:ss> | <song> by <artist>

   <a summary of the draft in readable, natural sentences, 80 to 120 words>

   **2. <name of the draft>**
   <and so on>

   Which draft do you want?
   ```

   Send exactly this, with two spaces after each name so the song stays on its
   own line, and nothing added, as your final message and end your turn.

   The user settles the edit. They may take a draft, mix several, change
   anything or bring their own. Say back what you understood, and ask for
   whatever is still open, until they have settled the song and what the edit
   tells and how. Never rank or recommend a draft, and never settle anything for
   them. What they settled before isn't asked again. Then end your turn. Build
   and download nothing.
