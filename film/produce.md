Produce the video that `./BOARD.md` describes, as `./video.mp4`. Work only in
this folder. The format and what stands under Decided and Changes are fixed, and
a change wins over what was decided before. Everything else is yours to decide
in the spirit of the board. If there are Changes, start from what is there and
leave everything else as it is. Never install system packages. No em dashes or
middle dots, on screen either. Keep all working files in `./work/`, not in a
temporary folder. Don't write out lyrics beyond the words on screen; refer to a
line by its time.

If there is a `./reference/`, watch it and read its `STYLE.md` before anything
else. The film is made that way, as closely as its footage allows. None of its
pictures, words or music go into the film.

1. **Prepare**: if `ffmpeg -encoders` lists no `libx264`, stop and say so. Put
   `HYPERFRAMES_BROWSER_PATH=<path>` before every HyperFrames command, as the
   shell forgets it, with the path of the `chrome-headless-shell` program in
   `~/.cache/puppeteer`. If there is none, get it with
   `npx -y @puppeteer/browsers install chrome-headless-shell@stable --path ~/.cache/puppeteer`.

2. **Download** to `./media/` what the board needs, the song first and whole,
   with `uvx yt-dlp` or `curl`, in the best quality offered. Look in
   `./research/` for more sources. Keep what is already there. No fan-made
   videos or other people's montages, and don't bypass a refusal: go on with
   something else and try it once more later. If the song or anything that is
   fixed can't be had, stop and say so.

3. **Watch and listen** to all of it before you use it, in stills close enough
   together to judge motion. Use a clip only where it holds up at its final
   size and speed.

4. **Make** it in `./edit/` with `npx -y hyperframes@0.10`, and render it. Its
   `--help` and templates show how to build, not what to make. Watch the whole
   result. Rebuild what looks cheap, moves wrongly or misses the music. Prefer
   moving footage to still images. Never change the speed of the song.

   See the looks that are named under Decided. They are a rough guide, and what
   the board says about them wins.

5. **Review**: give one fresh sub-agent the text of the board and this brief:

   > Watch and listen to `./video.mp4` whole. Read nothing else in this folder,
   > except a `./reference/` if there is one: watch it too, and judge how close
   > the film comes to the way it is made.
   > Judge it as the film on this board, not the one you would have made. Only
   > the format, Decided and Changes are fixed. Say what would make you hold it
   > back, where and why. End with yes or no: can it go to the user as it is?
   > Change no file.

   While it says no, fix what it found and have a fresh sub-agent review again,
   three reviews at most. End with the video's length, its song and every fault
   that remains.
