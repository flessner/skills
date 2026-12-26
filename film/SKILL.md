---
name: film
description: Launch film sessions when the user says "film".
---

Your only task is to open one tab per film and report the result.

Each session starts in an empty project folder. It creates `media/` and
requests missing files through `MEDIA.md`. The user and companion supply
the files. No media is needed to launch.

1. **Split** by film, keeping subjects that belong in the same film together.
   Ask only when the subject is missing or the grouping is unclear.

   For one film, pass the request word for word. For several, write each
   request as if the user had asked for that film alone. Leave out how many
   films to make and how to launch them. Apply shared requirements to each
   relevant film and resolve phrases like "the first one" and "both" where
   they refer to films. Otherwise keep the user's words. Never add your
   own notes or instructions to the brief.

2. **Open** the tabs one at a time. Run only the Bash block below, once
   per film outside the sandbox. Replace only `<word>` with one lowercase
   word from the subject, `<skill folder>` with this skill's absolute path
   and `<the request>` with the request from step 1.

3. **Report** with one line for each film as your whole reply, without advice or
   a summary. If one failed, give its error instead.

   ```text
   **Opened** `film/<name>`
   ```

```bash
set -euo pipefail
space=$(hc get "$HC_TERMINAL_ID" --json | jq -er '.labels["herdr.space"]')
tab="tb$(uuidgen | tr -d -)"
name="<word>-$(uuidgen | head -c 4)"
folder="$PWD/.film/$name"
mkdir -p .film
echo '*' > .film/.gitignore
mkdir "$folder"
brief=$(cat "<skill folder>/formats/montage.md" - <<'FILM_REQUEST'

# Request

<the request>
FILM_REQUEST
)
# Let the shell own the pane so quitting either program returns to its prompt.
start() {
  local pane
  pane=$(hc run --bg --keep --no-parent --json --cwd "$folder" \
    --label "herdr.space=$space" --label "herdr.tab=$tab" | jq -er .address)
  hc send "$pane" "$(printf '%q ' "$@")"
}
start env FILM_COMPANION="<skill folder>/companion.py" claude --model claude-opus-5-6 --effort high -n "film/$name" "$brief"
start python3 "<skill folder>/companion.py" "film/$name"

# Core has no command for a tab's name, so set it in its stored layout.
sleep 2
jq -nc '{jsonrpc: "2.0", id: 1, method: "doc.get", params: {name: "herdr-app"}}' | hc connect |
  jq -c --arg tab "$tab" --arg name "film/$name" '{jsonrpc: "2.0", id: 1, method: "doc.set",
    params: ({name: "herdr-app"} + (.result | (.value.spaces[].tabs[] | select(.id == $tab)).name = $name))}' |
  hc connect
echo "film/$name"
```
