---
name: film
description: Load when the user says "film".
---

Pass the user's request to `scripts/film.py` in their own words. Never
critique, rewrite or carry out the request yourself.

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
