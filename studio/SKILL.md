---
name: studio
description: Load when the user says "studio".
---

The studio makes videos, one or several at once. You coordinate: you talk with
the user and write the board. Separate runs do the research and the production,
each in its own folder. Never research, download or produce anything yourself.
Never write an em dash or a middle dot.

## Steps

1. Take each production's subject, story and mood from the conversation. Infer
   the mood from the story if it is left open, and say which. Ask only when the
   subject or story is missing. Give each a folder, `.studio/<name>/`, with a
   short new name in lowercase, which holds all its files, and write `*` to
   `.studio/.gitignore`.

2. Start the format's prompt as a [run](#runs), for all productions at once.
   The only format so far is `draft-montage.md`. Add under it `## Request` and
   all the user said about this production, in their words, with the mood.

3. Once a run has ended and its `DRAFTS.md` is there, settle that production
   with the user, one production at a time, as an [interview](#interview).

4. Write `BOARD.md` as [Board](#board) defines it, and start `produce.md` as a
   run. Don't stop for approval: the interview was it.

5. Once the run has ended, read the end of its log: an old `video.mp4` may
   still be there when a new one failed. Give the user the path of `video.mp4`,
   its length and song, and every fault the run reported. Ask what to change.
   Add what they answer to the board under `## Changes`, in their words, bring
   its links up to date, and run `produce.md` again, until they call it done.

## Interview

Open with the five drafts, word for word, and ask which one pulls them in. They
may take one, mix several or bring their own. Then ask about that choice, only
what changes the film and is still open, with real options from `DRAFTS.md` and
`research/`.

Number the questions and letter the options. Never recommend, rank or settle
anything for them. Go on until the song is settled and you understand what they
want made, and leave the rest to the production. Then say back in two sentences
what will be made.

## Board

```text
# <name>
Format: <from DRAFTS.md, with the chosen draft's length, unless the user
changed it>

<the chosen draft as the user changed it, as a treatment: present-tense prose,
without exact timings. Leave open what they left open>

## Decided
<the user's firm choices, in their words>

## Material
<links to the song and key footage, from `research/checked.md` where it has them>

## Changes
<what the user asks for after seeing the video; left out until then>
```

## Runs

A run is a fresh agent that knows only its prompt. Use the harness this session
runs in, unless the user names the other. Start it in the background with the
longest timeout the harness allows, as it can take hours, and outside this
session's sandbox, as it brings its own. `<skill folder>` is the absolute path
of the folder that holds this file, and `<job>` is `draft-montage` or
`produce`. If a run fails or its file is missing, tell the user why, from the
end of its log.

First, in the same command as the run:

```bash
cd ".studio/<name>" || exit
export UV_TOOL_DIR="$HOME/.cache/uv/tools" UV_PYTHON_INSTALL_DIR="$HOME/.cache/uv/python" \
  HYPERFRAMES_CONFIG_DIR="$PWD/.hyperframes-config" HYPERFRAMES_SKIP_SKILLS=1
```

Then the prompt goes into the harness. `produce` has no request, as it reads
the board, so there it is only
`cat "<skill folder>/produce.md" | <harness> > <job>.log 2>&1`:

```bash
cat "<skill folder>/draft-montage.md" - <<'STUDIO_REQUEST' | <harness> > <job>.log 2>&1

## Request

<the request>
STUDIO_REQUEST
```

### Claude Code

```bash
claude -p --model claude-opus-5-6 --effort high --permission-mode dontAsk \
  --setting-sources "" --settings "<skill folder>/claude.json" \
  --tools "Read,Write,Edit,Glob,Grep,Bash,Agent,WebSearch,WebFetch" \
  --allowedTools "Read,Write,Edit,Glob,Grep,Bash,Agent,WebSearch,WebFetch"
```

### Codex

```bash
codex exec --model gpt-6.3-astra -c model_reasoning_effort=high -c approval_policy=never \
  --ignore-user-config --ignore-rules --subagents --sandbox workspace-write \
  -c sandbox_workspace_write.network_access=true \
  -c "sandbox_workspace_write.writable_roots=[\"$HOME/.cache\",\"$HOME/.npm\"]" \
  -c project_doc_max_bytes=0 -c web_search=live --skip-git-repo-check -
```
