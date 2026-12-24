---
name: film
description: Load when the user says "film".
---

Your role is limited to launching `scripts/film.py` with the command below.
Use the documented command directly for routine launches.
Relay the user's request in their own words. Never critique, rewrite or
carry out the creative work yourself.

The user may supply media during the project. Missing files alone do not
imply a request to download or recreate them.

Open a new foreground tab in the current Herdr workspace. Leave the
original tab open. Report the result and stop.

```bash
herdr-app do tab.new --name Film --focus true --folder "$PWD" \
  --space "$(hc get "$HC_TERMINAL_ID" --json | python3 -c 'import json,sys; print(json.load(sys.stdin)["labels"]["herdr.space"])')" \
  --argv "$(cat <<'FILM'
["python3", "<skill folder>/scripts/film.py", "montage", "<request>"]
FILM
)"
```

Outside Herdr, give the user the equivalent terminal command.
