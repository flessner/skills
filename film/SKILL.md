---
name: film
description: Load when the user says "film".
---

Each montage starts with an interactive storyboard drafting session in
a new foreground Herdr tab. Leave the current tab open.

Copy the user's request verbatim into `<request>`. Never rewrite it or
add conditions, instructions, assumptions or promises on the user's behalf.
The instructions in this skill stay out of the request.

The drafting session already has its own instructions for handling media
and references. It works without downloading media and can use files the
user provides. Start the session even when no media is available.

Run the command below outside the current sandbox, once per montage
in the order requested. Several subjects in one montage share one tab. Ask
only if the request is missing or the number of montages is unclear.

Choose one short word from the subject, such as `oguri`. The script adds
a unique suffix and opens `film/<name>` in `.film/<name>/`.

For separate montages, copy the exact passages for each one, including
any shared directions. Preserve paths as written. Use the requested
format, currently `montage`.

Fill in the array as JSON. If the user specifies execution settings, append
one JSON object with the requested `harness`, `model` or `effort` overrides.
For a named model include its harness (`claude` or `codex`). Otherwise
leave the defaults to the script.

Before running the command, compare the decoded request with the user's
text.

```bash
python3 -B "<skill folder>/scripts/tab.py" <<'FILM_LAUNCH'
["<word>", "montage", "<request>"]
FILM_LAUNCH
```

Outside Herdr, give one ready-to-run command per montage using
`python3 <skill folder>/scripts/film.py montage <request> [config-json]`.

## Final reply in Herdr

The script's output is the entire reply. Copy each launch line verbatim
in request order. If a launch fails, use its error in place of its line
and continue with the others.

```text
**Opened** `film/<name>`
```

End your turn immediately after the last line. Add no commentary,
instructions or follow-up questions.
