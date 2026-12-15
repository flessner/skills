#!/usr/bin/env python3
"""Measures a finished render and reports what it found, with times.

    check.py render.mp4
    check.py render.mp4 --length <seconds> --beats beats.json --from <from>
    check.py render.mp4 --size <width>x<height> --fps <fps> --json
    check.py render.mp4 --observe

Reports, in this order:

  file          container, codecs, pixel format, the size as shown (after
                rotation), the frame rate, the length (and where the picture
                starts, when not at 0), the sound's codec, channels and length,
                and the sound's first and last 4 ms: their peak and RMS, and the
                first and last sample, the step from and to digital zero
  loudness      integrated loudness (LUFS), loudness range, true peak (dBTP)
  cuts          the time of every candidate cut (sheet.py's detector), and with
                --beats each cut's offset to the nearest beat
  observations  only with --observe, one line each, with its time: black stretches (and black but
                for a small bright area); dark stretches of 1 s or more;
                stretches of 1 s or more in which nothing moves (each frame
                like the one before and like the first of the stretch); silent
                stretches (below -60 dBFS) of 0.5 s or more; shots of 1 to 5
                frames
  faults        see below

Exits 1 only for these faults, and 0 otherwise:

  - the picture or the sound does not decode, or decodes only in part
  - the size as shown is not --size, or the frame rate is not --fps, when given
  - the length is outside --length, when --length is given
  - the true peak is above --peak
  - the sound and the picture differ in length by more than a frame
  - the frame rate is variable (frame intervals differ by more than a quarter
    of the usual one)

A file with no sound is reported, not a fault. Needs ffmpeg, ffprobe, numpy and
opencv (cv2), and sheet.py beside it.
"""
import argparse
import json
import math
import subprocess
import sys

import numpy as np

from sheet import DecodeError, candidate_cuts, clock, frames, read_beats, shown_size, small_size
import cv2  # noqa: E402 (sheet.py says how to install it)


def run(cmd):
    return subprocess.run(cmd, capture_output=True)


def runs(mask):
    """[start, end) of every run of True."""
    out, start = [], None
    for i, m in enumerate(list(mask) + [False]):
        if m and start is None:
            start = i
        elif not m and start is not None:
            out.append((start, i))
            start = None
    return out


def finite(v):
    return v if v is not None and math.isfinite(v) else None


def loudness(path, faults):
    r = run(["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-i", path, "-map", "0:a:0", "-af", "ebur128=peak=true",
             "-f", "null", "-"])
    text = r.stderr.decode(errors="replace")
    if r.returncode:
        faults.append(f"the sound does not decode: {text.strip().splitlines()[-1] if text.strip() else r.returncode}")
    val = {}
    for line in text[text.rfind("Summary:"):].splitlines():
        for key, name in (("I:", "lufs"), ("LRA:", "lra"), ("Peak:", "true_peak")):
            if line.strip().startswith(key):
                try:
                    val[name] = float(line.split()[1])
                except (IndexError, ValueError):
                    pass
    return val


def read_sound(path, faults, sr=48000):
    """The sound as two channels from the start of the file (mono is doubled, so a stereo
    pair in opposite phase is not summed away)."""
    r = run(["ffmpeg", "-nostdin", "-v", "error", "-i", path, "-map", "0:a:0", "-af", "aresample=async=1:first_pts=0",
             "-ac", "2", "-ar", str(sr), "-f", "f32le", "-"])
    err = r.stderr.decode(errors="replace").strip()
    if r.returncode or err or len(r.stdout) % 8:
        faults.append(f"the sound decodes {'only in part' if len(r.stdout) else 'not at all'}: "
                      + (err.splitlines()[-1] if err else f"exit {r.returncode}, {len(r.stdout)} bytes"))
    return np.frombuffer(r.stdout[:len(r.stdout) // 8 * 8], np.float32).reshape(-1, 2), sr


def db(v):
    return f"{20 * math.log10(v):.1f}" if v > 0 else "-inf"


def sound_edge(seg, sample):
    """Peak and RMS of a stretch of sound, and one sample's size, in dBFS."""
    return (f"peak {db(float(np.abs(seg).max()))}, RMS {db(math.sqrt(float(np.mean(seg ** 2))))} dBFS, "
            f"{'first' if sample == 0 else 'last'} sample {db(float(np.abs(seg[sample]).max()))} dBFS")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video")
    ap.add_argument("--size", default="any", help="the size asked for, WxH as shown, or any (default any)")
    ap.add_argument("--fps", type=float, default=0, help="the frame rate asked for, 0 for any (default 0)")
    ap.add_argument("--length", help="the length asked for in seconds, MIN-MAX or one number (default any)")
    ap.add_argument("--peak", type=float, default=-1, help="the true peak the sound may reach, dBTP (default -1)")
    ap.add_argument("--beats", help="beat times: hyperframes beats JSON, a JSON list or numbers in a text file")
    ap.add_argument("--from", dest="start", type=float, default=0, help="where the piece starts in the song the beats "
                    "are of, seconds (as sheet.py song --from; default 0)")
    ap.add_argument("--json", action="store_true", help="print the report as JSON")
    ap.add_argument("--observe", action="store_true", help="also list black, dark, still and silent stretches and "
                    "very short shots, with their times")
    args = ap.parse_args()

    r = run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", args.video])
    if r.returncode:
        sys.exit(f"ffprobe cannot read {args.video}: {r.stderr.decode().strip()}")
    info = json.loads(r.stdout)
    video = [s for s in info["streams"] if s["codec_type"] == "video" and not s.get("disposition", {}).get("attached_pic")]
    audio = [s for s in info["streams"] if s["codec_type"] == "audio"]
    if not video:
        sys.exit(f"no picture in {args.video}")
    v, faults, seen = video[0], [], []
    w, h = shown_size(v)
    facts = dict(container=info.get("format", {}).get("format_name"), codec=v.get("codec_name"), pix_fmt=v.get("pix_fmt"),
                 size=f"{w}x{h}", sample_aspect=v.get("sample_aspect_ratio", "1:1"),
                 sound=audio[0].get("codec_name") if audio else None)

    # the picture: every frame small and grey, with its own time
    S, T, errors = [], [], []

    def tap():
        for t, f in frames(args.video, *small_size(w, h), errors=errors):
            S.append(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY))
            T.append(t)
            yield t, f
    try:
        cuts = [i for i, _ in candidate_cuts(tap())]
    except DecodeError as e:
        cuts = []
        faults.append(f"the picture decodes {'only to ' + clock(T[-1]) if T else 'not at all'}: {e}")
    if errors and not any(f.startswith("the picture") for f in faults):
        faults.append(f"ffmpeg reported {len(errors)} errors decoding the picture: {errors[0]}")
    if len(S) < 2:
        faults.append("fewer than two frames decode")
        return report(args, facts, {}, [], [], faults)
    S, T = np.array(S), np.array(T)
    step = np.diff(T)
    gap = float(T[-1] - T[0]) / (len(T) - 1)
    if gap <= 0:
        faults.append(f"all {len(T)} frames have the timestamp {T[0]:.3f} s")
        return report(args, facts, {}, [], [], faults)
    fps = 1 / gap
    end = T[-1] + gap
    facts.update(fps=round(fps, 3), frames=len(T), length=round(end - T[0], 3))
    if abs(T[0]) > 5e-4:
        facts.update(picture_starts=round(float(T[0]), 3))
    if step.max() - step.min() > gap / 4:
        faults.append(f"the frame rate is variable: frames are {step.min() * 1000:.1f} to {step.max() * 1000:.1f} ms apart")
    if args.size != "any" and facts["size"] != args.size:
        faults.append(f"the size is {facts['size']}, asked was {args.size}")
    if args.fps and abs(fps - args.fps) > 0.01:
        faults.append(f"the frame rate is {fps:.3f}, asked was {args.fps:g}")
    if args.length:
        lo, _, hi = args.length.partition("-")
        lo, hi = float(lo), float(hi or lo)
        if not lo - gap / 2 <= end - T[0] <= hi + gap / 2:
            faults.append(f"the length is {end - T[0]:.3f} s, asked was {lo:g}" + (f" to {hi:g} s" if hi != lo else " s"))

    # the sound
    loud = {}
    if audio:
        loud = loudness(args.video, faults)
        x, sr = read_sound(args.video, faults)
        facts.update(channels=audio[0].get("channels"), sound_length=round(len(x) / sr, 3))
        if abs(len(x) / sr - end) > gap + 1e-3:
            faults.append(f"the sound runs {len(x) / sr:.3f} s and the picture {end:.3f} s")
        if len(x):
            n4 = int(sr * 0.004)
            facts.update(sound_first_4ms=sound_edge(x[:n4], 0), sound_last_4ms=sound_edge(x[-n4:], -1))
        hop = int(sr * 0.01)
        ms = np.mean(x[:len(x) // hop * hop] ** 2, axis=1).reshape(-1, hop).mean(axis=1)
        for a, b in runs(ms < 1e-6):
            if (b - a) * 0.01 >= 0.5:
                seen.append((a * 0.01, f"silent (below -60 dBFS) for {(b - a) * 0.01:.2f} s"))
        if finite(loud.get("true_peak")) is not None and loud["true_peak"] > args.peak:
            faults.append(f"the true peak is {loud['true_peak']:.1f} dBTP, above {args.peak:g}")
    loud = {k: finite(val) for k, val in loud.items()}

    # the picture's observations
    n = len(S)
    flat = S.reshape(n, -1)
    mean, top, p95 = flat.mean(axis=1), np.percentile(flat, 99.5, axis=1), np.percentile(flat, 95, axis=1)
    edge = lambda i: T[i] if i < n else end
    said = lambda k: "1 frame" if k == 1 else f"{k} frames"
    bounds = [0] + cuts + [n]
    for a, b in zip(bounds, bounds[1:]):
        if b - a <= 5 and len(bounds) > 2:
            seen.append((T[a], f"a shot of {said(b - a)} ({edge(b) - T[a]:.2f} s)"))
    black = top < 40
    for a, b in runs(black):
        but = " but for a small bright area" if flat[a:b].max() >= 40 else ""
        seen.append((T[a], f"black{but} for {edge(b) - T[a]:.2f} s ({said(b - a)})"))
    for a, b in runs((mean < 20) & (p95 < 80) & ~black):
        if edge(b) - T[a] >= 1.0:
            seen.append((T[a], f"dark for {edge(b) - T[a]:.2f} s (mean brightness {mean[a:b].mean() / 2.55:.0f} %)"))
    apart = lambda i, j: np.abs(S[i].astype(np.float32) - S[j]).mean() / 255
    a = 0                                           # frames a .. j - 1 are one picture
    for j in range(1, n + 1):                       # like the one before, and the first of the run: a slow push
        if j == n or black[j] or apart(j, j - 1) >= 0.0012 or apart(j, a) >= 0.0024:
            if not black[a] and edge(j) - T[a] >= 1.0:
                seen.append((T[a], f"nothing moves for {edge(j) - T[a]:.2f} s"))
            a = j

    cut_rows = [{"time": round(float(T[c]), 3)} for c in cuts]
    if args.beats:
        grid = np.array(read_beats(args.beats)) - args.start
        for row in cut_rows if len(grid) else []:
            row["to_nearest_beat"] = round(float(row["time"] - grid[np.argmin(np.abs(grid - row["time"]))]), 3)
    return report(args, facts, loud, cut_rows, sorted(seen), faults)


def report(args, facts, loud, cuts, seen, faults):
    if args.json:
        out = {"file": facts, "loudness": loud, "cuts": cuts, "faults": faults}
        if args.observe:
            out["observations"] = [{"time": round(float(t), 3), "what": w} for t, w in seen]
        print(json.dumps(out, indent=1))
    else:
        print("file      " + ", ".join(f"{k} {val}" for k, val in facts.items()))
        print("loudness  " + (", ".join(f"{k} {'-inf' if val is None else val}" for k, val in loud.items()) or "no sound"))
        print("cuts      " + (" ".join(f"{c['time']:.2f}" + (f" ({c['to_nearest_beat']:+.3f})" if "to_nearest_beat" in c else "")
                                       for c in cuts) or "none") + ("  (offset to the nearest beat in brackets)" if args.beats else ""))
        if args.observe:
            print("observations")
            print("\n".join(f"  {clock(t)}  {w}" for t, w in seen) or "  none")
        print("faults")
        print("\n".join(f"  {f}" for f in faults) or "  none")
    sys.exit(1 if faults else 0)


if __name__ == "__main__":
    main()
