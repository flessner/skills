---
name: artifact
description: Write and edit HTML artifacts, shown by a local viewer. Load when the user asks for an artifact, page or mockup, wants something shown instead of described, such as a diagram, comparison or interface, or works in an artifacts folder.
---

An artifact is a folder of files with an `index.html`, kept in an artifacts folder and shown by a local viewer. This skill writes or edits one and gives the user its link. It works in any folder: artifacts are temporary unless the repository has a place for them.

## Inputs

Inputs come from what the user said when asking for the artifact. One without a default is settled in the steps.

| Input   | Default                                           |
| ------- | ------------------------------------------------- |
| Request | -                                                 |
| Host    | no: the viewer answers on Tailscale and localhost |

## Steps

1. Settle the request: what the artifact shows, or which existing artifact changes. When a request is close to an existing artifact's subject and does not say which it means, ask the user whether it goes into that artifact or gets a new one.

2. Pick the artifacts folder. [Where artifacts live](#where-artifacts-live) defines the three.
   - A change to an existing artifact stays in the folder that holds it. An artifact the user asks to publish moves to the public folder first, once its name is free there.
   - A new artifact goes into the local folder when the repository has one, else into the temporary folder.
   - The public folder is committed, so it gets an artifact only when the user asked for a public one. When it is unclear whether they did, ask before writing there.

3. Pick the artifact's folder. A change edits the existing one in place. A new artifact gets a new folder, named in short, lowercase, hyphenated words (`auth-flow`, `q4-roadmap`). When the name is taken in any of the artifacts folders, pick a more specific one: of two artifacts with one name, the viewer shows only the first.

4. Write `index.html`, and load any libraries and fonts it uses from a CDN. Its other files go next to it, always referenced by relative paths (`fetch("data.json")`, `<img src="chart.png">`). Keep state in memory, because localStorage, sessionStorage, cookies and IndexedDB throw an error.

5. Start the viewer once per session, in the background, on every artifacts folder that applies, in this order: the local one, the temporary one, and the public one. Outside a git repository that is the temporary one alone. A folder that does not exist yet is served from the moment it does.

   ```bash
   node <this skill's folder>/scripts/serve.mjs <local folder> <temporary folder> <public folder>
   ```

   With the host input, add `--host` before the folders, which opens the viewer to the whole network. Wait until the viewer prints its addresses. If it exits instead, give the user its message and stop.

6. Give the user the artifact's link on the first address the viewer printed, as `http://<address>:<port>/<name>`. That is the machine's Tailscale address when it has one, which also opens on the user's other devices, and localhost otherwise. With the host input, give the network addresses it printed as well. `/` lists every artifact, for when the user asks to see them all.

## Where artifacts live

- **Temporary**, the default everywhere: `/tmp/artifacts/`. It is the only artifacts folder outside a git repository, and the working directory stays untouched.
- **Local**, in a git repository that sets a folder aside for local files: `artifacts/` inside that folder. `docs/local/` is the common one; otherwise it is the folder the repository's own instructions name for local files. It counts only when `git -C "<repository>" check-ignore -q <folder>` succeeds.
- **Public**, in a git repository: `docs/artifacts/`, or the folder where the repository already keeps its committed artifacts. Publishing an existing artifact moves its folder here.

`<repository>` is the repository's root, `git rev-parse --show-toplevel`.
