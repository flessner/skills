---
name: film
description: Load when the user says "film".
---

Each montage starts with an interactive storyboard drafting session in
a new Herdr tab in the current workspace. Leave the current tab open.

The user is expected to provide media itself after the session has started.
The session is already aware of this and won't download by itself.

Run the Bash block below outside the current sandbox, once per montage
in the order requested. Several subjects in one montage share one tab. Ask
only if the request is missing or the number of montages is unclear.

Choose one short lowercase word from the subject, such as `oguri`.
Use the absolute path of this skill for `<skill folder>`.

Pass each request in the user's own words. Include shared directions in
every request and individual choices only where they belong. Use absolute
paths for local references. Use the requested format, currently `montage`.

If the user specifies execution settings, append one shell-quoted JSON
argument after `"$request"` with the requested `harness`, `model` or
`effort` overrides.
For a named model include its harness (`claude` or `codex`). Otherwise
leave the defaults to the script.

```bash
set -euo pipefail
skill="<skill folder>"
space=$(hc get "$HC_TERMINAL_ID" --json | jq -er '.labels["herdr.space"]')
tab=tb$(uuidgen | tr -d -)
request=$(cat <<'FILM_REQUEST'
<request>
FILM_REQUEST
)
mkdir -p .film
[[ -e .film/.gitignore ]] || echo '*' > .film/.gitignore
while true; do
  name=<word>-$(python3 -c 'import random,string; print("".join(random.choices(string.ascii_lowercase + string.digits, k=4)))')
  folder="$PWD/.film/$name"
  mkdir "$folder" 2>/dev/null && break
  [[ -e "$folder" ]] || { echo "Cannot create $folder" >&2; exit 1; }
done
term=$(hc run --bg --keep --no-parent --json --cwd "$folder" \
  --label "herdr.space=$space" --label "herdr.tab=$tab" \
  -- python3 "$skill/scripts/film.py" --here montage "$request" | jq -er .address)

# Core stores tab titles in its versioned layout. The window may have
# added this tab already or may be closed.
python3 - "$space" "$tab" "$term" "film/$name" <<'PY'
import json, subprocess, sys
space, tab, term, name = sys.argv[1:]
def doc(method, **params):
    msg = dict(jsonrpc="2.0", id=1, method=method, params=dict(name="herdr-app", **params))
    return json.loads(subprocess.check_output(["hc", "connect"], input=json.dumps(msg)+"\n", text=True))

for _ in range(5):
    layout = doc("doc.get")["result"]
    tabs = next(s["tabs"] for s in layout["value"]["spaces"] if s["id"] == space)
    target = next((t for t in tabs if t["id"] == tab), None)
    if target is None:
        pane = dict(type="block", id="adopt:p:"+term, content=dict(terminal=term))
        target = dict(id=tab, root=dict(type="row", id=tab, children=[pane]))
        tabs.append(target)
    target["name"] = name
    error = doc("doc.set", **layout).get("error")
    if not error:
        break
    if error.get("data", {}).get("kind") != "conflict":
        sys.exit(error["message"])
else:
    sys.exit(f"Terminal {term} opened but could not be named.")
PY
printf '**Opened** `film/%s`\n' "$name"
```

Outside Herdr, give one ready-to-run command per montage using
`python3 <skill folder>/scripts/film.py montage <request> [config-json]`.

## Final reply in Herdr

The command's output is the entire reply. Copy each launch line verbatim
in request order. If a launch fails, use its error in place of its line
and continue with the others.

```text
**Opened** `film/<name>`
```

End your turn immediately after the last line. Add no commentary,
instructions or follow-up questions.
