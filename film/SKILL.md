---
name: film
description: Launch an interactive session to draft a project with the user when they invoke "film".
---

Your only job is to start `scripts/film.py` in a new foreground Herdr tab.
Leave the current tab open. Never run the session here. Do not read other
files, inspect folders, ask for materials, or answer the creative request.

Use the command below directly, outside the current sandbox. Choose one
short word from the subject for the tab, such as `oguri`. Pass the user's
request in their own words, including any choices already made. Keep
execution settings separate. Use the requested format, currently `montage`.
Ask only if the request itself is missing.

Fill in the array as JSON. If the user specifies execution settings, append
one JSON object with the requested `harness`, `model` or `effort` overrides.
For a named model include its harness (`claude` or `codex`). Otherwise
leave the defaults to the script.

```bash
python3 -c '
import json, os, random, string, subprocess, sys
word, script, kind, request, *settings = json.load(sys.stdin)
word = "".join(c for c in word.lower() if c.isalnum())[:12] or "draft"
suffix = "".join(random.choice(pool) for pool in (string.ascii_lowercase, string.digits) * 2)
name = f"film/{word}-{suffix}"
terminal = json.loads(subprocess.check_output(["hc", "get", os.environ["HC_TERMINAL_ID"], "--json"]))
argv = ["python3", script, kind, request] + [json.dumps(s) for s in settings]
tab = dict(space=terminal["labels"]["herdr.space"], name=name, focus=True,
           folder=os.getcwd(), argv=argv)
subprocess.run(["herdr-app", "do", "tab.new", json.dumps(tab)], check=True)
print(name)
' <<'FILM_LAUNCH'
["<word>", "<skill folder>/scripts/film.py", "montage", "<request>"]
FILM_LAUNCH
```

On success, report only the tab name and stop. On failure, report the
launch error. Outside Herdr, give the ready-to-run terminal command
`python3 <skill folder>/scripts/film.py montage <request> [config-json]`
and stop.
