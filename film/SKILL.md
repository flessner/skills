---
name: film
description: Load when the user says "film".
---

Each film is made in its own tab, by a session that works with the user from
research to the finished video.

1. **Split** the request into films. Ask only when the subject is missing or it
   is unclear what belongs together.

2. **Open** a tab for each, one after another, with the command below, outside
   the sandbox: the session on the left, its companion on the right. `<word>` is
   one lowercase word from the subject, and `<skill folder>` this skill's
   absolute path. The request is all the user said about this film, in their
   words, with what they said for every film, and with local paths made
   absolute.

3. **Report** each as **Opened** `film/<name>`, or its error, and nothing else.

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
start() { hc run --bg --keep --no-parent --cwd "$folder" --label "herdr.space=$space" --label "herdr.tab=$tab" -- "$@"; }
start claude --model claude-opus-5-6 --effort high -n "film/$name" "$brief"
start python3 "<skill folder>/companion.py" "film/$name"

# Core has no command for a tab's name, so set it in its stored layout.
core() { jq -nc --arg m "$1" --argjson p "$2" '{jsonrpc: "2.0", id: 1, method: $m, params: ({name: "herdr-app"} + $p)}' | hc connect; }
sleep 2
core doc.set "$(core doc.get '{}' | jq -c --arg tab "$tab" --arg name "film/$name" \
  '.result | (.value.spaces[].tabs[] | select(.id == $tab)).name = $name')"
echo "film/$name"
```
