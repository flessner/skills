Research and draft a montage: a short vertical video set to a song. The request
is at the end.

Work only in this folder, and keep working files in `./work/`. Download as
little as possible: a reference, and the few seconds each look needs. Never use
other people's montages as footage, install system packages or bypass a refusal.
If a download is refused, go on with something else and try it once more later.
No em dashes or middle dots.

Use what is in `./media/` already: look at all of it first, list it in
`./research/checked.md` with what it shows, and build the drafts and looks on
it, also where it is still pictures. If you can't or won't get something the
request needs, go on with the rest and end with exactly what is missing.

1. **Reference**, only if the request gives one: download it to `./reference/`
   and watch it in stills close enough together to follow every cut. Write
   `./reference/STYLE.md`: what is done to picture, colour, type, space, motion,
   cuts and pace, and when. Leave out its subject. It sets how the film is made.
   None of its pictures, words or music go into the film.

2. **Research**: start at least seven sub-agents at once and divide between
   them what the requested story needs:

   - `story`: what happened, step by step, with facts, figures and dates
   - `video`: footage, each with what it shows, its length and resolution
   - `images`: photos and stills, each with what it shows and its resolution
   - `songs`: at least twelve real songs, each with the words or the sound in it
     that meet the story, or the song the request names
   - `voices`: quotes, interviews and recordings
   - two or more on what only this subject has

   Give each only this brief, with <name> as its short name and <part> as what
   it covers:

   > Research <subject> for a montage about this: <the request>. Only this
   > part: <part>. Search broadly, the famous and what few people know, in
   > local languages too if applicable. Write plain lines to
   > `./research/<name>.md`, at most five from one page. One line is one fact,
   > quote or link, with its date and a source you opened. Only list, download
   > nothing. No fan-made videos. No headings, comments or ideas. Don't bypass
   > a refusal. Work alone, without sub-agents.

   Wait for all of them.

3. **Framings**: give one fresh sub-agent the request and this brief:

   > Read every file in `./research/` whole. Find every framing of the request
   > that the research supports, at least five. Each keeps everything the request
   > settles. If two would play much alike, count them as one. Say with each
   > what is done to picture, type or time that carries it, taken from the story
   > itself, or that the footage carries it alone. If there is a
   > `./reference/STYLE.md`, each is made that way. Answer with a numbered list.

4. **Drafts**: draw five of them with `shuf -i 1-<how many there are> -n 5` and
   number the drafts in the order drawn. Give each a song from the files, or the
   one the request names or that is in `./media/`. Check with
   `uvx yt-dlp --simulate` or by opening the page that each one's song and main
   footage can be had. Replace what can't, except what the request names: keep
   that and say in `./DRAFTS.md` that it was refused. Write the links you
   checked to `./research/checked.md`, one per line with its draft and what it
   is, and the five drafts to `./DRAFTS.md`:

   ```text
   Format: 1080x1920, 30 fps

   ## <1 to 5>. <name>
   <song> by <artist>
   <what is seen and heard, and what is done to it, 50 to 70 words>

   ## Songs
   <other songs that fit, each with its link>
   ```

   Say what is seen and heard, never how it should feel. A format or length in
   the request replaces the one on the Format line.

5. **Looks**: find the `chrome-headless-shell` program in `~/.cache/puppeteer`,
   or get it with
   `npx -y @puppeteer/browsers install chrome-headless-shell@stable --path ~/.cache/puppeteer`.
   Then start five fresh sub-agents at once, each with one draft and only this
   brief:

   > The user asked for this film: <the request>. Show one real scene of this
   > draft of it as it would look in the finished edit: <the draft>. Take the
   > frame from the files in `./media/` that `./research/checked.md` lists. If
   > none suits the scene, take it from moving footage it links to, and download
   > only the few seconds you need to `./media/<number>/`, with `uvx yt-dlp` or
   > `curl`. The footage fills the picture, coloured and framed as the film
   > would, with text only if this scene needs it, set with as much care as the
   > picture. What was filmed stays as it was filmed: don't redraw it, turn it
   > or make artwork of it. Only if there is a `./reference/`, watch it and read
   > its `STYLE.md` first, and make the scene the way it is made there instead,
   > as closely as you can, out of this film's own footage. Build it as a page
   > in <the format> and save it as `./look/<number>.png` with
   > `HYPERFRAMES_BROWSER_PATH=<path> npx -y hyperframes@0.10 snapshot`, after
   > reading its `--help`. Look at it and fix what is rough. Answer with one
   > line on what is seen and what was done to it. Keep working files in
   > `./work/<number>/`. No fan-made videos or other people's montages, and
   > don't bypass a refusal. Never install system packages. No em dashes or
   > middle dots, on screen either. Work alone, without sub-agents.

   Look at the five together. Where two share an idea, in the picture, its
   treatment or its text, have a fresh sub-agent make one of them again with the
   same brief, after looking at the other four. The style of a reference is not a
   shared idea. If someone the film is about is in none of the five, have one
   whose draft shows them made again the same way, and tell that sub-agent who is
   missing. Write their lines to `./look/LOOKS.md`, each with its number, and
   save the five side by side, in order and numbered, at most 2000 pixels wide,
   as `./look/all.png`. Recommend none.
