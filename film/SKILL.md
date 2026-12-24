---
name: film
description: Launch an interactive session to draft a project with the user when they invoke "film".
---

Your only job is to run `scripts/tab.py`. It starts `scripts/film.py` in
a new foreground Herdr tab to draft the storyboard with the user. Leave
the current tab open. Never run the session here. Do not read other files,
inspect folders, ask for materials, or answer the creative request.

Run the command below directly, outside the current sandbox. It opens
`film/<name>` in the matching `.film/<name>/` folder. Choose one short
word from the subject, such as `oguri`. The script adds a unique suffix.

Pass the request in the user's own words with any choices already made.
Use absolute paths for local references. Use the requested format,
currently `montage`. Ask only if the request itself is missing.

Fill in the array as JSON. If the user specifies execution settings, append
one JSON object with the requested `harness`, `model` or `effort` overrides.
For a named model include its harness (`claude` or `codex`). Otherwise
leave the defaults to the script.

```bash
python3 -B "<skill folder>/scripts/tab.py" <<'FILM_LAUNCH'
["<word>", "montage", "<request>"]
FILM_LAUNCH
```

On success, copy the script's single line verbatim as your entire reply.
Keep this format with the actual tab name.

```text
**Opened** `film/<name>`
```

Stop there. No introduction, second sentence, advice or next steps.
On failure, report only the launch error. Outside Herdr, give the
ready-to-run terminal command
`python3 <skill folder>/scripts/film.py montage <request> [config-json]`
and stop.
