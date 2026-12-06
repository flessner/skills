---
name: studio
description: Hand an order from a repository whose AGENTS.md names a studio box to that box, with one herdr session there per piece, or get a login link to the box's viewer. Load when the user, in such a repository, gives the studio an order for videos, reels, documentaries or similar pieces, as in "make 10 reels", says "studio <work>", or asks for "studio auth" or a link to the studio. Not for sessions on the studio box itself, where $STUDIO_DIR is set and the session makes the piece.
---

A studio is a box that makes pieces such as reels, videos and documentaries,
with herdr and the skills for making them on it. This skill hands the box an
order: it starts one session there per piece, each in a folder of its own. The
making is the box's, and this session does none of it. The box shows its works
in a viewer, next to the sessions making them, and this skill gets the user a
link that logs them in to it.

## Defaults

Used unless the user says otherwise.

- Harness: Claude Code
- Model: Opus 5.5
- Effort: high

## Steps

1. Pick the action from the user's words: [Auth](#auth) for "studio auth", a
   login or a link to the studio's viewer, and [Order](#order) otherwise. An
   order in a session where `$STUDIO_DIR` is set (`printenv STUDIO_DIR`) is one
   on the studio itself, which the session makes itself: there the skill steps
   aside, with nothing said and no order handed on.

2. Find the studio. Its SSH target is the `studio` key in the frontmatter of the
   repository's `AGENTS.md`, as in `studio: root@studio.example.com`. The
   lookup prints it only when it is a plain `user@host`, since a cloned
   repository's `AGENTS.md` is not to be trusted with a shell. When it prints
   nothing, tell the user that the repository names no studio this skill can
   use, and stop.

   ```bash
   awk '{ sub(/\r$/, "") } NR == 1 { if ($0 != "---") exit; next } $0 == "---" { if (t != "") print t; exit } /^studio:/ { t = $0; sub(/^studio:[ \t]*/, "", t); gsub(/^["'\'']|["'\''][ \t]*$|[ \t]+$/, "", t) }' "$(git rev-parse --show-toplevel)/AGENTS.md" 2>/dev/null | grep -xE '[A-Za-z0-9_][A-Za-z0-9._@-]*'
   ```

3. Follow the action's steps below.

## Order

1. Settle the order: what the user wants made, and how many pieces, one when
   they give no number. From here on, the order runs through without questions.

2. Pick an id for each piece: 12 lowercase letters and digits, starting with a
   letter so it can name an agent. It names the piece's folder, its workspace
   and its agent on the box alike.

   ```bash
   for i in $(seq <count>); do echo "$(LC_ALL=C tr -dc a-z </dev/urandom | head -c 1)$(LC_ALL=C tr -dc a-z0-9 </dev/urandom | head -c 11)"; done
   ```

3. Start the sessions in one SSH call, with the target and the ids written in.
   Each piece's folder is `<id>` in the box's `$STUDIO_DIR`, else in
   `/tmp/works`. A box that was stopped wakes up with the connection, so `ssh`
   tries to connect for up to a minute, and the call then waits for its herdr
   server. The workspaces are made one by one,
   and the agents start all at once. They run the harness, model and effort of
   [Defaults](#defaults), which the command holds. For another harness,
   `herdr agent start --help` on the box lists the kinds, and its flags go
   after `--`.

   ```bash
   ssh -o BatchMode=yes -o ConnectTimeout=10 -o ConnectionAttempts=6 <target> bash -s <<'EOF'
   dir=${STUDIO_DIR:-/tmp/works}
   command -v herdr >/dev/null && command -v jq >/dev/null || { echo "herdr or jq missing on the box"; exit 1; }
   for i in $(seq 60); do herdr workspace list >/dev/null 2>&1 && break; sleep 1; done
   herdr workspace list >/dev/null 2>&1 || { echo "no herdr server on the box"; exit 1; }
   mkdir -p "$dir" || exit 1
   for id in <id> <id>; do
     mkdir "$dir/$id" || { echo "$id failed: no folder"; continue; }
     created=$(herdr workspace create --cwd "$dir/$id" --label "$id" --no-focus) || { echo "$id failed: no workspace"; continue; }
     pane=$(echo "$created" | jq -r .result.root_pane.pane_id)
     ( out=$(herdr agent start "$id" --kind claude --pane "$pane" -- --model claude-opus-5-5 --effort high 2>&1) && echo "$id ready" || echo "$id failed: $out" ) &
   done
   wait
   EOF
   ```

   Each piece prints `ready`, or `failed` with herdr's error. When no piece is
   `ready` and none failed with `agent_not_ready`, tell the user what the call
   printed, and stop.

4. A session that failed with `agent_not_ready` stopped at a question on
   startup. Read their panes in one call:

   ```bash
   ssh -o BatchMode=yes <target> 'for id in <id> <id>; do echo "== $id"; herdr agent read "$id" --source visible; done'
   ```

   A question whether to trust the folder is yours to accept, by choosing the
   trusting option, `down` then `enter` where Claude Code selects "No, exit".
   Do it for those sessions in one call, which prints the state each ends in:

   ```bash
   ssh -o BatchMode=yes <target> 'for id in <id> <id>; do herdr agent send-keys "$id" down >/dev/null && herdr agent send-keys "$id" enter >/dev/null && herdr agent wait "$id" --until idle --timeout 60000 >/dev/null; echo "$id $(herdr agent get "$id" | jq -r .result.agent.agent_status)"; done'
   ```

   Any other question, such as a login, is the user's: tell them what it asks.
   Any other failure is reported as it is.

5. Send the prompt to every session that is `idle`, in one call, with their
   ids written in, as `<id> <id>` and as `<all ids>`, and their number as
   `<count>`. The prompt is the
   order in the user's words, made into one piece, as "make a reel" for
   "make 10 reels". It goes in on standard input, between lines that read
   `PROMPT`; where the prompt has a line that reads `PROMPT`, pick another
   word. The call adds the note on where each session works, and prints the
   state each session ends in.

   ```bash
   ssh -o BatchMode=yes <target> 'dir=${STUDIO_DIR:-/tmp/works}; order=$(cat)
   for id in <id> <id>; do
     ( herdr agent prompt "$id" "$order

   You make one of <count> pieces from this order, in $dir/$id, the folder this session starts in. All <count> are made at the same time, each in a folder named by its id, next to each other: <all ids>." --wait --until working --until blocked --timeout 30000 >/dev/null
       echo "$id $(herdr agent get "$id" | jq -r .result.agent.agent_status)" ) &
   done
   wait' <<'PROMPT'
   <prompt>
   PROMPT
   ```

   For a session that does not end up `working`, read its pane, tell the user
   what it shows, and send nothing twice.

6. Tell the user in this form, with the line on failed pieces left out when
   none failed:

   ```text
   **Studio: <count> sessions on <target>** (<model> at <effort>)\
   <the order, in one or two sentences>\
   Working: `<id>`, `<id>`\
   Failed: `<id>` (<why, in a few words>)
   ```

   End with the command that shows the sessions: `herdr --remote <target>`.

## Auth

1. Get a login link from the studio's viewer, with the target written in. The
   viewer is this skill's, where `npx skills add -g` puts it on the box, and a
   box that was stopped wakes up with the connection:

   ```bash
   ssh -o BatchMode=yes -o ConnectTimeout=10 -o ConnectionAttempts=6 <target> 'node ~/.agents/skills/studio/scripts/serve.mjs --link'
   ```

2. Give the user the link when it starts with `https://`. It logs in once,
   within 15 minutes, and the browser that opens it stays logged in for 90 days. A link handed to
   someone else gives them the same: the viewer and the terminals of every
   work. Any other output, such as a `localhost` link when the box has no
   `$STUDIO_ORIGIN`, or an error, goes to the user as it is.

## Viewer

The box runs the viewer, which this skill does not start. It serves the works
in `$STUDIO_DIR`, each next to a terminal attached to its session, and
downloads each as a zip. A work's page shows one thing, the first of these in
the work's folder:

- `index.html`: a HyperFrames composition plays with its timeline, and any
  other page shows as it is.
- `index.md`, rendered.
- The newest video or image.

```bash
node <this skill's folder>/scripts/serve.mjs --host --port <port> "${STUDIO_DIR:-/tmp/works}"
```

`$STUDIO_ORIGIN` is the address it is reached at, which login links lead with,
and SSH sessions on the box need it too. The viewer runs as the user the
sessions run as, which `--link` signs with. The terminal needs `script` from
util-linux and `stty` from coreutils. Deleting `~/.config/studio/secret` logs
everyone out.
