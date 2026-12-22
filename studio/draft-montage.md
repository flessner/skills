Research and draft a montage: a short vertical video set to a song. The request
is at the end. Work only in this folder. Download no footage or music, and never
use other people's montages. No em dashes or middle dots.

1. **Research**: start at least seven sub-agents at once and divide between
   them what the requested story needs:

   - `story`: what happened, step by step, with facts, figures and dates
   - `video`: footage, each with what it shows, its length and resolution
   - `images`: photos and stills, each with what it shows and its resolution
   - `songs`: at least twelve real songs that fit the mood, each with the words
     or the sound in it that meet the story, or the song the request names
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

2. **Framings**: give one fresh sub-agent the request and this brief:

   > Read every file in `./research/` whole. Find twelve framings of the
   > request, so far apart that no two could lead to the same montage. The
   > first two are the takes most people would expect and love, the other ten
   > are unexpected. Each keeps everything the request settles. Where the
   > request leaves them open, each has a different song from the files and ends
   > in its own way. Answer with a numbered list.

3. **Drafts**: draw one of the first two with `shuf -i 1-2 -n 1` and four of the
   others with `shuf -i 3-12 -n 4`. Check with `uvx yt-dlp --simulate` or by
   opening the page that each one's song and main footage can be had. Replace
   what can't. Write the links you checked to `./research/checked.md`, one per
   line with its draft and what it is, and the five drafts to `./DRAFTS.md`:

   ```text
   Format: 1080x1920, 30 fps, around 30 seconds, never over 90

   ## <1 to 5>. <name>
   <m:ss> | <song> by <artist>
   <the draft from opening to ending, 40 to 60 words>

   ## Songs
   <other songs that fit, each with its link>
   ```

   Say what is seen and heard, never how it should feel. A format or length in
   the request replaces the one on the Format line.
