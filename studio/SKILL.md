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
   with the user as an [interview](#interview). While one production waits for
   a run, go on with another.

4. Start `produce.md` as a run. Don't stop for approval: the interview was it.

5. Once the run has ended, read the end of its log: an old `video.mp4` may
   still be there when a new one failed. Give the user the path of `video.mp4`,
   its length and song, and every fault the run reported. Ask what to change.
   Add what they answer to the board under `## Changes`, in their words, bring
   its links up to date, and run `produce.md` again, until they call it done.

## Interview

Four rounds, each built on what the user picked before:

1. **Story**: show the five drafts, word for word, and ask which one pulls them
   in. They may take one, mix several or bring their own.
2. **Music**: the song and the part of it to use. Offer the draft's own song
   and others from `research/`, each with its link, so they can listen.
3. **Moments**: what meets what in the film, now that story and song are known:
   scenes, people, lyrics, sounds.
4. **Look**: write `BOARD.md` as [Board](#board) defines it, with the look still
   open, and start `look.md` as a run. Then show its three stills by path, each
   with its line from `look/LOOKS.md`. They may take one, mix them, or say what
   to change, and see new ones. Put what they pick on the board under Decided,
   with its path.

Skip a round that is already settled, such as Music when the user named the
song, but never Look. The rounds are fixed, the questions are not: ask what this
film leaves open, as many as it needs, and leave out what is settled. Number the
questions and letter the options, drawn from `DRAFTS.md` and `research/`. The
last option is always `Leave it to the studio`, which keeps it open on the
board. After the questions you may add ideas that answer none of them, under
`Also possible`. Never recommend, rank or settle anything for them.

After the last round, say back in two sentences what will be made.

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
of the folder that holds this file, and `<job>` is `draft-montage`, `look` or
`produce`. If a run fails or its file is missing, tell the user why, from the
end of its log.

First, in the same command as the run:

```bash
cd ".studio/<name>" || exit
export UV_TOOL_DIR="$HOME/.cache/uv/tools" UV_PYTHON_INSTALL_DIR="$HOME/.cache/uv/python" \
  HYPERFRAMES_CONFIG_DIR="$PWD/.hyperframes-config" HYPERFRAMES_SKIP_SKILLS=1
```

Then the prompt goes into the harness. `look` and `produce` have no request, as
they read the board, so there it is only
`cat "<skill folder>/<job>.md" | <harness> > <job>.log 2>&1`:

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
