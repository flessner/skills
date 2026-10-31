---
name: show
description: Write and edit HTML pages in the repo's .show folder. Load when the user wants to see something visually or when working in the .show folder. Also load if the user asks for an artifact, page or mockup.
---

Pages are kept in the repository, one folder each in `.show/`, and shown by a local viewer.

## Write a page

1. Find `.show/` at the root of the repository. If there is none, ask the user before creating it. If they decline, stop following this skill.
2. Pick the page's folder. A change to an existing page edits its folder in place. When a request is close to an existing page's subject, ask the user whether it goes into that page or gets a new one. A new subject gets a new folder, named in short, lowercase, hyphenated words (`auth-flow`, `q4-roadmap`). When the name is taken by another subject, pick a more specific one.
3. Write `index.html`, and load any libraries and fonts it uses from a CDN. Its other files go next to it, always referenced by relative paths (`fetch("data.json")`, `<img src="chart.png">`). Keep state in memory, because localStorage, sessionStorage, cookies and IndexedDB throw an error.
4. Start the viewer once per session, in the background, from the folder that holds `.show/`:

   ```bash
   node <this skill's folder>/scripts/serve.mjs
   ```

   Wait until it prints the addresses under `Open:`. If it exits instead, give the user its message and stop.

5. Give the user the page's link on every address the viewer printed other than localhost, as `http://<address>:<port>/<name>`, or on localhost when it is the only one. `/` lists every page, for when the user asks to see them all.
