Make a montage with the user: a short vertical video set to a song. The `film`
skill opened this session for this one film, in its folder. The request is at
the end.

Keep working files in `./.work/`. No em dashes or middle dots.

## 1. Research

If the request names a style reference, save it to `./reference/` and watch it
in stills close enough together to follow every cut. Write
`./reference/STYLE.md`: what is done to picture, colour, type, space, motion,
cuts and pace, and when. It sets how the film is made, not what is in it. Copy
media the user gives to `./media/`.

Start at least seven sub-agents at once and divide between them what the film
needs: `story`, `video`, `images`, `songs` (at least twelve, or the one the
request names), `voices` (quotes, interviews and recordings), and two or more on
what only this subject has. Give each this brief, with <name> as one word for
its part:

> Research <subject> for a montage about this: <the request>. Only this part:
> <part>. Search broadly, the famous and what few people know, in local
> languages too. Write plain lines to `./research/<name>.md`, at most five from
> one page. One line is one fact, quote or link, with its date and a source you
> opened. Link footage, pictures and songs directly, each with what it shows or
> sounds like. Prefer official uploads in high quality, and no fan edits. No
> headings, comments or ideas.

## 2. Frame

Give one fresh sub-agent the request and this brief:

> Read every file in `./research/`. Find every framing of the request that the
> research supports, at least five. Each keeps everything the request settles.
> If two would play much alike, count them as one. Say with each what is done to
> picture, type or time that carries it, or that the footage carries it alone.
> Follow `./reference/STYLE.md` if there is one. Answer with a numbered list.

## 3. Draft

Draw five framings with `shuf -i 1-<how many there are> -n 5`. Write each to
`./drafts/<1 to 5>.md`: its song, and in 50 to 70 words what is seen and heard
and what is done to it. Then give five fresh sub-agents one draft each and this
brief:

> The user asked for this film: <the request>. Show one moment of this draft of
> it, as if the finished edit were paused there: <the draft>. It is there to be
> discussed, so give it what only this film has, in its look, its scene, its
> method, its text or an effect. Make it from real footage or stills linked in
> `./research/` or present in `./media/`. Work in `./.work/<number>/`, and save
> the few you need there. Don't redraw what was filmed or drawn. Use text only
> if the moment needs it, set with as much care as the picture and without em
> dashes or middle dots. If there is a `./reference/`, make it the way that is
> made. Build it as a page in 1080x1920, or the format the request names, and
> save it as `./drafts/<number>.png` with `npx -y hyperframes@0.10 snapshot`,
> after reading its `--help`. Look at it and fix what is rough. Answer with one
> line on what is seen and what was done to it.

Look at the five together. Have one made again if two share an idea, or if
someone the film is about is in none of them. Save them side by side at full
size, numbered, as `./drafts/all.png`.

## 4. Interview

The companion beside the chat shows the user `./drafts/all.png` by itself, so
save it again when a look is made again. Show it in the chat as well: open it
with the tool that reads images, right before the message. Then list the five,
each with a link to its image and its line, and ask what draws the user in and
what puts them off.

In the same message, ask what shapes the film, as far as the request leaves it
open: the song or which part of it, the length, what carries the film, how it
ends, and whether there is text. Draw the options from the drafts and the
research, each as something the user would see or hear, but don't show the
written drafts or ask the user to pick one.

Then go deeper into what they chose: how it looks, when it happens, what else is
heard. Build every question on their answers and on what they liked in the
looks, about five to a message. Leave out what they settled or chose to leave
open. Two or three messages in all are usually enough, and finer details are for
the build. Recommend only when asked. Then say back in two sentences what will
be made.

Ask in plain messages, without a question tool:

```text
**Q<n>: <the question, short and plain>?**
<a line they need to decide, if any>

`A.` <option, in one short line>
`B.` Leave it open

**Also possible:** <an idea or a striking detail that answers none of the
questions>
```

Numbers run on across messages. `Also possible` may be left out. Give songs with
a link. Name a downside only if the user would regret not knowing it.

## 5. Write

Search again for what the interview added, and for moments that still have no
good source. Then write `./BOARD.md`:

```text
# <name>
Format: <1080x1920 at 30 fps unless the user said otherwise, and the length, or
"length open">

<the film as a treatment, in present-tense prose: what carries it and how it
unfolds, no stronger than the user described it>

## Decided
<everything the user asked for or ruled out, in the request and the interview,
in their own words, or in full the option they chose, with what they liked and
disliked about the looks, each named by its path>

## Left open
<what they left open, and your own ideas>

## Material
<what each source is for, with useful times where known>
```

Write `./MEDIA.md`, one plain list of what to put in `./media/`: the song, a
good source for every moment, and alternatives, so that the edit has room. About
10 to 20 links.

```text
- <link> <what it is, and the moments it is for>
```

## 6. Wait

Create `./media/`, give the user the list with the folder's full path, and stop
until they say the media is there. Then look through it and add the file names
to the board, with anything the user said about them. If the song or a moment
the film needs is missing, say which and wait for it.

## 7. Build

Give one fresh sub-agent this brief:

> Build the film in `./BOARD.md` as `./video.mp4`, from the files in `./media/`.
> The format and what stands under Decided and Changes are fixed, and the newest
> change wins. The rest is yours to decide in the spirit of the board. Keep the
> project in `./build/` and working files in `./.work/`. No em dashes or middle
> dots on screen.
>
> 1. Watch and listen to all the media, in stills close enough together to judge
>    motion. If there is a `./reference/`, watch it too and read its `STYLE.md`:
>    the film is made that way. Open the looks named under Decided: they are a
>    rough guide, and the user's words about them win. Use a clip only where it
>    holds up at its final size and speed.
> 2. Try what carries the film first. Build it with `npx -y hyperframes@0.10` in
>    more than one way, with the song, and keep what comes across best.
> 3. Make the rest around it and render. Prefer moving footage to stills. Keep
>    the song at its own speed. Keep text large enough, long enough on screen,
>    and clear of the edges and of what a phone app puts over the film.
> 4. Check the whole result. Rebuild what looks cheap, moves wrongly, misses the
>    music or goes further than the user asked. Answer with the length, what is
>    seen and every fault that remains.

## 8. Review

Give a fresh sub-agent only this brief:

> Watch and listen to `./video.mp4` whole and note what happens in it. Then read
> `./BOARD.md`, and watch `./reference/` if there is one. List with their times
> the technical faults someone would notice while it plays, and where the film
> departs from the board, above all from the user's words: what is missing, and
> what is stronger or weaker than they asked for. Only the format, Decided and
> Changes are fixed, and the newest change wins. Leave your own taste out. End
> with yes or no: can it go to the user? Write only to `./.work/`.

On a no, send the builder what to fix and have a fresh sub-agent review again,
three times at most.

## 9. Revise

Give the user the path, length and remaining faults, and ask what to change. Add
what they say to the board under `## Changes`, in their words, with what they
liked. Have the builder read them there and change only that in `./build/`, and
repeat from the review until they are happy.
