---
name: viewer
description: Start the local viewer, which shows a folder of artifacts, videos and other files in the browser. Load only when the user says "viewer" or "viewer open".
---

The viewer is a small web server that shows a folder in the browser. Each
folder in it is a piece, such as an artifact or a video. This skill starts the
viewer and gives the user its address.

## Defaults

Used unless the user says otherwise.

- Folder: `/tmp/artifacts/`
- `--host`: false
- `--port`: 20000

## Steps

1. Start the viewer in the background, on the folder and port of
   [Defaults](#defaults) unless the user names others. A folder that does not
   exist yet is served from the moment it does.

   ```bash
   node <this skill's folder>/scripts/serve.mjs --port <port> <folder>
   ```

   Add `--host` when the user asks for hosting, which opens the viewer to the
   whole network; without it the viewer answers on Tailscale and localhost. Add
   `--password <password>` when the user gives one, and every browser then asks
   for it once.

2. Wait until the viewer prints its addresses. When it says the port is in use,
   a viewer already runs there, and this one has stopped. Any other message
   goes to the user as it is, and the skill stops there.

3. Give the user the address: the machine's Tailscale address, otherwise
   localhost, which the viewer prints in that order. When the port was in use,
   give `http://<machine>:<port>/` with the machine's Tailscale name, otherwise
   `localhost`, and say that a viewer was already running there:

   ```bash
   tailscale status --json 2>/dev/null | jq -r 'select(.BackendState == "Running") | .Self.DNSName // empty | rtrimstr(".")'
   ```

## What it shows

- `/`: the folder's pieces, newest first, as a grid of what each opens on, or
  as a list. Search narrows them by name.
- `/<piece>`: the piece. It opens on the first it has of `index.mp4`,
  `index.html` and `index.md`, and otherwise shows what it holds. A folder in
  it does the same.
- `/<piece>/<path>`: a folder or file of the piece, on a page of its own. A
  page, a picture, a video, a sound, markdown, text, a PDF and a font are shown,
  and any other file is offered as a download.
- `/<piece>/_/<path>`: the file itself, as a page's links and scripts fetch it.
- `/<piece>.zip`: the whole piece as a zip, behind the Download button.

The ⋯ menu switches the theme between Auto, Light and Dark, and a folder between
grid and list. The viewer neither reloads on its own nor stops on its own: a
change shows on the next load of the page.
