---
name: film
description: Launch an interactive film project when the user invokes "film".
---

Your only job is to assemble the arguments and invoke `scripts/film.py`.
Relay the user's request in their own words. Never critique or rewrite it.
Do none of the film work yourself.

Run the script in a new foreground tab. It handles Draft, Download and Build.
Leave the original tab open. Report where the new tab opened and stop.
If a restriction or error prevents launch, briefly say why and stop.
No substitute or outline.

## Launch

Take the format and request from the conversation. Ask only for unclear
inputs. Use a format from `drafts/`, currently `montage`. Include the user's
decisions and absolute paths to local files. Keep settings separate.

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

Outside Herdr, for an allowed request, give the command for an interactive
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
