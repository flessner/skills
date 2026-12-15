#!/usr/bin/env python3
"""The time of every sung word in the stretch of a song a piece uses.

    words.py song-full.mp3 --find "<artist> <title>" --from <from> --to <to> --out words.json
    words.py song-full.mp3 --lrc lyrics.lrc --from <from> --to <to> --out words.json --js

Sung lines come with their times from LRCLIB; this places every word inside
its line. A word starts where the voice starts something: the words of a
line are spread over it by their syllables and each is moved to the nearest
onset in the band the voice sings in. Where a word finds no onset it keeps
its spread place.

It writes the words to a file and prints numbers only. The words of a song
stay in files (--js also writes them as a script that sets window.WORDS) and
are never typed out in a command, a page or a report. Only words inside the
stretch are written; a line cut by an edge keeps the words inside it, and its
text is those words.

  song            the recording the lines are timed on, whole
  --lrc FILE      the synced lines, as LRCLIB gives them ([mm:ss.xx] line,
                  <mm:ss.xx> word times if any, an [offset:ms] tag if any).
                  Lines that share one time (a line and its romanisation or
                  translation) count once: the one a transcript hears best,
                  else the first, is kept
  --find QUERY    or: look them up on LRCLIB, take the synced entry whose
                  length matches the recording, and save it beside --out
  --from, --to    the stretch the piece uses, in the song's seconds. Times in
                  the output count from --from, as the piece's own clock does
  --shift S       seconds to add to every line time. The lines were timed on
                  one release of the song, and this recording may be another
                  cut of it, with an intro more or less (a music video ran
                  17 s behind its lines in the tests). The default, auto,
                  measures it from where a transcript heard the song's words;
                  without one nothing is moved, and the wrong lines can end up
                  in the stretch. In a script without spaces, such as Japanese,
                  it is often not measured, and it says so: then give it
  --transcript F  word times a speech recogniser heard (the transcript.json of
                  `npx hyperframes transcribe`). A word it heard stands where
                  it heard it; the words between are placed by onsets. Several
                  files may be given, the most trusted first. In a script
                  without spaces a heard word is matched by its characters
  --transcript-at S
                  the song's time at which the transcribed file starts: by
                  default --from, for a transcript made on the stretch's own
                  file; 0 for one made on the whole song. Every transcript
                  given shares it

How good it is, measured on twelve songs with hand-marked word onsets
(3460 words): by onsets alone a word is within 0.1 s of where it is sung
three times in ten, and half the words are off by more than 0.23 s. With one
recogniser's transcript six words in ten are within 0.1 s and three in four
within 0.2 s; with two (Parakeet first, whisper second) eight in ten are
within 0.2 s. A recogniser hears most of a rap and sometimes nothing of a
sung line under loud guitars. Each word's "by" in the file names how it was
placed: line (the lyrics carry word times), heard, onset or spread.

Needs ffmpeg and numpy.
"""
import argparse
import difflib
import itertools
import json
import os
import re
import subprocess
import sys
import unicodedata
import urllib.parse
import urllib.request

import numpy as np

SR, WIN, HOP = 22050, 1024, 220          # 10 ms a step


# ------------------------------------------------------------------ lines

def read_lrc(text):
    """[(time, line)] in order, and the [offset:] in seconds, to take from every time (word
    times in a line too). A line may carry several times; an empty line marks a rest."""
    out = []
    offset = re.search(r"^\s*\[offset:\s*([+-]?\d+)\s*\]", text, re.M | re.I)
    offset = int(offset.group(1)) / 1000 if offset else 0.0      # positive: the lines come sooner
    for raw in text.splitlines():
        stamps = re.findall(r"\[(\d+):(\d+(?:[.:]\d+)?)\]", raw)
        if not stamps:
            continue
        body = re.sub(r"\[\d+:\d+(?:[.:]\d+)?\]", "", raw).strip()
        if re.search(r"<\d+:\d", body) and not body.startswith("<"):           # words before the first word time start with the line
            m, s = stamps[0]
            body = f"<{m}:{s.replace(':', '.')}>{body}"
        for m, s in stamps:
            out.append((int(m) * 60 + float(s.replace(":", ".")) - offset, body))
    return sorted(out, key=lambda x: x[0]), offset


def find_lrc(query, length):
    url = "https://lrclib.net/api/search?" + urllib.parse.urlencode({"q": query})
    req = urllib.request.Request(url, headers={"User-Agent": "words.py"})
    rows = json.load(urllib.request.urlopen(req, timeout=40))
    rows = [r for r in rows if r.get("syncedLyrics")]
    if not rows:
        sys.exit("LRCLIB has no synced lines for this query")
    return min(rows, key=lambda r: abs((r.get("duration") or 0) - length))


def is_wide(ch):
    return unicodedata.east_asian_width(ch) in "WF"


def split_words(line):
    """Words of a line with their weight in syllables. A script without spaces is cut
    where its kind of letter changes, a kanji run keeping the kana that follow it."""
    inline = re.findall(r"<(\d+):(\d+(?:[.:]\d+)?)>\s*([^<]+)", line)
    if inline:                                            # the line brings its own word times
        return [(w.strip(), syllables(w), int(m) * 60 + float(s.replace(":", "."))) for m, s, w in inline if w.strip()]
    line = re.sub(r"<[^>]*>", " ", line)
    out = []
    for tok in line.split():
        if not any(is_wide(c) for c in tok):
            if re.search(r"\w", tok):
                out.append((tok, syllables(tok), None))
            elif out:                                     # a lone mark stays with the word before it
                out[-1] = (out[-1][0] + tok, out[-1][1], None)
            continue
        kind = lambda c: "kanji" if "一" <= c <= "鿿" or c == "々" else "hira" if "぀" <= c <= "ゟ" else \
            "kata" if "゠" <= c <= "ヿ" else "mark" if not c.isalnum() else "other"
        chunk, last = "", None
        for c in tok:
            k = kind(c)
            new = chunk and k != last and not (last == "kanji" and k == "hira") and k != "mark"
            if new:
                out.append((chunk, sum(2 if kind(x) == "kanji" else 1 for x in chunk if kind(x) != "mark") or 1, None))
                chunk = ""
            chunk += c
            last = k if k != "mark" else last
        if chunk:
            out.append((chunk, sum(2 if kind(x) == "kanji" else 1 for x in chunk if kind(x) != "mark") or 1, None))
    return out


def syllables(word):
    w = re.sub(r"[^a-zà-ÿ0-9]", "", word.lower())
    if not w:
        return 1
    if w.isdigit():
        return 2
    n = len(re.findall(r"[aeiouyà-ÿ]+", w))
    if n > 1 and w.endswith("e") and not w.endswith(("le", "ee", "ie")):
        n -= 1
    return max(1, n)


# ------------------------------------------------------------------ sound

def read_sound(path):
    r = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", path, "-map", "0:a:0", "-ac", "2", "-ar", str(SR),
                        "-f", "f32le", "-"], capture_output=True)
    if r.returncode or not r.stdout:
        sys.exit(f"ffmpeg cannot read the sound of {path}: {r.stderr.decode().strip()}")
    x = np.frombuffer(r.stdout, np.float32).reshape(-1, 2)
    return x[:, 0].copy(), x[:, 1].copy()


def stft(x):
    n = 1 + (len(x) - WIN) // HOP
    out = np.empty((n, WIN // 2 + 1), np.float32)
    w = np.hanning(WIN).astype(np.float32)
    for a in range(0, n, 4096):                           # in pieces, so a whole song fits a small machine
        idx = np.arange(a, min(n, a + 4096))[:, None] * HOP + np.arange(WIN)[None, :]
        out[a:a + len(idx)] = np.abs(np.fft.rfft(x[idx] * w, axis=1))
    return out


def voice_onsets(left, right):
    """Where the voice starts something. The voice sits in the middle of the stereo picture
    and between 300 and 3500 Hz, so what is only on one side is taken away first."""
    mid, side = stft((left + right) / 2), stft((left - right) / 2)
    freq = np.fft.rfftfreq(WIN, 1 / SR)
    band = (freq >= 300) & (freq <= 3500)
    centre = np.maximum(mid[:, band] - 0.9 * side[:, band], 0)
    mag = np.log1p(30 * centre / (np.percentile(centre, 99) + 1e-9))
    flux = np.concatenate([[0], np.maximum(mag[1:] - mag[:-1], 0).sum(axis=1)])
    flux /= np.percentile(flux, 98) + 1e-9
    t = (np.arange(len(flux)) * HOP + WIN / 2) / SR
    w = int(0.4 * SR / HOP)
    pad = np.pad(flux, w, mode="edge")
    c = np.cumsum(np.concatenate([[0], pad]))
    mean = (c[2 * w + 1:] - c[:-2 * w - 1]) / (2 * w + 1)
    peaks = []
    for i in range(3, len(flux) - 3):
        if flux[i] >= flux[i - 3:i + 4].max() and flux[i] > 1.4 * mean[i] + 0.08:
            peaks.append((t[i], float(flux[i])))
    return np.array(peaks, np.float32).reshape(-1, 2)


def heard_shift(lines, heard, pace, length):
    """How far the lines sit from where a recogniser heard their words. Under each shift
    tried, a heard word counts if the same word stands within a second of it in the
    shifted lines, weighed by one over how often the song sings it, so a chorus counts
    but cannot outvote the rest. Returns (shift, words that agree, words heard, the next
    best shift more than 3 s away, its share of the best score)."""
    count, where = {}, {}
    for i, (when, body) in enumerate(lines):
        words = split_words(body) if body else []
        if not words:
            continue
        syl = sum(w[1] for w in words)
        nxt = lines[i + 1][0] if i + 1 < len(lines) else length
        span = min(nxt - when, max(0.6, syl * pace * 1.25 + 0.3))
        done = 0
        for word, weight, _ in words:
            token = norm(word)
            if token:
                count[token] = count.get(token, 0) + 1
                where.setdefault(token, []).append(when + span * done / syl)
            done += weight
    shifts = np.arange(-60, 60.001, 0.05)
    score = np.zeros(len(shifts))
    gaps = []                                              # per heard word that is sung: its distances to where it is sung
    for h in heard:
        token = norm(h["text"])
        if token in where:
            d = h["start"] - np.array(where[token])
            gaps.append(d)
            score += (np.abs(shifts[:, None] - d[None, :]) <= 1.0).any(axis=1) / count[token]
    if not gaps or not score.max():
        return 0.0, 0, len(heard), None, 0.0
    b = int(np.argmax(score))
    far = np.abs(shifts - shifts[b]) > 3.0
    r = int(np.argmax(np.where(far, score, -1)))
    near = np.concatenate([d[np.abs(d - shifts[b]) <= 1.0] for d in gaps])
    return float(np.median(near)), sum(bool((np.abs(d - shifts[b]) <= 1.0).any()) for d in gaps), len(heard), \
        float(shifts[r]), float(score[r] / score[b])


# ------------------------------------------------------------- placing

def place(words, start, end, peaks):
    """Times for the words of one line: spread by syllables, then each moved to an onset,
    in order, never two on one onset. Returns (time, snapped, strength) per word."""
    n = len(words)
    weights = np.array([w[1] for w in words], np.float32)
    frac = np.concatenate([[0], np.cumsum(weights)[:-1]]) / weights.sum()
    prior = start + frac * (end - start)
    sigma = max(0.10, 0.45 * (end - start) / max(n, 1))
    cand = [(float(a), float(b)) for a, b in peaks if start - 0.25 <= a <= end + 0.15]
    result = None
    for _ in range(2):
        pts = sorted([(tt, ss, True) for tt, ss in cand] + [(float(p), 0.0, False) for p in prior])
        m = len(pts)
        tt = np.array([p[0] for p in pts])
        cost = np.full((n, m), np.inf, np.float32)
        back = np.zeros((n, m), np.int32)
        def local(k, j):
            return ((pts[j][0] - prior[k]) / sigma) ** 2 - 1.2 * min(pts[j][1], 2.0) + (0.0 if pts[j][2] else 0.35)
        for j in range(m):
            cost[0, j] = local(0, j)
        for k in range(1, n):
            best, arg = np.inf, 0
            j0 = 0
            for j in range(m):
                while j0 < j and tt[j0] <= tt[j] - 0.06:    # a word needs room before the next
                    if cost[k - 1, j0] < best:
                        best, arg = cost[k - 1, j0], j0
                    j0 += 1
                if best < np.inf:
                    cost[k, j] = best + local(k, j)
                    back[k, j] = arg
        j = int(np.argmin(cost[n - 1]))
        if not np.isfinite(cost[n - 1, j]):
            return [(float(p), False, 0.0) for p in prior]
        pick = [0] * n
        for k in range(n - 1, -1, -1):
            pick[k] = j
            j = back[k, j]
        result = [(pts[j][0], pts[j][2], pts[j][1]) for j in pick]
        got = [(prior[k], r[0]) for k, r in enumerate(result) if r[1]]
        if len(got) < 3:
            break
        a, b = np.polyfit([g[0] for g in got], [g[1] for g in got], 1)   # the line was sung faster or slower than spread
        if not 0.6 <= a <= 1.6:
            break
        prior = a * prior + b
    return result


def read_transcript(path):
    """Words with times out of whatever a recogniser wrote: a list of words, or segments holding words."""
    data = json.load(open(path))
    found = []

    def walk(node):
        if isinstance(node, dict):
            text = node.get("text", node.get("word"))
            if isinstance(text, str) and "start" in node and "words" not in node and "segments" not in node:
                found.append({"text": text, "start": float(node["start"]), "end": float(node.get("end", node["start"]))})
                return
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(data)
    return found


def norm(word):
    return re.sub(r"[^\w]", "", unicodedata.normalize("NFKC", word).lower())


def pieces(word):
    """What of a word a transcript is matched by: the word, or in a script without spaces,
    where a recogniser divides words its own way, each of its characters."""
    token = norm(word)
    return list(token) if any(is_wide(c) for c in token) else [token] if token else []


def join(words):
    out = words[0]
    for w in words[1:]:
        out += ("" if is_wide(out[-1]) and is_wide(w[0]) else " ") + w
    return out


def alike(a, b):
    """How much a heard word is the sung word: the same, or close enough to be a mishearing of it."""
    if a == b:
        return 1.0
    if len(a) < 3 or len(b) < 3:
        return 0.0
    r = difflib.SequenceMatcher(a=a, b=b, autojunk=False).ratio()
    return 0.6 if r >= 0.75 else 0.0


def match_heard(ours, heard):
    """Pairs each sung word with the heard word it is, in order, a heard word counting only
    near the time of its line. ours: [(token, line start, line end)]; heard: [(token, start)].
    Returns {index in ours: index in heard}."""
    n, m = len(ours), len(heard)
    if not n or not m:
        return {}
    score = np.zeros((n + 1, m + 1), np.float32)
    step = np.zeros((n + 1, m + 1), np.int8)
    starts = np.array([h[1] for h in heard])
    for i in range(1, n + 1):
        token, lo, hi = ours[i - 1]
        ok = (starts >= lo - 1.5) & (starts <= hi + 1.5)
        row, up = score[i], score[i - 1]
        for j in range(1, m + 1):
            best, how = up[j], 1
            if row[j - 1] > best:
                best, how = row[j - 1], 2
            if ok[j - 1] and token:
                g = alike(token, heard[j - 1][0])
                if g and up[j - 1] + g > best:
                    best, how = up[j - 1] + g, 3
            row[j], step[i, j] = best, how
    pairs, i, j = {}, n, m
    while i and j:
        if step[i, j] == 3:
            pairs[i - 1] = j - 1
            i, j = i - 1, j - 1
        elif step[i, j] == 2:
            j -= 1
        else:
            i -= 1
    return pairs


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("song")
    ap.add_argument("--lrc")
    ap.add_argument("--find")
    ap.add_argument("--from", dest="start", type=float, default=0.0)
    ap.add_argument("--to", dest="end", type=float)
    ap.add_argument("--shift", default="auto")
    ap.add_argument("--transcript", nargs="+")
    ap.add_argument("--transcript-at", type=float)
    ap.add_argument("--out", default="words.json")
    ap.add_argument("--js", action="store_true", help="also write the words as words.js beside --out, a script that sets window.WORDS")
    args = ap.parse_args()

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    left, right = read_sound(args.song)
    length = len(left) / SR
    end = min(args.end or length, length)
    if args.start >= end:
        sys.exit(f"--from {args.start:.2f} is not before the end of the stretch, {end:.2f} s")
    if args.find:
        best = find_lrc(args.find, length)
        text, found_len = best["syncedLyrics"], best.get("duration") or 0
        lrc_path = os.path.splitext(args.out)[0] + ".lrc"
        open(lrc_path, "w").write(text)
        print(f"lines from LRCLIB entry {best.get('id')}, {best.get('artistName')} - {best.get('trackName')}, timed on a recording "
              f"of {found_len:.0f} s; this one runs {length:.0f} s; saved to {lrc_path}")
        if abs(found_len - length) > 2:
            print(f"  the lengths differ by {abs(found_len - length):.0f} s: the lines may sit off, see the shift below")
    elif args.lrc:
        text = open(args.lrc).read()
    else:
        sys.exit("give the lines: --lrc FILE or --find QUERY")
    lines, offset = read_lrc(text)
    if not lines:
        sys.exit("no timed lines in the lyrics")

    peaks = voice_onsets(left, right)

    # what a recogniser heard, moved onto the song's clock
    at = args.start if args.transcript_at is None else args.transcript_at
    opinions = []
    for f in args.transcript or []:
        heard = read_transcript(f)
        for h in heard:
            h["start"] += at
            h["end"] += at
        last = max((h["start"] for h in heard), default=0.0)
        if last > length + 1.0:
            sys.exit(f"{f} hears a word at {last:.1f} s of the song, past its end ({length:.1f} s): "
                     f"it is not of this recording, or --transcript-at is not where it starts")
        opinions.append(heard)

    # each word heard once, though two transcripts heard it
    heard, seen = [], {}
    for one in opinions:
        heard += [h for h in one if not any(abs(t - h["start"]) < 0.5 for t in seen.get(norm(h["text"]), ()))]
        for h in one:
            seen.setdefault(norm(h["text"]), []).append(h["start"])

    # lines that share a time are one line written twice (the words and their romanisation
    # or translation): the one a transcript hears most of stays, else the first
    said = {p for h in heard for p in pieces(h["text"])}
    def hears(body):
        p = [x for w in split_words(body) for x in pieces(w[0])]
        return sum(x in said for x in p) / max(len(p), 1)
    kept, aside = [], 0
    for _, group in itertools.groupby(lines, key=lambda x: round(x[0], 3)):
        group = list(group)
        sung = [g for g in group if g[1]] or group[:1]
        kept.append(max(sung, key=lambda g: hears(g[1])))
        aside += len(sung) - 1
    lines = kept
    if aside:
        print(f"{aside} lines share their time with another and are set aside, keeping "
              + ("the one the transcript hears most of" if heard else "the first"))

    # how fast this song is sung: the lines that run straight into the next one tell,
    # and a line before a rest is taken to be sung at that pace, not through the rest
    paces = []
    for i, (when, body) in enumerate(lines[:-1]):
        words = split_words(body) if body else []
        gap = lines[i + 1][0] - when
        if words and 0.3 < gap < 12:
            paces.append(gap / sum(w[1] for w in words))
    pace = float(np.percentile(paces, 30)) if len(paces) >= 4 else 0.35   # seconds a syllable, of the denser lines

    # do the lines stand where they are sung? They were timed on some release of the song,
    # and this recording may open with more or less before the first line
    by_ear, agree, voted, other, ratio = heard_shift(lines, heard, pace, length)
    if args.shift != "auto":
        shift = float(args.shift)
        print(f"shift applied to the lines: {shift:+.2f} s, as given")
    elif not heard:
        shift = 0.0
        print("no shift could be measured: no transcript was given, the lines stand where they were timed")
    elif agree < 4 or ratio > 0.7:
        shift = 0.0
        why = f"under no one shift do more than {agree} of the {voted} heard words meet the same word in the lines" if agree < 4 else \
            f"a shift of {other:+.2f} s fits {100 * ratio:.0f} % as well as {by_ear:+.2f} s, as a repeated part can"
        print(f"no shift could be measured: {why}. The lines stand where they were timed; --shift moves them")
    else:
        shift = by_ear if abs(by_ear) > 0.4 else 0.0       # under that, the lines are as right as the hearing
        print(f"shift applied to the lines: {shift:+.2f} s ({agree} of {voted} heard words meet the same word in the lines "
              f"moved {by_ear:+.2f} s; the next best shift, {other:+.2f} s, fits {100 * ratio:.0f} % as well)")
    if abs(shift) > 1.0:
        print("  the lines were timed on another cut of this song and have been moved")

    # where a recogniser heard a word of a line, that time is an anchor, and the words
    # between two anchors are placed between them
    todo = []
    for i, (when, body) in enumerate(lines):
        when += shift
        nxt = lines[i + 1][0] + shift if i + 1 < len(lines) else length
        if not body or when >= end or nxt <= args.start:
            continue
        words = split_words(body)
        if words:
            syl = sum(w[1] for w in words)
            todo.append((i, when, nxt, min(nxt, when + max(0.6, syl * pace * 1.25 + 0.3)), body, words))

    # a word is anchored where its first piece was heard, and ends where its last heard piece does
    anchors = {}
    ours = [(n, k, p, not q) for n, item in enumerate(todo) for k, w in enumerate(item[5]) for q, p in enumerate(pieces(w[0]))]
    for one in opinions:                                   # the first transcript given is trusted first
        got = [(p, h["start"] + (h["end"] - h["start"]) * q / len(ps), h["start"] + (h["end"] - h["start"]) * (q + 1) / len(ps))
               for h in one for ps in [pieces(h["text"])] for q, p in enumerate(ps)]
        pairs = match_heard([(p, todo[n][1], todo[n][2]) for n, k, p, _ in ours], [(p, t) for p, t, _ in got])
        times = [anchors[(n, k)][0] if first and (n, k) in anchors else None for n, k, _, first in ours]
        made = set()
        for i, j in sorted(pairs.items()):
            n, k, _, first = ours[i]
            if ((n, k) in anchors) if first else ((n, k) not in made):
                continue
            t, e = got[j][1], got[j][2]
            before = next((x for x in reversed(times[:i]) if x is not None), None)
            after = next((x for x in times[i + 1:] if x is not None), None)
            if (before is None or t > before) and (after is None or t < after):   # it must fit between what is already known
                anchors[(n, k)] = (t, max(e, t + 0.05)) if first else (anchors[(n, k)][0], max(anchors[(n, k)][1], e))
                made.add((n, k))
                times[i] = t

    out_lines, weak, cut_words = [], [], []
    for n, (i, when, nxt, stop, body, words) in enumerate(todo):
        if all(w[2] is not None for w in words):
            placed = [(w[2] - offset + shift, "line") for w in words]
        else:
            got = [anchors.get((n, k)) for k in range(len(words))]
            placed = [None] * len(words)
            k = 0
            while k < len(words):
                if got[k]:
                    near = peaks[np.abs(peaks[:, 0] - got[k][0]) <= 0.06] if len(peaks) else []
                    tt = float(near[np.argmax(near[:, 1]), 0]) if len(near) else got[k][0]   # the onset it heard, to the frame
                    placed[k] = (tt, "heard")
                    k += 1
                    continue
                j = k
                while j < len(words) and not got[j]:
                    j += 1
                left = got[k - 1][1] if k else when
                right = got[j][0] if j < len(words) else max(stop, left + 0.3)
                if not k and j < len(words) and right - left < 0.1 * j:   # heard before the line's time leaves the words sung before it no room
                    left = min(left, right - sum(w[1] for w in words[:j]) * pace)
                if k and j == len(words):
                    right = min(right, left + sum(w[1] for w in words[k:j]) * pace * 1.5 + 0.3)
                left = min(left, right)                    # a heard word may end after the next starts, or start before its line
                run = place(words[k:j], left, max(right, left + 0.08 * (j - k)), peaks)
                for q, (tt, snapped, _) in enumerate(run):
                    tt = min(max(tt, left), right) if k or j < len(words) else tt
                    placed[k + q] = (tt, "onset" if snapped else "spread")
                k = j
            for k in range(1, len(placed)):                # in order: a word not heard goes after the one before it
                if placed[k][0] <= placed[k - 1][0] and (placed[k][1] != "heard" or placed[k - 1][1] == "heard"):
                    placed[k] = (placed[k - 1][0] + 0.04, placed[k][1])
            for k in range(len(placed) - 2, -1, -1):       # and before a heard word after it
                if placed[k][0] >= placed[k + 1][0]:
                    placed[k] = (placed[k + 1][0] - 0.04, placed[k][1])
        span = end - args.start                            # the piece's clock: a word outside it is left out, one across an edge is cut at it
        kept = []
        for k, ((word, syl, _), (tt, how)) in enumerate(zip(words, placed)):
            stop_k = placed[k + 1][0] if k + 1 < len(placed) else \
                max(min(max(stop, tt + 0.2), tt + max(0.25, syl * 0.45), nxt), tt + 0.05)
            a, b = round(max(tt - args.start, 0.0), 3), round(min(stop_k - args.start, span), 3)
            for edge, at in (("--from", args.start), ("--to", end)):
                if tt < at < stop_k:
                    cut_words.append((edge, at, at - tt, stop_k - at, how))
            if b > a:
                kept.append({"word": word, "start": a, "end": b, "by": how})
        if not kept:
            continue
        entry = {"index": i, "start": min(round(max(when - args.start, 0.0), 3), kept[0]["start"]),
                 "end": max(round(min(nxt - args.start, span), 3), kept[-1]["end"]),
                 "text": join([w["word"] for w in kept]) if len(kept) < len(words) else
                 " ".join(re.sub(r"<\d+:[\d.:]+>", " ", body).split()), "words": kept}
        spread = sum(w["by"] == "spread" for w in entry["words"])
        if 2 * spread > len(entry["words"]):
            weak.append((entry["start"], len(entry["words"]), spread))
        out_lines.append(entry)
    for edge, at, into, left, how in cut_words:            # numbers only: the words stay in the file
        print(f"{edge} {at:.2f} s falls inside a sung word, {into:.2f} s after it starts and {left:.2f} s before "
              f"it ends (placed by {how}, so its ends are estimates)")
    for a, b in zip(out_lines, out_lines[1:]):             # a line's last word ends by the time the next line's first starts
        w = a["words"][-1]
        w["end"] = max(min(w["end"], b["words"][0]["start"]), round(w["start"] + 0.001, 3))

    json.dump({"song": os.path.basename(args.song), "from": args.start, "to": end, "shift": shift, "lines": out_lines},
              open(args.out, "w"), ensure_ascii=False, indent=1)
    js = os.path.splitext(args.out)[0] + ".js"
    if args.js:
        with open(js, "w") as f:
            f.write("window.WORDS = " + json.dumps({"lines": out_lines}, ensure_ascii=False) + ";\n")

    by = [w["by"] for line in out_lines for w in line["words"]]
    print(f"{len(out_lines)} lines, {len(by)} words in {args.start:.2f} to {end:.2f} s -> {args.out}" + (f" and {js}" if args.js else ""))
    names = {"line": "carry their own times in the lyrics", "heard": "stand where a recogniser heard them",
             "onset": "stand on an onset of the voice near their place by syllables", "spread": "found nothing and are spread by syllables"}
    for how, said in names.items():
        if how in by or how in ("onset", "spread"):
            print(f"  by {how}: {by.count(how)} words ({100 * by.count(how) / max(len(by), 1):.0f} %) {said}")
    for start, count, spread in sorted(weak, key=lambda x: -x[2] / x[1])[:6]:
        print(f"  line at {start:.2f} s: {spread} of its {count} words spread")

if __name__ == "__main__":
    main()
