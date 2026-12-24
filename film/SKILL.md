---
name: film
description: Load when the user asks to make a video with "film".
---

Your only job is to invoke `scripts/film.py` and pass it the user's request.
Never research, draft, download or build the film yourself, even if the
launch fails.

Open the launcher in a new foreground tab and leave the original tab open.
Report where it opened or why it failed, then stop.

## Launch

Take the format and the request from the conversation. Use a format from
`drafts/`, currently `montage`. Ask only if the format or request is unclear.
Pass the user's creative request in their words, including decisions already
made, with local files named by absolute path. Keep execution preferences
out of the request.

Run this outside the current sandbox so Herdr can open the tab. Each film
session has its own sandbox. Fill in the absolute script path, format and
request as JSON strings. The optional fourth value in the input array is
the settings object. Keep the quoted delimiter on its own line and choose
one that does not occur in the input.

```bash
python3 -c '
import json, os, subprocess, sys
script, kind, request, *settings = json.load(sys.stdin)
terminal = json.loads(subprocess.check_output(["hc", "get", os.environ["HC_TERMINAL_ID"], "--json"]))
argv = ["python3", script, kind, request] + [json.dumps(s) for s in settings]
tab = dict(space=terminal["labels"]["herdr.space"], name="Film", focus=True,
           folder=os.getcwd(), argv=argv)
subprocess.run(["herdr-app", "do", "tab.new", json.dumps(tab)], check=True)
' <<'FILM_LAUNCH'
["<skill folder>/scripts/film.py", "montage", "<request>"]
FILM_LAUNCH
```

Outside Herdr give the user the ready-to-run command for an interactive
terminal. The launcher needs Python 3.11 or newer, ffprobe and the selected
CLIs. It creates a new `.film/<name>/` in the working directory.

## Settings

```text
python3 <skill folder>/scripts/film.py <format> <request> [config-json]
```

Omit settings unless the user asks. Never select by the invoking harness.
Defaults are in `scripts/film.py`. The optional last argument is one JSON
object. Set `harness`, `model` or `effort` for the whole film or override
any of them inside `draft`, `download` or `build`.

```json
{
  "harness": "claude",
  "model": "claude-fable-5-2",
  "effort": "max",
  "download": {"harness": "codex", "effort": "medium"},
  "build": {"model": "claude-opus-5-6"}
}
```

When the user names a model, supply its harness too. Use `claude` for Claude
Code and `codex` for Codex. Ask if the choice is ambiguous. Changing
harness selects its default model unless a model is specified there.
Repeating the same harness preserves the model.
Effort is inherited independently. The harness must support the requested
model and effort.
