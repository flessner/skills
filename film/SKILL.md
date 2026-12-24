---
name: film
description: Load when the user says "film".
---

Open interactive drafting sessions in new Herdr tabs. Your entire task
is to launch them. Each session develops its own draft with the user.
Leave the current tab open. Do not inspect files or folders, ask for
materials, or answer the creative request here.

Run `scripts/tab.py` once per requested montage, in the order requested.
Several subjects in one montage share one tab. Ask only if the request
is missing or it is unclear whether the user wants separate montages.

Run the command below directly, outside the current sandbox. It opens
`film/<name>` in the matching `.film/<name>/` folder. Choose one short
word from the subject, such as `oguri`. The script adds a unique suffix.

Pass each request in the user's own words. Include shared directions in
every request and individual choices only where they belong. Use absolute
paths for local references. Use the requested format, currently `montage`.

Fill in the array as JSON. If the user specifies execution settings, append
one JSON object with the requested `harness`, `model` or `effort` overrides.
For a named model include its harness (`claude` or `codex`). Otherwise
leave the defaults to the script.

```bash
python3 -B "<skill folder>/scripts/tab.py" <<'FILM_LAUNCH'
["<word>", "montage", "<request>"]
FILM_LAUNCH
```

After launching all the tabs, reply with the exact line printed for each
success, in order, one per line. Use the actual tab names.

```text
**Opened** `film/<name>`
```

Stop there. No introduction, advice or next steps. If a launch fails,
report its error in place of its line and continue with the others.
Outside Herdr, give one ready-to-run command per montage
`python3 <skill folder>/scripts/film.py montage <request> [config-json]`
and stop.
