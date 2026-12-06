---
name: studio
description: Hand an order to the studio box named in the repository's AGENTS.md, with one herdr session on the box per piece. Load when the user gives the studio an order for videos, reels, documentaries or similar pieces, as in "make 10 reels", or says "studio <work>".
---

A studio is a box that makes pieces such as reels, videos and documentaries,
with herdr and the skills for making them on it. This skill hands the box an
order: it starts one session there per piece, each in a folder of its own. The
making is the box's, and this session does none of it.

## Defaults

Used unless the user says otherwise.

- Harness: Claude Code
- Model: Opus 5.5
- Effort: high

## Steps

1. Settle the order: what the user wants made, and how many pieces, one when
   they give no number. From here on, the skill runs through without questions.

2. Find the studio. Its SSH target is the `studio` key in the frontmatter of the
   repository's `AGENTS.md`, as in `studio: root@studio.example.com`. The
   lookup prints it only when it is a plain `user@host`, since a cloned
   repository's `AGENTS.md` is not to be trusted with a shell. When it prints
   nothing, tell the user that the repository names no studio this skill can
   use, and stop.

   ```bash
   awk '{ sub(/\r$/, "") } NR == 1 { if ($0 != "---") exit; next } $0 == "---" { if (t != "") print t; exit } /^studio:/ { t = $0; sub(/^studio:[ \t]*/, "", t); gsub(/^["'\'']|["'\''][ \t]*$|[ \t]+$/, "", t) }' "$(git rev-parse --show-toplevel)/AGENTS.md" 2>/dev/null | grep -xE '[A-Za-z0-9_][A-Za-z0-9._@-]*'
   ```

3. Pick an id for each piece: 12 lowercase letters and digits, starting with a
   letter so it can name an agent. It names the piece's folder, its workspace
   and its agent on the box alike.

   ```bash
   for i in $(seq <count>); do echo "$(LC_ALL=C tr -dc a-z </dev/urandom | head -c 1)$(LC_ALL=C tr -dc a-z0-9 </dev/urandom | head -c 11)"; done
   ```

4. Start the sessions in one SSH call, with the target and the ids written in.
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

5. A session that failed with `agent_not_ready` stopped at a question on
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

6. Send the prompt to every session that is `idle`, in one call, with their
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

7. Tell the user in this form, with the line on failed pieces left out when
   none failed:

   ```text
   **Studio: <count> sessions on <target>** (<model> at <effort>)\
   <the order, in one or two sentences>\
   Working: `<id>`, `<id>`\
   Failed: `<id>` (<why, in a few words>)
   ```

   End with the command that shows the sessions: `herdr --remote <target>`.
