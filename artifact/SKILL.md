---
name: artifact
description: Write and edit HTML artifacts, shown by a local viewer. Load when the user asks for an artifact, page or mockup, wants something shown instead of described, such as a diagram, comparison or interface, or works in an artifacts folder.
---

An artifact is a folder of files with an `index.html`, kept in an artifacts
folder and shown by a local viewer. This skill writes or edits one and gives the
user its link. Artifacts are temporary unless the user names another folder for
them.

## Defaults

Used unless the user says otherwise.

- Folder: `/tmp/artifacts/`
- Host: no

## Steps

1. Settle the request: what the artifact shows, or which existing artifact
   changes. When a request is close to an existing artifact's subject and does
   not say which it means, ask the user whether it goes into that artifact or
   gets a new one.

2. Pick the artifact's folder. A change edits the existing artifact in place, in
   whichever folder holds it. A new artifact gets a new folder inside the
   default folder, named in short, lowercase, hyphenated words (`auth-flow`,
   `q4-roadmap`). When the name is taken in a folder the viewer serves, pick a
   more specific one: of two artifacts with one name, the viewer shows only the
   first.

3. Write `index.html`, and load any libraries and fonts it uses from a CDN. Its
   other files go next to it, always referenced by relative paths
   (`fetch("data.json")`, `<img src="chart.png">`). Keep state in memory,
   because localStorage, sessionStorage, cookies and IndexedDB throw an error.
   [Design](#design) holds the one default on how it looks.

4. Start the viewer once per session, in the background, on the default folder
   and on any other folder that holds an artifact this session works on. A
   folder that does not exist yet is served from the moment it does.

   ```bash
   node <this skill's folder>/scripts/serve.mjs <folder> <further folders>
   ```

   When the user asks for hosting, add `--host` before the folders, which opens
   the viewer to the whole network. Without it the viewer answers on Tailscale
   and localhost. Wait until the viewer prints its addresses. If it exits
   instead, give the user its message and stop.

5. Give the user the artifact's link on the first address the viewer printed, as
   `http://<address>:<port>/<name>`. That is the machine's Tailscale address
   when it has one, which also opens on the user's other devices, and localhost
   otherwise. With hosting, give the network addresses it printed as well. `/`
   lists every artifact, for when the user asks to see them all.

## Design

How an artifact looks follows the request. One default holds unless the user
says otherwise: an artifact that serves as a design reference, such as a hero or
a prototype of an interface, shows the design itself on the full screen, as it
would appear when built. Its options, such as variants or states, are switched
from a small toolbar over the design. The toolbar's labels are the only text
added to it: what explains the design goes into the reply to the user.
