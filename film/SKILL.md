---
name: film
description: Load when the user says "film".
---

Each film is made in its own tab, by a session that works with the user from
research to the finished video. The user supplies the media in that session.

1. **Split** the request into films. Ask only when the subject is missing or it
   is unclear what belongs together.

2. **Open** a tab for each, one after another, with the command below, outside
   the sandbox: the session on the left, its companion on the right. `<word>` is
   one lowercase word from the subject, and `<skill folder>` this skill's
   absolute path. The request is what the user said about this film and about
   all of them, word for word, with nothing added.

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
start() { hc run --bg --keep --no-parent --cwd "$folder" --label "herdr.space=$space" --label "herdr.tab=$tab" -- "$@"; }
start claude --model claude-opus-5-6 --effort high -n "film/$name" "$brief"
start python3 "<skill folder>/companion.py" "film/$name"

# Core has no command for a tab's name, so set it in its stored layout.
sleep 2
jq -nc '{jsonrpc: "2.0", id: 1, method: "doc.get", params: {name: "herdr-app"}}' | hc connect |
  jq -c --arg tab "$tab" --arg name "film/$name" '{jsonrpc: "2.0", id: 1, method: "doc.set",
    params: ({name: "herdr-app"} + (.result | (.value.spaces[].tabs[] | select(.id == $tab)).name = $name))}' |
  hc connect
echo "film/$name"
```
