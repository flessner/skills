---
name: film
description: Launch film sessions when the user says "film".
---

Your only task is to open one workspace per film and report the result.

The command starts each session in an empty project folder. The session
is already briefed to create `media/` and list direct links in `MEDIA.md`.
Only the user downloads and adds source files to `media/` as work progresses.

1. **Split** by film, keeping subjects that belong in the same film together.
   Ask only when the subject is missing or the grouping is unclear.

   For one film, pass the request word for word. For several, write each
   request as if the user had asked for that film alone. Leave out how many
   films to make and how to launch them. Apply shared requirements to each
   relevant film and resolve phrases like "the first one" and "both" where
   they refer to films. Otherwise keep the user's words. Never add your
   own notes or instructions to the brief.

2. **Open** the workspaces one at a time. Run only the Bash block below, once
   per film outside the sandbox. Replace only `<word>` with one lowercase
   word from the subject, `<skill folder>` with this skill's absolute path
   and `<the request>` with the request from step 1.

3. **Report** with one line for each film as your whole reply, without advice or
   a summary. If one failed, give its error instead.

   ```text
   **Opened** `<parent>/<word>-<id>`
   ```

```bash
set -euo pipefail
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
brief=$(cat "<skill folder>/formats/montage.md" - <<'FILM_REQUEST'

# Request

<the request>
FILM_REQUEST
)
# Name the first pane's workspace before Herdr adopts the second pane.
open_pane() {
  hc run --bg --keep --no-parent --json --cwd "$folder" \
    --label "herdr.space=$space" --label "herdr.tab=$tab" | jq -er .address
}
agent=$(open_pane)
node "<skill folder>/../herdr/scripts/name.mjs" "$space" "$workspace"
companion=$(open_pane)
hc ls --json --label "herdr.space=$space" --label "herdr.tab=$tab" |
  jq -e --arg a "$agent" --arg b "$companion" '
    if (.terminals | map(.address) | sort) == ([$a, $b] | sort)
    then true else error("Expected both film panes") end' >/dev/null

# Let the shell own each pane so quitting either program returns to its prompt.
hc send "$agent" "$(printf '%q ' claude --model claude-opus-5-6 --effort high -n "film/$name" "$brief")"
hc send "$companion" "$(printf '%q ' python3 "<skill folder>/companion.py" "film/$name")"
echo "$workspace"
```
