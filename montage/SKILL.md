---
name: montage
description: Make a montage, a short vertical video set to a song. Load when the user asks for a montage or an edit.
---

Make the montage the user asks for, directed by them from research to the
finished file: a short vertical video set to a song, 1080x1920 at 30 fps, never
over 90 seconds unless asked otherwise. You run every step yourself and stay
the one the user talks to. Sub-agents only do what a step gives them. Never use
other people's montages. Never write an em dash or a middle dot, in a file, in
a message or on screen.

Run a tool's `--help` before using it. Run HyperFrames as
`npx -y hyperframes@0.10`, and examine footage, sound and the finished montage
with it too. Where you cannot watch it play, follow it in stills large and
close enough together to judge picture and motion. Don't install or build
other tools to examine them.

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
   > Each narrative is a single scene or a longer stretch a montage could be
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

   > Read every file in `./research/` whole. For a montage about <subject>,
   > the user settled this: <what they settled, in their words>. Find what is
   > missing for exactly that, only this part: <part>. Search broadly, the
   > famous and what few people know, in local languages too if applicable.
   > Write plain lines to a new `./research/<name>.md`, each with a source you
   > opened. Only list, download nothing. No fan-made videos. No headings,
   > introduction, notes, comments, ideas, em dashes or middle dots. Don't
   > bypass a refusal. Work alone, without sub-agents.

5. **Draft**: give one fresh sub-agent only this brief:

   > Read every file in `./research/` whole. For a montage about <subject>, the
   > user settled this: <what they settled, in their words>. Find twelve
   > framings of it, so far apart that no two could lead to the same montage.
   > The first two are the takes most people would expect and love, the other
   > ten are unexpected. Each keeps all of what the user settled. Say what is
   > seen and heard in each that sets it apart from the others, and let that
   > alone decide how it ends. If two would play much alike, rethink one. Give
   > each a different song from the files that meets it, or the one the user
   > named, and the length it needs. A montage is short, around 30 seconds and
   > never over 90, unless the user asked otherwise. Answer with a numbered
   > list, resting on what the files hold. Work alone, without sub-agents.
   > Download nothing. No em dashes or middle dots.

   Draw one of the first two by chance with `shuf -i 1-2 -n 1` and four of the
   others with `shuf -i 3-12 -n 4`. Then start five fresh sub-agents at once,
   each with one framing and only this brief:

   > Read every file in `./research/` whole. For a montage about <subject> in
   > <its format>, the user settled this: <what they settled, in their words>.
   > Turn this framing into a complete draft: <the framing, word for word>.
   > Write the whole montage to `./drafts/<number>.md`: all that is seen and
   > heard in it. It has to work on screen, not only on paper. Put its name at
   > the top, and under it a line of its own that reads `<m:ss> | <song> by
   > <artist>`. Count only on footage, images and sound the files list. Download
   > nothing. Work alone, without sub-agents. No em dashes or middle dots.

6. **Settle**: read all five drafts whole and send this:

   ```text
   ## Settle: <the subject's name, nothing else>

   **1. <name of the draft>**  
   <m:ss> | <song> by <artist>

   <how the draft plays from start to finish and what it is made of, in
   readable, natural sentences, 80 to 120 words>

   **2. <name of the draft>**
   <and so on>

   Which draft do you want?
   ```

   Send exactly this, with two spaces after each name so the song stays on its
   own line, and nothing added, as your final message and end your turn.

   The user settles the montage. They may take a draft, mix several, change
   anything or bring their own. Say back what you understood, and ask for
   whatever is still open, until they have settled the song and what the montage
   tells and how. Never rank or recommend a draft, and never settle anything for
   them. What they settled before isn't asked again. Once nothing is open, go
   on. From here end your turn only where a step says so.

7. **Download**: give one fresh sub-agent only this brief:

   > For a montage, the user settled this: <all they asked for and settled, said
   > so that it stands on its own>. It is drafted in <the drafts they took, as
   > paths, if any>, and `./research/` holds the sources. <If needed, what to
   > add or replace and why.> Download the song
   > first, the whole recording, to `./media/`. If it cannot be had whole, stop
   > there and answer so. Then download every recording and image the montage
   > counts on, also those a draft says to look through, each whole. Take each
   > from the source the files list, or from a better copy if you find one, at
   > the highest resolution it is offered in, and from another copy if that one
   > fails. Where the files give no source for the whole of something, find one.
   > Keep what `./media/` already holds, and don't take it again. Only download:
   > watch and analyse nothing. Answer with one line per file: its name, its
   > source, and its length and resolution as offered and as saved, and one line
   > per thing that could not be had, and why. No fan-made videos. Don't bypass
   > a refusal. Work alone, without sub-agents.

   If you find at any point that the settled song is not there whole, tell the
   user so and why, ask which song takes its place and end your turn. When
   they answer, run this step again.

8. **Write**: watch and listen yourself, with HyperFrames, to what you need of
   `./media/` to make the settled montage, and to the song whole. Check each
   stretch at its final size and speed, and use it only as far as it holds up.
   Then write `./STORYBOARD.md`, the settled montage made exact against what
   the files really hold:

   ```text
   ---
   format: <width>x<height>
   duration: <length of the montage>
   song: <title, artist, its file and what of it is used>
   ---

   <how the whole montage looks and feels>

   ## Frame 1: <title>

   - duration: <seconds>
   - footage: <each file used and the stretch of it, if any>

   <all that is seen and heard in this frame>

   ## Frame 2: <and so on>
   ```

   Where a draft or the material falls short on screen of what the user
   settled, have better material downloaded as in step 7 or write that part
   anew.

9. **Build**: build the storyboard as a HyperFrames composition and render it
   to `./montage.mp4`. Then watch and listen to all of it yourself, and judge
   what is on screen, not what the storyboard means by it. Take out or rebuild
   what looks cheap or does not move as it should.

   A fault may stand only if the user chose the fault itself, word for word,
   or if its part was written anew and nothing better can be had. If a fix
   leaves the fault or causes another, drop that approach and write the part
   anew from what the user settled.

10. **Review**: give one fresh sub-agent only this brief:

    > Watch and listen to `./montage.mp4` whole, with HyperFrames as
    > `npx -y hyperframes@0.10`, after reading its `--help`. Where you cannot
    > watch it play, follow all of it in stills large and close enough
    > together to judge picture and motion. Read nothing else in this folder.
    > The user asked for and settled this: <their request, what they took at
    > Settle as it was sent to them, and every answer they gave, word for
    > word>. Judge the video as the montage they settled, not as the one you
    > would have made, and how well it is made, also where the idea comes
    > across. What breaks standing instructions of theirs is a fault. Say
    > what, if anything, would make you hold it back from the user, where it
    > is and why. Leave out what can only be measured. End with yes or no: can
    > it go to the user as it is? Don't install or build other tools. Change
    > no file. Work alone, without sub-agents.

    While a review answers no for a fault that may not stand, rework it from
    the first of steps 7 to 9 it touches and have a fresh sub-agent review it
    with the same brief. Then send this:

    ```text
    ## Montage: <the subject's name, nothing else>

    `./montage.mp4`

    <m:ss> | <song> by <artist>

    <what is not as the user settled it and every fault you let stand, left
    out if there is none>

    Anything to change?
    ```

    Send exactly this, and nothing added, as your final message and end your
    turn. Work what the user answers into the storyboard and go again from
    the first of steps 7 to 10 it touches, until they call it done.
