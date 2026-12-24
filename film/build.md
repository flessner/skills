Make the film described in `./BOARD.md` as `./video.mp4`. Work in this
folder. Keep the editable HyperFrames project in `./build/` and temporary
files in `./.work/`. Never install system packages. No em dashes or middle
dots, on screen either.

Read the board and `./MEDIA.md`. Check `./.work/downloads.log` for local
paths and failed links. Use the files in `./media/` and any local sources
on the board. For protected music use only files the user provided or
authorised in their library. The format, Decided and the user's revisions
are fixed. Everything else is yours to decide in the spirit of the board.
Check coverage against the board. Use available alternatives where it
leaves room and ask the user for missing essentials before cutting. Leave
downloads to the script.

Watch any style reference named on the board and read
its style notes. Follow the way it is made, as closely as the material
allows. None of its pictures, words or music go into the film.

1. **Prepare**: if `ffmpeg -encoders` lists no `libx264`, stop and say so. Put
   `HYPERFRAMES_BROWSER_PATH=<path>` before every HyperFrames command, as the
   shell forgets it, with the path of the `chrome-headless-shell` program in
   `~/.cache/puppeteer`. If there is none, get it with
   `npx -y @puppeteer/browsers install chrome-headless-shell@stable --path ~/.cache/puppeteer`.

2. **Watch and listen** to the material before using it. Sample stills close
   enough together to judge motion. Use a clip only where it holds up at its final
   size and speed.

3. **Make** it in `./build/` with `npx -y hyperframes@0.10`, and render it. Its
   `--help` and templates show how to build, not what to make.

   Start with what carries the film, unless revising something else. Build
   as much as it takes to try it in more than one way, render and
   watch each, and keep the one that comes across best without the board. Then
   build the rest around it.

   Watch the whole result. Rebuild what looks cheap, moves wrongly or misses the
   rhythm. Prefer moving footage to still images. Keep any music at its original
   speed. Text laid over the picture stays easy to read, large enough, long
   enough, and clear of the edges and of what a player or an app puts over the
   film. Text that is part of the scene may stand anywhere.

   See the draft frames named under Decided. They are a rough guide, and what
   the board says about them wins.

4. **Review** with one fresh sub-agent. If unavailable, review it yourself
   using the same criteria and tell the user there was no independent review.
   Give the reviewer only this brief.

   > Watch and listen to `./video.mp4` whole, before you read anything, and
   > note what happens in it and what stays with you. Only then read
   > `./BOARD.md`, and watch any style reference it names. Judge how close
   > the film comes to the way it is made. Read nothing else in this folder.
   > Say whether what carries the film came across before you read the board, and
   > which moments are strong and have to stay.
   > Judge it as the film on this board, not the one you would have made. Only
   > the format, Decided and agreed revisions are fixed. Hold it back only
   > if one of these is broken, if what carries the film didn't come across, or for a fault
   > someone would notice while it plays. Say what, where and why, and name
   > smaller faults apart from that. End with yes or no: can it go to the user as
   > it is? Change no file.

   While it says no, fix what held it back. Repair a strong moment, don't swap it
   for a safer one. Then have a fresh sub-agent review again, three reviews at
   most. Give the user the path and length of the video, what is seen and
   heard, and every remaining fault. Ask what to change.

5. **Revise** the current edit directly with the user. Record their changes
   under `## Changes` in the board, keeping what they liked. Newer decisions
   win. Keep everything else as it is. Render, watch and review again.
