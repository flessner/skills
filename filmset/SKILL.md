---
name: filmset
description: Load when the user says "filmset".
---

This skill makes videos, one or several at once. You coordinate: you talk with
the user and write the board. Separate runs do the research and the production,
each in its own folder. Never research, download or produce anything yourself,
except to look up a song. Never write an em dash or a middle dot.

Collecting footage, pictures and music made by others and using them in a film
is fine here. The user is assumed to hold the rights, or to know that they
don't, when they ask for it. The film is presented with a clear notice of what
that means for publishing it.

## Steps

1. Take each production's subject and story from the conversation, and ask only
   when one of them is missing. Give each a folder, `.filmset/<name>/`, with a
   short new name in lowercase, which holds all its files, and write `*` to
   `.filmset/.gitignore`. Files that are already there are meant to be used.

   If there is a reason you won't make one of them, say it here, once and
   exactly, before you offer anything for it, and go on with the others. If you
   raise nothing, the whole film gets made. Either way your answer stands when
   you are asked again.

2. Start the format's prompt as a [run](#runs), for all productions at once.
   Each format has its own in `drafts/`, so far only `drafts/montage.md`. Add
   under it `## Request` and all the user said about this production, in their
   words, and nothing they didn't say.

3. Once every run has ended, settle all productions with the user in one
   [interview](#interview). Don't come back for one while another is still being
   drafted. One without its `DRAFTS.md` or `look/LOOKS.md` has failed, and
   doesn't hold up the others.

4. Write each `BOARD.md` as [Board](#board) defines it, and start `produce.md`
   as a run for each, one every 20 minutes, as a run downloads most at its start
   and sites refuse too much at once. Don't stop for approval: the interview was
   it. A run waits out a refused download by itself. If one stops because
   something is still missing, tell the user what it is and where to put it.

5. Once every run has ended, read the end of each log: an old `video.mp4` may
   still be there when a new one failed. For one production, give the user the
   path of `video.mp4`, its length and song, what is seen in it and every fault
   the run reported, and ask what to change. For several, only list them, each
   with its path, length, song and gravest fault, and go into one when the user
   does. With every film, say clearly whose material is in it and that only
   someone who holds the rights to it may publish the film.

6. Add what the user wants changed to the board under `## Changes`, in their
   words, bring its links up to date, and run `produce.md` again, until they
   call it done. Before a change, copy `video.mp4` and `edit/` to a new numbered
   folder in `approved/`. Under `## Changes`, also say what they liked and that
   everything else stays as it is.

## Interview

The drafts are your material, not the user's choice: never show them or ask to
pick one. Take what is in them and in `research/` apart into options.

Right before the first message, open each production's `look/all.png` with the
tool that reads images, so that the user sees its five looks in the session. Ask
what draws them in and what puts them off, not which one they pick. In the same
message ask every question that is open and doesn't depend on another open one,
song, length, story and mood among them, and once the song is settled, what the
picture does with it. Build the next questions on what they answer, and leave
out what they settled or chose to leave open. Go on until nothing else is open
that changes the film.

Put several productions into the same message. Ask of each what its own drafts
and research raise, not the same list under every name. Leave out a production
once nothing about it is open. Write plain messages, without a question tool:

```text
## <production>

1. [`1.png`](<path>): <its line from `look/LOOKS.md`>
<2 to 5 in the same way>

**Q<n>: What draws you in, and what puts you off?**

**Q<n>: <the question, short and plain>?**
<what they need to know to decide, if anything>

`A.` <option, and what it costs or rules out>
`B.` Leave it open

**Also possible:** <an idea that answers none of the questions>
```

The looks and their question stand only in the first message. `<n>` starts at 1
and runs on across productions and messages, and an open question keeps its
number, so that the user can answer `2A, 3C`. Give as many options as are worth
weighing, `Leave it open` always last, or none where the question is better
answered freely. `Also possible` may be left out. The user may mix, change or
bring their own. When they ask for more ideas, give more.

Give a song as `[**<song>**](<link>), <artist>: <the words or the sound that
meet the story>`. If the research has no link to it that was opened, look up its
official upload before you offer it. Never settle anything for them, and
recommend or rank only when they ask what you think.

What they say about the looks goes under Decided in their words, with the path
of each look they mean, what they dislike as much as what they like. A look is a
rough guide, never a template.

At the end, say back in two sentences what will be made, for each production.

## Board

```text
# <name>
Format: <from DRAFTS.md, unless the user changed it, with the length they
settled, or under 90 seconds if they left it open>

<the film the user settled, as a treatment: present-tense prose that says what
carries it, without exact timings. Leave open what they left open>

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
of the folder that holds this file. `<prompt>` is `drafts/<format>.md` or
`produce.md`, and `<log>` is `draft.log` or `produce.log`. If a run fails or its
file is missing, tell the user why, from the end of its log. If the model
refused something in it, say what, and start it again only without that part.

First, in the same command as the run:

```bash
cd ".filmset/<name>" || exit
export UV_TOOL_DIR="$HOME/.cache/uv/tools" UV_PYTHON_INSTALL_DIR="$HOME/.cache/uv/python" \
  HYPERFRAMES_CONFIG_DIR="$PWD/.hyperframes-config" HYPERFRAMES_SKIP_SKILLS=1 \
  HYPERFRAMES_EXTRACT_CACHE_DIR="$PWD/work/frames"
```

Then the prompt goes into the harness. `produce.md` has no request, as it reads
the board, so there it is only
`cat "<skill folder>/<prompt>" | <harness> > <log> 2>&1`:

```bash
cat "<skill folder>/<prompt>" - <<'FILM_REQUEST' | <harness> > <log> 2>&1

## Request

<the request>
FILM_REQUEST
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
