---
name: film
description: Launch film sessions when the user says "film".
---

Your only task is to open one workspace per film and report the result.

The command starts each session in an empty project folder. The session
is already briefed to create `media/` and list direct links in `MEDIA.md`.
Only the user downloads and adds source files to `media/` as work progresses.

1. **Split** by film, keeping subjects that belong in the same film together.
   Infer each format from the request. Use `short` for short-form films
   including montages and `documentary` for documentaries. Ask only when
   the subject, grouping or format is unclear.

   For one film, pass the request word for word. For several, write each
   request as if the user had asked for that film alone. Leave out how many
   films to make and how to launch them. Apply shared requirements to each
   relevant film and resolve phrases like "the first one" and "both" where
   they refer to films. Otherwise keep the user's words. Never add your
   own notes or instructions to the brief.

2. **Open** the workspaces one at a time. Run only the Bash block below, once
   per film outside the sandbox. Replace `<format>` with `short` or
   `documentary`, `<word>` with one lowercase word from the subject,
   `<skill folder>` with this skill's absolute path and `<the request>`
   with the request from step 1. If it contains a line `FILM_REQUEST`,
   use another delimiter.

3. **Report** with one line for each film as your whole reply, without advice or
   a summary. If one failed, give its error instead.

   ```text
   **Opened** `<parent>/<word>-<id>`
   ```

```bash
set -euo pipefail
skill="<skill folder>"
format="<format>"
brief=$(cat "$skill/formats/$format.md")
if [[ $brief != *'<!-- end of brief -->' ]]; then
  echo "Incomplete $format brief" >&2
  exit 1
fi
brief+=$(cat <<'FILM_REQUEST'

# Request

<the request>
FILM_REQUEST
)

current=$(hc get "$HC_TERMINAL_ID" --json | jq -er '.labels["herdr.space"] // ""')
# Match the sidebar's first slash and keep films out of disposable worktrees.
parent=$(jq -nc '{jsonrpc:"2.0", id:1, method:"doc.get", params:{name:"herdr-app"}}' | hc connect |
  jq -ec --arg current "$current" --arg cwd "$PWD" '
    def title: if (.name // "") == "" then .folder | split("/") | last else .name end;
    if .error then error(.error.message) else .result.value.spaces // [] end
    | (map(select(.id == $current)) | first // {folder: $cwd} | title | split("/") | first) as $name
    | {name: $name, folder: (map(select(title == $name)) | first.folder // $cwd)}')
space="sp$(uuidgen | tr -d -)"
tab="tb$(uuidgen | tr -d -)"
name="<word>-$(uuidgen | head -c 4)"
workspace="$(jq -r .name <<<"$parent")/$name"
films="$(jq -r .folder <<<"$parent")/.film"
folder="$films/$name"
mkdir -p "$films"
echo '*' > "$films/.gitignore"
mkdir "$folder"

# Pass arguments directly. Wait for Enter so a failed launch starts no work.
open_pane() {
  hc run --bg --keep --no-parent --json --cwd "$folder" \
    --label "herdr.space=$space" --label "herdr.tab=$tab" \
    -- bash -c 'read -rt 60 || exit 1; "$@"; exec "$SHELL" -i' film "$@" | jq -er .address
}
agent=$(open_pane claude --model claude-opus-5-6 --effort high -n "film/$name" "$brief")
node "$skill/../herdr/scripts/name.mjs" "$space" "$workspace"
companion=$(open_pane python3 "$skill/companion.py" "film/$name")
hc ls --json --label "herdr.space=$space" --label "herdr.tab=$tab" |
  jq -e --arg a "$agent" --arg b "$companion" '
    if (.terminals | map(.address) | sort) == ([$a, $b] | sort)
    then true else error("Expected both film panes") end' >/dev/null

hc keys "$companion" enter >/dev/null
hc keys "$agent" enter >/dev/null
echo "$workspace"
```
