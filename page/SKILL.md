---
name: page
description: Write and edit HTML pages, shown by a local viewer. Load when the user asks for a page or mockup, wants something shown instead of described, such as a diagram, comparison or interface, or works in a pages folder.
---

A page is a folder of files with an `index.html`, kept in a pages folder and
shown by a local viewer. This skill writes or edits one and gives the user its
link.

## Defaults

Used unless the user says otherwise.

- Folder: `~/.pages/`
- `--host`: false
- `--port`: 20000

## Steps

1. Settle the request: what the page shows, or which existing page changes.
   When a request is close to an existing page's subject and does not say which
   it means, ask the user whether it goes into that page or gets a new one.

2. Pick the page's folder. A change edits the existing page in place, in
   whichever folder holds it. A new page gets a new folder inside the default
   folder, named with 12 random lowercase letters and digits:

   ```bash
   LC_ALL=C tr -dc a-z0-9 </dev/urandom | head -c 12
   ```

3. Write `index.html`, and load any libraries and fonts it uses from a CDN. Its
   other files go next to it, always referenced by relative paths
   (`fetch("data.json")`, `<img src="chart.png">`). Keep state in memory,
   because localStorage, sessionStorage, cookies and IndexedDB throw an error.
   [Design](#design) holds the one default on how it looks.

4. Start the viewer once per session, in the background, on the default folder
   and on any other folder that holds a page this session works on. A folder
   that does not exist yet is served from the moment it does.

   ```bash
   node <this skill's folder>/scripts/serve.mjs <folder> <further folders>
   ```

   When the user names a port, add `--port <port>` before the folders. When the
   user asks for hosting, add `--host`, which opens the viewer to the whole
   network; without it the viewer answers on Tailscale and localhost. Wait until
   the viewer prints its addresses. If it exits instead, give the user its
   message and stop. When the port is in use, usually by the viewer of another
   session, the viewer waits for it and serves once it is free.

5. Give the user the page's link on one address, followed by the page's folder
   name: `$ORIGIN` when it is set, otherwise the machine's Tailscale address,
   otherwise localhost. The viewer prints them in that order. Without hosting,
   the address alone lists every page, for when the user asks to see them all;
   with hosting it lists none.

## Design

How a page looks follows the request. One default holds unless the user says
otherwise: a page that serves as a design reference, such as a hero or a
prototype of an interface, shows the design itself on the full screen, as it
would appear when built. Its options, such as variants or states, are switched
from a small toolbar over the design. The toolbar's labels are the only text
added to it: what explains the design goes into the reply to the user.
