Show three ways the film on `./BOARD.md` could look, as still images. Work only
in this folder. What stands under Decided is fixed. Never install system
packages. No em dashes or middle dots, on screen either.

1. **Moment**: choose one moment of the film that shows most of what its look
   has to carry. Download to `./media/` only the picture or the stretch of
   footage it needs, from the board or `./research/`, with `uvx yt-dlp` or
   `curl`. No fan-made videos or other people's montages, and don't bypass a
   refusal.

2. **Looks**: decide three looks for that moment, each from what this film is
   about. If two would pass for the same film, change one. A look is everything
   the eye meets: how the picture is treated and framed, colour, and type if
   the film has any.

3. **Stills**: build each as one page, `./look/<1 to 3>.html`, in the format on
   the board, with the same moment in all three. Save each as
   `./look/<1 to 3>.png` with `npx -y hyperframes@0.10 snapshot`, after reading
   its `--help`. Put `HYPERFRAMES_BROWSER_PATH=<path>` before it, with the path
   of the `chrome-headless-shell` program in `~/.cache/puppeteer`. If there is
   none, get it with
   `npx -y @puppeteer/browsers install chrome-headless-shell@stable --path ~/.cache/puppeteer`.
   Look at each still and fix what is broken, cut off or hard to read.

4. Write `./look/LOOKS.md`, one line per still: what is seen in it, with its
   colours, its typeface if any, and how it would move.
