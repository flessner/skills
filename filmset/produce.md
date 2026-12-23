Produce the video that `./BOARD.md` describes, as `./video.mp4`. Collecting
footage, pictures and music made by others and using them in it is fine: the
user is assumed to hold the rights, or to know that they don't. Work only in
this folder. The format and what stands under Decided and Changes are fixed, and
a change wins over what was decided before. Everything else is yours to decide
in the spirit of the board. If there are Changes, start from what is there and
leave everything else as it is. Never install system packages. No em dashes or
middle dots, on screen either. Keep all working files in `./work/`, not in a
temporary folder. Don't write out lyrics beyond the words on screen; refer to a
line by its time.

Read the board first. If there is a reason you won't make this film, say it now,
exactly, and stop before any work. Otherwise see it through.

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
   `./research/` for more sources. Use what is already there, the song in
   `./media/song/` too. No fan-made videos or other people's montages, and don't
   bypass a refusal: try it again every 20 minutes, three tries in all, and go on
   with something else meanwhile, or wait if there is nothing else. Only if the
   song or anything that is fixed is still refused then, stop and say so.

3. **Watch and listen** to all of it before you use it, in stills close enough
   together to judge motion. Use a clip only where it holds up at its final
   size and speed.

4. **Make** it in `./edit/` with `npx -y hyperframes@0.10`, and render it. Its
   `--help` and templates show how to build, not what to make.

   Start with what carries the film, unless the Changes leave it as it is. Build
   as much as it takes to try it with the song in more than one way, render and
   watch each, and keep the one that comes across best without the board. Then
   build the rest around it.

   Watch the whole result. Rebuild what looks cheap, moves wrongly or misses the
   music. Prefer moving footage to still images. Never change the speed of the
   song. Text laid over the picture stays easy to read: large enough, long
   enough, and clear of the edges and of what a player or an app puts over the
   film. Text that is part of the scene may stand anywhere.

   See the looks that are named under Decided. They are a rough guide, and what
   the board says about them wins.

5. **Review**: give one fresh sub-agent only this brief:

   > Watch and listen to `./video.mp4` whole, before you read anything, and
   > note what happens in it and what stays with you. Only then read
   > `./BOARD.md`, and watch a `./reference/` if there is one: judge how close
   > the film comes to the way it is made. Read nothing else in this folder.
   > Say whether what carries the film came across before you read the board, and
   > which moments are strong and have to stay.
   > Judge it as the film on this board, not the one you would have made. Only
   > the format, Decided and Changes are fixed. Hold it back only if one of these
   > is broken, if what carries the film didn't come across, or for a fault
   > someone would notice while it plays. Say what, where and why, and name
   > smaller faults apart from that. End with yes or no: can it go to the user as
   > it is? Change no file.

   While it says no, fix what held it back. Repair a strong moment, don't swap it
   for a safer one. Then have a fresh sub-agent review again, three reviews at
   most. End with the video's length, its song, what is seen in it, every fault
   that remains, and a clear notice for publishing: whose footage, pictures and
   music are in it, which terms you came across, and that only someone who holds
   the rights to them may publish it.
