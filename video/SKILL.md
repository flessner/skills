---
name: video
description: Make a short video set to a song, which the person directs at two stops, Story and Form. Load when the user asks for a short video, an edit or a fan edit set to a song.
---

This skill makes a short video with the person who asked for it. They direct it
at two stops: at Story they settle what the piece is about and how it feels, at
Form the song and the form. The session researches, gathers and makes the piece.
It works from the conversation, and nothing of an earlier piece is read or
reused. No model judges the piece in the person's place.

## Defaults

Used unless the request or the settled form says otherwise.

- Frame: 1080x1920 at 30 fps
- Length: the stretch of the song settled at Form

## Steps

1. Research the subject the request names, leaving its song and any reference
   for later, in its own languages, past the first page of results, from
   independent sources: its whole course from its beginning to today, not only
   the recent or the famous; its highs and lows; the people, rivals and
   relationships the sources connect, followed back and forward to see how each
   developed; how the press reported it at the time and how the public took it,
   in headlines, interviews, forums and social posts. Each finding goes into a
   notes file with its source and its date where it has one. Nothing is
   downloaded yet, and other people's edits are not studied.
2. Story: a stop, as [Stops](#stops) gives it.
3. Gather material of any kind the piece could use, first for what Story
   settled, noting each source: searched for on video sites, broadcasters' and
   archives' pages and social media, in the subject's languages (on video sites,
   `yt-dlp --flat-playlist --print "%(channel)s | %(title)s |
   %(duration_string)s | %(webpage_url)s" "ytsearch20:<query>"`; a page's
   formats with `yt-dlp -F <url>`), downloaded with `yt-dlp`, with any reference
   the person gave; and the named song's recordings, or else songs that fit the
   feel, found by searching from this piece's research and the person's words,
   not recalled. A recording is checked to be the version it is named as: whose
   upload it is, and its length beside the release's. A site that refuses a
   download is not worked around.
4. Mine each file into its own `--out sheets/<file>`. Video: `sheet.py --shots`
   (`--overview` for long takes) and a timed log of what is seen and heard, its
   source facts, watermarks and burned-in subtitles. Songs: `sheet.py song`,
   and where they have lyrics, a transcript of the whole recording (`npx -y
   hyperframes@0.10 transcribe`) with the synced lyrics placed on it
   (`words.py <song> --find "<artist> <title>" --transcript <transcript.json>
   --transcript-at 0 --out sheets/<file>/words.json`), so that what is said
   about them is timed on the recording itself.
5. Form: a stop, as [Stops](#stops) gives it.
6. Make: gather what the settled form still needs, then make it, its own
   elements included, in HyperFrames (`npx -y hyperframes@0.10 docs`, read for
   how to build, not for what to make), and mix its sound there. Video that is
   used is first cut to a clip that starts at 0 at a constant rate, and the song
   to a lossless file that starts at 0; an edge given roughly is set where no
   word is sung, unless the form wants the cut. Where the form times anything to
   the beat, beats come from `npx -y hyperframes@0.10 beats <song> --json`,
   checked against the onsets of `sheet.py song <song> --beats <beats.json>`
   first, since a tempo can be found half or double.
7. Look at the whole render in order against what was settled, then closely:
   consecutive frames around every cut, every fast move and every moment the
   person named (`sheet.py render.mp4 --range`), its sound (`sheet.py song
   render.mp4 --cuts render.mp4`) beside the song's over the same stretch, and
   `check.py` with the piece's `--size`, `--fps` and `--length`. Fix faults and
   departures from what was settled, and look again.
8. Deliver `render.mp4` in the folder the session works in, with this message:

   ```text
   ## <the piece>
   render.mp4, <length>, <width>x<height>
   **Made from**
   - <source>, <what was taken from it>
   **Decided alone**
   - <each choice nobody settled, and each item handed to the session>
   ```

## Stops

A stop is one message, its form with nothing before or after it, and then the
session waits for the reply. It asks nothing and offers nothing: no questions,
no options, no proposal, no plan, no handing a choice back, and no prompt for
what to reply or send. It names no default and does not describe a reference the
person gave.

Story shows the course of the subject or subjects as the research found it, in
this form:

```text
## Story: <the subject's name or names alone>

<a vita of at most three sentences>

**Events**
- <date> <event>

**Characters**
- <name>, <what they were to the subject>
```

- Events are what is notable in its own right across the whole course of each
  subject, whether or not a piece could use it, at most 100 with no target,
  fewer where there is less, in one list in date order, with no groups, headings
  or remarks between them. A date is written `YYYY-MM-DD`, or as much of it as
  is known. An event is one thing that happened, in one sentence of at most 20
  words: who did what, and where and the result as a figure where they apply. It
  reads correctly with every other line removed, refers to none of them, and
  makes clear which subject it means; it gives no cause, meaning or feeling, and
  what someone thought, felt or wrote appears only in their own quoted words,
  with the speaker or source named.
- Characters are at most 12 people, animals, teams or organisations with a name,
  one to a line, each named in at least one event, in the order they first
  appear. What they were to the subject or subjects is at most eight words,
  without a verb or a date. No subject is listed, nor a crowd, the public or the
  press.
- Form begins `## Form: <the subject's name or names alone>` and shows the
  gathered material, each with its sheet, and, unless the song is named, at
  least five songs that fit the feel, each with its recording, version, source
  and sheet, and where its words bear on what the piece is
  about, timed and in the session's words.
- Story locks what the piece is about, beyond naming its subject, and how it
  feels, in the person's own words; it is skipped only when the request states
  both, never inferred from a song or a reference. Form locks the song, which
  recording; its stretch, from and to; and the form: what becomes of the
  picture, whether words are on screen and what they do, and how it moves. It
  is never skipped.
- The work goes on past a stop only when every item that stop locks has an
  answer from the person. After a reply, the session asks only about such an
  item still open or what it could not follow, and waits again. An item the
  person hands to the session is decided from this piece's finds and the
  person's words. What they say beyond the items, such as a
  critique, is followed.

## Craft

- Where smooth slow motion is wanted, the shot is cut at its source's rate: its
  distinct frames a second (`sheet.py`) times its speed must reach the piece's
  rate, or frames repeat.
- Of two copies of the same material, the sharper is taken.
- A cut or a move is judged from consecutive frames, never from one still.
- Pixel positions for a crop or for a tool are read off `sheet.py --at <time>
  --grid`.
- Every piece of sound gets a fade of a few milliseconds at each edge it is cut
  at, unless an abrupt edge is meant. A mix that peaks too high is turned down
  as a whole, not limited.
- `check.py` exits 1 on a fault of the file or of its input. `--beats
  <beats.json> --from <from>` measures cuts against the beat where the form
  times them to it.

The tools in `scripts/` each explain themselves with `--help`. They need
ffmpeg, numpy and opencv, and `matte.py` also rembg.
