---
name: artifact
description: Write and edit HTML artifacts, shown by a local viewer. Load only when the user asks for an artifact, page or mockup, works on an existing artifact, or another skill's steps call for one.
---

An artifact is a folder of files with an `index.html`, kept in
`/tmp/artifacts/` and shown by the viewer on port 20000. This skill writes or
edits one and gives the user its link.

## Steps

1. Settle the request: what the artifact shows, or which existing artifact
   changes. When a request is close to an existing artifact's subject and does
   not say which it means, ask the user whether it goes into that artifact or
   gets a new one.

2. Pick the artifact's folder. A change edits the existing artifact in place. A
   new artifact gets a new folder inside `/tmp/artifacts/`, named with 12
   random lowercase letters and digits:

   ```bash
   LC_ALL=C tr -dc a-z0-9 </dev/urandom | head -c 12
   ```

3. Write `index.html`, and load any libraries and fonts it uses from a CDN. Its
   other files go next to it, always referenced by relative paths
   (`fetch("data.json")`, `<img src="chart.png">`). [Design](#design) holds
   the one default on how it looks.

4. Give the user the artifact's link: `http://<machine>:20000/<folder name>`,
   with the machine's Tailscale name, otherwise `localhost`. The address alone
   lists every artifact, for when the user asks to see them all. When nothing
   answers on the port, add that `viewer open` starts the viewer.

   ```bash
   tailscale status --json 2>/dev/null | jq -r 'select(.BackendState == "Running") | .Self.DNSName // empty | rtrimstr(".")'
   curl -s -o /dev/null --max-time 2 http://localhost:20000/ || echo "no viewer"
   ```

## Design

How an artifact looks follows the request. One default holds unless the user
says otherwise: an artifact that serves as a design reference, such as a hero or
a prototype of an interface, shows the design itself on the full screen, as it
would appear when built. Its options, such as variants or states, are switched
from a small toolbar over the design. The toolbar's labels are the only text
added to it: what explains the design goes into the reply to the user.
