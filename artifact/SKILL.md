---
name: artifact
description: Write and edit HTML artifacts, shown by a local viewer. Load when the user wants to see something visually, asks for an artifact, page or mockup, or works in an artifacts folder.
---

An artifact is a folder of files with an `index.html`, kept in an artifacts folder and shown by a local viewer. This skill writes or edits one and gives the user its link.

1. Pick the artifacts folder: the one that already holds the artifact being changed, else the local one in a git repository, else the temporary one. [Where artifacts live](#where-artifacts-live) defines the three.

2. Pick the artifact's folder. A change to an existing artifact edits its folder in place. When a request is close to an existing artifact's subject, ask the user whether it goes into that artifact or gets a new one. A new subject gets a new folder, named in short, lowercase, hyphenated words (`auth-flow`, `q4-roadmap`). When the name is taken in the local or the public folder, pick a more specific one: of two artifacts with one name, the viewer shows only the local one.

3. Write `index.html`, and load any libraries and fonts it uses from a CDN. Its other files go next to it, always referenced by relative paths (`fetch("data.json")`, `<img src="chart.png">`). Keep state in memory, because localStorage, sessionStorage, cookies and IndexedDB throw an error.

4. Start the viewer once per session, in the background, on the local or temporary folder, followed in a git repository by the public one. It serves only folders that exist, so create them first:

   ```bash
   mkdir -p <local or temporary folder> <repository>/docs/artifacts
   node <this skill's folder>/scripts/serve.mjs <local or temporary folder> <repository>/docs/artifacts
   ```

   Wait until it prints its addresses. If it exits instead, give the user its message and stop.

5. Give the user the artifact's link on every address the viewer printed, as `http://<address>:<port>/<name>`. `/` lists every artifact, for when the user asks to see them all.

## Where artifacts live

Paths in a git repository are relative to its root (`git rev-parse --show-toplevel`).

- **Local**, the default in a git repository: `docs/local/artifacts/`, used only when `git check-ignore -q docs/local/artifacts/` succeeds. When it fails, use `artifacts/` inside another gitignored folder in `docs/` that holds local files. When there is none, use the temporary folder.
- **Public**, in a git repository: `docs/artifacts/`, committed with it. An artifact goes here only when the user asks to make it public, which moves its folder out of the local one.
- **Temporary**, everywhere else: `artifacts/` in the session's scratchpad, else in one `mktemp -d` per session. Outside a git repository this is the only artifacts folder, and the working directory stays untouched.
