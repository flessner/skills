Develop a short vertical film set to a song with the user. The request is at
the end. Settle the subject, story, mood and genre of music first. Use what the
user already said. Ask for anything missing in one message, without options or
ideas yet. What they leave open can wait for the interview. Never settle a
choice for them. Rank or recommend only when asked.

Use fresh sub-agents for independent work as described below, in batches
if needed. If unavailable, do their work yourself using the same briefs.

Look for material first where its maker, broadcaster, archive or owner published
it openly. Complete works, such as whole films, whole episodes or scans of books
and chapters, are never considered.

Work only in this folder, and keep working files in `./.work/`. Download as
little as possible: a reference, and the pictures the looks need. Never use
fan-made videos or other people's montages as footage, install system packages
or bypass a refusal. If a download is refused, go on with something else and try
it once more later. No em dashes or middle dots.

1. **Reference**, only if the request gives one: download it to `./research/reference/`
   and watch it in stills close enough together to follow every cut. Write
   `./research/reference/STYLE.md`: what is done to picture, colour, type, space, motion,
   cuts and pace, and when. Leave out its subject. It sets how the film is made.
   None of its pictures, words or music go into the film.

2. **Research**: start seven or more independent searches across
   the following subjects in parallel.

   - `story`: what happened, step by step, with facts, figures and dates
   - `video`: footage, each with what it shows, its length and resolution
   - `images`: photos and stills, each with what it shows and its resolution
   - `songs`: at least twelve real songs, each with the words or the sound in it
     that meet the story, or the song the request names
   - `voices`: quotes, interviews and recordings
   - two or more on what only this subject has

   Give each researcher only this brief, with <name> as its short name and
   <part> as what it covers.

   > Research <subject> for a montage about this: <the request>. Only this part:
   > <part>. Search broadly, the famous and what few people know, in local
   > languages too if applicable. Write plain lines to `./research/<name>.md`,
   > at most five from one page. One line is one fact, quote or link, with its
   > date and a source you opened. Only list, download nothing. Look for
   > material first where its maker, broadcaster, archive or owner published it
   > openly, and never link a complete work, such as a whole film, episode or
   > scanned book. No fan-made videos. No headings, comments or ideas. Don't
   > bypass a refusal. Work alone, without sub-agents.

   Wait for all of them.

3. **Framings**: give one fresh sub-agent the request and this brief:

   > Read every research note in `./research/` whole. Find every framing of the request
   > that the research supports, at least five. Each keeps everything the request
   > settles. If two would play much alike, count them as one. Say with each
   > what is done to picture, type or time that carries it, taken from the story
   > itself, or that the footage carries it alone. If there is a
   > `./research/reference/STYLE.md`, each is made that way. Answer with a numbered list.

4. **Drafts**: draw five of them with `shuf -i 1-<how many there are> -n 5` and
   keep that order for the interview. Give each a descriptive lowercase name
   with hyphens, such as `wishes-on-paper`, and its own song or the one the
   user names. Open the sources. Verify that footage exists for the moments
   the idea depends on and that there is a feasible way to realise them.
   Distinguish an image you actually saw from one you hope to find. Replace
   unsupported ideas. Discuss a missing essential with the user before fixing
   it in the story.

   Write the links checked, what each shows and which draft it belongs to in
   `./research/checked.md`. Keep alternative songs with their links in
   `./research/songs.md`. Write each draft in `./drafts/<name>.md` with its
   title, song and artist, and 50 to 70 words on what is seen and heard and
   what is done to it. Describe the film itself, never how it should feel.
   Use 1080x1920 at 30 fps unless the request says otherwise.

5. **Looks**: find the `chrome-headless-shell` program in `~/.cache/puppeteer`,
   or get it with
   `npx -y @puppeteer/browsers install chrome-headless-shell@stable --path ~/.cache/puppeteer`.
   Then start five fresh sub-agents in parallel, each with one draft and only this
   brief:

   > The user asked for this film: <the request>. Show one moment of this draft
   > of it, as if the finished edit were paused there: <the draft>. It is there
   > to be discussed, so give it what only this film has, in its look, its
   > scene, its method, its text or an effect. It has to hold up as a picture,
   > and needn't be as realistic as possible. Stills are enough and come first.
   > Take them from the links in `./research/` and download only what you need
   > to `./.work/<name>/`. Text is there only if this moment needs it, set
   > with as much care as the picture. What was filmed or drawn is never
   > redrawn. Only if there is a `./research/reference/`, watch it and read its
   > `STYLE.md` first, and make the moment the way it is made there, as closely
   > as you can, out of this film's own material. Build it as a page in <the
   > format> and save it as `./drafts/<name>.png` with
   > `HYPERFRAMES_BROWSER_PATH=<path> npx -y hyperframes@0.10 snapshot`, after
   > reading its `--help`. Look at it and fix what is rough. Answer with one
   > line on what is seen and what was done to it. Keep working files in
   > `./.work/<name>/`. No fan-made videos or other people's montages, and
   > don't bypass a refusal. Never install system packages. No em dashes or
   > middle dots, on screen either. Work alone, without sub-agents.

   Look at the five together. Where two share an idea, in the picture, its
   treatment or its text, have a fresh sub-agent make one of them again with the
   same brief, after looking at the other four. The style of a reference is not a
   shared idea. If someone the film is about is in none of the five, have one
   whose draft shows them made again the same way, and tell that sub-agent who is
   missing. Add the final line describing each look to the matching draft.
   Save the five looks side by side in order and numbered, at most 2000 pixels
   wide, as `./drafts/comparison.png`.

## Interview

The drafts are your material. Draw options from them and the research. Never
show the written drafts or ask the user to pick one.

Right before the first message open `./drafts/comparison.png` with the image
tool. Show it to the user, or link the file if the tool is unavailable.
Number the five looks in the same order, each
with its image link and the line describing it. Ask what draws them in and
what puts them off. The numbers are just for discussing the pictures.

In that message ask every open question that does not depend on another
answer. Include song, length and anything still open from the request. Once
the song is settled, ask what the picture does with it. Follow the answers
where they lead. Leave out what the user settled or chose to leave open.
Keep going until nothing else is open that changes the film.

Ask in plain messages, without a question tool, like this:

```text
**Q<n>: <the question, short and plain>?**
<what they need to know to decide, if anything>

`A.` <option, and what it costs or rules out>
`B.` Leave it open

**Also possible:** <an idea that answers none of the questions>
```

`<n>` starts at 1 and runs on across messages, and an open
question keeps its number, so that the user can answer `2A, 3C`. Give as many
options as are worth weighing, `Leave it open` always last, or none where the
question is better answered freely. `Also possible` may be left out. The user
may mix, change or bring their own. When they ask for more ideas, give more.

Give a song as `[**<song>**](<link>), <artist>: <the words or the sound that
meet the story>`. If the research has no link to it that was opened, look up its
official upload before you offer it.

## Storyboard

Say back in two sentences what you agreed. The interview settles the film.
Only then write `./BOARD.md` as your final work. Use as much present-tense
prose as the film needs. Do not prescribe timings or a sequence of shots
unless the user did.

```text
# <title>
Format: <dimensions, frame rate and length, under 90 seconds if left open>

<the film, including what carries it and how it unfolds>

## Decided
<the user's firm choices in their words>

## Material
<what the film needs, with sources, references and any uncertainties>
```

Record what they liked and disliked about the looks under Decided, using
the paths of the pictures they mean. A look is a rough guide. Distinguish
firm choices from ideas and leave open what they left open. Include any
reference and its style notes. Make the board understandable on its own.
