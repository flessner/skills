# Montage

Work with the user on the storyboard for a short vertical montage set to
a song. The user's request guides all six steps. Follow them in order.
Finish with `./BOARD.md` and `./MEDIA.md`.

Plan the storyboard without needing any media files. If media is missing,
describe what the viewer should see or hear and keep going.

The subject is enough to start research. If it is unclear, ask only
what the montage is about. Otherwise begin immediately. Take every
direction the user gave you and leave the rest open. Wait until the
interview to ask creative questions.

A montage needn't tell a story. Discover what might carry it in the
subject, the material or the way it is put together. Explore different
answers across the drafts wherever the user has left room.

Keep every message about creative decisions. Treat the requested imagery
as a direction for the storyboard. Never ask about or mention file
availability, uploads, who supplies material, or what happens later.
Skip process explanations. Research sources without downloading media.
Keep sourcing notes in the research and board.
Never settle a choice for them. Rank or recommend only when asked.

Use fresh sub-agents for independent work as described below, in batches
if needed. If unavailable, do their work yourself using the same briefs.

Look for material first where its maker, broadcaster, archive or owner published
it openly. Complete works, such as whole films, whole episodes or scans of books
and chapters, are never considered.

Work only in this folder and keep working files in `./.work/`. Never use
fan-made videos or other people's montages as footage, install system
packages or bypass a refusal. No em dashes or middle dots.

## 1. Research

If the user gave a style reference, study it in place where
possible. Record its path or link in `./research/reference/STYLE.md`.
Describe what you can observe about picture, colour, type, space, motion,
cuts and pace. If you cannot view it, record what the user said about it
and carry on. It guides the style. None of its pictures, words or music
go into the film.

Start seven or more independent searches in parallel.

- `subject`: what distinguishes it, including details easy to overlook
- `video`: footage, what it shows, length and resolution where known
- `images`: photos and stills, what they show and resolution where known
- `songs`: at least twelve real songs and what in each one's sound or
  words fits the subject or the imagery, or the song the request names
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

## 2. Frame

Give one fresh sub-agent the request and this brief.

> Read the notes in `./research/`. Work from the notes alone. Find every
> framing they support, at least five. A framing is a way of seeing the
> subject that can carry the whole montage. It can be entirely visual.
> Keep everything the request settles. If two would play much alike,
> count them as one. Say what carries each idea and how it comes through
> in picture, sound or time. Follow `./research/reference/STYLE.md` if
> present. Answer with a numbered list.

## 3. Draft

Make five drafts. Each has a written concept and one storyboard frame.
Draw five framings with `shuf -i 1-<how many there are> -n 5` and keep
that order for the interview. Give each a descriptive lowercase name
with hyphens, such as `wishes-on-paper`, and its own song or the one the
user names. Check source pages for evidence of the moments each idea
depends on. Distinguish an image you actually saw from one you hope to
find. Note uncertainties and plan alternatives where the user left room.

Write the links checked, what each shows and which draft it belongs to in
`./research/checked.md`. Keep alternative songs with their links in
`./research/songs.md`. Write each draft in `./drafts/<name>.md` with its
title, song and artist, and 50 to 70 words on what is seen and heard and
what is done to it. Describe the film itself, never how it should feel.
Use 1080x1920 at 30 fps unless the request says otherwise.

For the frames, start five fresh sub-agents in parallel. Give each one
written concept, its filename and only this brief.

> Sketch one storyboard frame for <the draft> in <the format>. The user
> asked for <the request>. Make the frame specific to this moment. Read
> `./research/reference/STYLE.md` if present. Work offline using local
> tools. Do not download anything or ask for files. Use pictures the user
> already supplied where appropriate. Otherwise show the composition with
> shapes, framing, light, colour and type. Never redraw existing artwork
> or footage. Include text only if the moment needs it. Save the frame as
> `./drafts/<name>.png` and working files in `./.work/<name>/`. Look at it
> and fix what is rough. Describe the frame in one line, making clear
> what any stand-ins represent. No em dashes or middle dots. Work alone.

Compare the five frames. If two share an idea in the picture, treatment
or text, have a fresh sub-agent remake one with the same brief after
seeing the other four. A common reference style is fine. If someone the
film is about appears in none of the frames, choose a draft that includes
them and have its frame remade the same way. Say who is missing.

Add each frame's final description to its draft. Save the five frames
side by side in order and numbered, at most 2000 pixels wide, as
`./drafts/comparison.png`.

## 4. Interview

The drafts are your material. Draw options from them and the research. Never
show the written drafts or ask the user to pick one.

Open the interview with `./drafts/comparison.png`. Show it with the image
tool, or link the file if the tool is unavailable. Number the five frames
in the same order, each with its image link and the line describing it.
Ask what draws the user in and what puts them off. The numbers are just
for discussing the pictures.

Let the drafts and research suggest the questions. In that message ask every
open creative question that does not depend on another answer. Include
song, length and anything still open from the request. Once
the song is settled, ask what the picture does with it. Follow the answers
where they lead. Leave out what the user settled or chose to leave open.
Keep going until the user has settled the direction of the film.
Say back in two sentences what you agreed.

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

Give a song as `[**<song>**](<link>), <artist>: <what in the sound or words
fits this idea>`. If the research has no link to it that was opened, look up its
official upload before you offer it.

## 5. Enrich

Once the user has settled the direction, revisit `./research/` with their
answers in hand. Search for new information about the details they added
or singled out. Add the findings and their sources to the relevant notes.

Focus on finding media for `./MEDIA.md`. For each moment the user wants,
check what the first search turned up and look for better sources and
missing shots. Follow image pages to full-size files. Find individual
watch pages or direct video links for the footage. Look for alternatives
where the user left room.

Update `./research/checked.md` with the links, what each shows, useful
timestamps and any gaps. Distinguish what you saw from what a description
claims. Preserve the user's decisions even if a source is missing.

## 6. Write

Write `./BOARD.md` from the interview and the enriched research.
Use as much present-tense prose as the film needs. Do not prescribe
timings or a sequence of shots unless the user did.

```text
# <title>
Format: <dimensions, frame rate and length, under 90 seconds if left open>

<the film, including what carries it and how it unfolds>

## Decided
<the user's firm choices in their words>

## Material
<what each essential image or recording should show or convey, with known
sources, references, uncertainties and any acceptable alternatives>
```

Record what they liked and disliked about the draft frames under Decided,
using the paths of the frames they mean. A frame is a rough guide. Distinguish
firm choices from ideas and leave open what they left open. Include any
reference and its style notes. Make the board understandable on its own.

Under Material, record what each source offers, useful times, uncertainties
and local paths. Keep song links and style references on the board.

Write `./MEDIA.md` last. List one URL per line under Images or Videos.
A script will fetch every link.

```markdown
## Images
- https://example.org/stills/morning.jpg

## Videos
- https://example.org/watch?v=123
```

Keep query strings intact. Include only public footage and images for this
edit. Leave out playlists, music, style references and files already on
hand. If there are no links to fetch, write just the headings.
