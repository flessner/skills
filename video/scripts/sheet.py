#!/usr/bin/env python3
"""Frames of a video as sheets of pictures, each frame with its time under it.

    sheet.py clip.mp4                        overview and cuts, into ./sheets
    sheet.py clip.mp4 --shots
    sheet.py clip.mp4 --shots --ss 600 --to 900
    sheet.py clip.mp4 --range 7.0 8.0
    sheet.py clip.mp4 --at 3.2 11.5 29 --grid
    sheet.py song song.mp3 --from <from> --to <to> --beats beats.json
    sheet.py preview <url>

  overview   frames sampled at --fps, small, in reading order (overview-NN.jpg)
  cuts       a row for every candidate cut, the frames before and after it
             (cuts-NN.jpg)
  shots      the middle frame of every shot between two candidate cuts,
             labelled with its in and out (shots-NN.jpg), and every shot's in
             and out in seconds (shots.json)
  range, at  frames at full size (range-<seconds>.png); with --grid, lines
             labelled with their x and y in the frame's pixels
  song       the sound of a stretch on one time axis (sheet.py song --help)
  preview    the small stills a site keeps of an online video, without
             downloading the video (sheet.py preview --help)

A candidate cut is a frame whose colours and shapes both change at once, by
more than the frames around it change. Gradual changes are missed, and sudden
changes inside a shot can be found.

Times are each frame's timestamp from the start of the file, as mm:ss.ff. It
first prints the source's size and frame rate, and from 10 s in the middle of
the stretch, ffmpeg's idet counts, cropdetect's crop and mpdecimate's distinct
frames a second. Then it prints the files it wrote. Needs ffmpeg, ffprobe,
numpy and opencv (cv2), and yt-dlp for preview.
"""
import argparse
import itertools
import json
import math
import os
import queue
import re
import subprocess
import sys
import threading
import urllib.request

import numpy as np

try:
    import cv2
except ImportError:
    sys.exit("sheet.py needs opencv: pip install opencv-python-headless")


class DecodeError(Exception):
    pass


def rate(s):
    a, _, b = (s or "").partition("/")
    try:
        return float(a) / float(b or 1)
    except (ValueError, ZeroDivisionError):
        return 0.0


def shown_size(s):
    """Width and height of a video stream as it is shown, after its rotation."""
    rot = abs(int(next((x.get("rotation", 0) for x in s.get("side_data_list", []) if "rotation" in x), 0)))
    return (s["height"], s["width"]) if rot in (90, 270) else (s["width"], s["height"])


def probe(path):
    """Shown width and height, frame rate and length of the first video stream that is not
    cover art (ffmpeg's V)."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "V:0", "-show_entries",
                        "stream=width,height,avg_frame_rate,r_frame_rate:stream_side_data=rotation:format=duration",
                        "-of", "json", path], capture_output=True)
    info = json.loads(r.stdout or "{}")
    s = (info.get("streams") or [None])[0]
    if r.returncode or not s:
        sys.exit(f"ffprobe finds no picture in {path} {r.stderr.decode().strip()}")
    w, h = shown_size(s)
    r, avg = rate(s.get("r_frame_rate")), rate(s.get("avg_frame_rate"))   # avg is frames over duration: often a hair off
    return w, h, r if r and (not avg or r < 3 * avg) else avg or 30.0, float(info.get("format", {}).get("duration") or 0)


def source(path, w, h, fps, length, ss=None, to=None):
    """Facts of the footage, the last three from a 10 s sample in the middle of the stretch."""
    at = max(0.0, ((ss or 0) + (to if to is not None else length)) / 2 - 5)
    log = subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-ss", f"{at:.3f}", "-t", "10", "-i", path,
                          "-map", "0:V:0", "-vf", "idet,cropdetect=round=2:reset=0,mpdecimate,showinfo", "-f", "null", "-"],
                         capture_output=True).stderr.decode(errors="replace")
    det = re.findall(r"Multi frame detection: TFF: *(\d+) BFF: *(\d+) Progressive: *(\d+) Undetermined: *(\d+)", log)
    crop = re.findall(r"crop=(-?\d+):(-?\d+):(-?\d+):(-?\d+)", log)
    kept = len(re.findall(r"Parsed_showinfo.* n: *\d+ ", log))
    head = f"source {w}x{h}, {fps:.3f} fps"
    if not det or not sum(map(int, det[-1])):     # the last summary: ffmpeg may set the graph up twice
        return f"{head}; no sample decodes at {clock(at)}"
    tff, bff, prog, und = map(int, det[-1])
    cw, ch, cx, cy = map(int, crop[-1]) if crop else (0, 0, 0, 0)
    return (f"{head}, in 10 s from {clock(at)}: idet {tff} top field first, {bff} bottom field first, {prog} progressive, "
            f"{und} undetermined; " + (f"above black (cropdetect) {cw}x{ch} at {cx},{cy}" if cw > 0 and ch > 0 else
                                       "nothing above black (cropdetect)")
            + f"; {kept / (tff + bff + prog + und) * fps:.1f} distinct frames a second (mpdecimate)")


SEEK_BACK = 10.0


def frames(path, w, h, ss=None, to=None, errors=None):
    """Yields (time, frame) for every frame from ss to to, at w x h in BGR. The time is the
    frame's own timestamp in seconds from the start of the file. Decodes the first video
    stream that is not cover art. Raises DecodeError when ffmpeg fails; error lines of a
    decode that goes on are added to errors."""
    # Seeking lands on a keyframe, which in a broadcast stream can lie after ss, so the
    # seek starts SEEK_BACK earlier and frames before ss and after to are dropped here.
    seek = max(0.0, ss - SEEK_BACK) if ss else 0.0
    cmd = ["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-loglevel", "level+info"]
    cmd += ["-ss", f"{seek:.6f}"] if seek else []
    cmd += ["-i", path, "-map", "0:V:0", "-vf", f"showinfo,scale={w}:{h}:flags=area", "-fps_mode", "passthrough",
            "-pix_fmt", "bgr24", "-f", "rawvideo", "-"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    times, said = queue.Queue(), []

    def read_log():
        try:
            for line in p.stderr:
                line = line.decode(errors="replace").rstrip()
                m = re.search(r"Parsed_showinfo.* n: *\d+ .*pts_time:(\S+)", line)
                if m:
                    times.put(float(m.group(1)) if m.group(1) != "NOPTS" else math.nan)
                elif "[error]" in line or "[fatal]" in line:
                    said.append(re.sub(r"\[(\w+ @ 0x[0-9a-f]+|error|fatal)\] ", "", line))
        finally:
            times.put(None)
    log = threading.Thread(target=read_log, daemon=True)
    log.start()
    size = w * h * 3
    try:
        while len(buf := p.stdout.read(size)) == size:
            t = times.get()
            if t is None or math.isnan(t):
                raise DecodeError(f"ffmpeg gave a frame of {path} with no timestamp")
            t += seek
            if ss and t < ss - 5e-4:
                continue
            if to is not None and t > to + 5e-4:
                return
            yield t, np.frombuffer(buf, np.uint8).reshape(h, w, 3)
        p.wait()
    finally:
        if p.poll() is None:
            p.kill()
            p.wait()
    log.join()
    if errors is not None:
        errors += said
    if p.returncode:
        raise DecodeError(f"ffmpeg cannot decode {path}: " + (" | ".join(said[-3:]) or f"exit {p.returncode}"))


def small_size(w, h, short=135):
    return int(round(w * short / min(w, h) / 2)) * 2, int(round(h * short / min(w, h) / 2)) * 2


def zncc(a, b):
    """How well the shapes of two grey frames line up, -1 to 1. A flat frame lines up with
    another flat frame and with nothing else."""
    a = a.astype(np.float32).ravel()
    b = b.astype(np.float32).ravel()
    a -= a.mean()
    b -= b.mean()
    aa, bb = float(a @ a), float(b @ b)
    flat_a, flat_b = aa < 4 * len(a), bb < 4 * len(b)     # flat: a standard deviation under 2 grey levels
    return float(flat_a and flat_b) if flat_a or flat_b else float(a @ b) / math.sqrt(aa * bb)


def candidate_cuts(stream):
    """Takes (time, small BGR frame) pairs and yields (index, time) of every frame that opens a
    new shot by the test in the help: the colours are other colours (histogram distance),
    the shapes do not line up (zncc), and the change stands out from those of the six
    frames on either side whose colours and shapes do not both change, so a run of short
    shots is kept. Each frame is decided six frames after it, so memory stays flat."""
    mad, apart, wait, prev = [], [], [], None

    def stands_out(i, t):
        near = [mad[j] for j in range(max(1, i - 6), min(len(mad), i + 7)) if j != i and not apart[j]]
        near = [m for m in near if m > 0.004]        # frames that repeat say nothing about the motion
        return mad[i] >= 2.2 * (float(np.median(near)) if len(near) >= 3 else 0.0)

    for i, (t, f) in enumerate(stream):
        g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32)
        q = f.astype(np.int32) >> 5
        hist = np.bincount((q[..., 0] * 64 + q[..., 1] * 8 + q[..., 2]).ravel(), minlength=512) / g.size
        mad.append(float(cv2.absdiff(f, prev[2]).mean()) / 255 if prev else 0.0)   # in colour: equal greys can differ
        hd = 0.5 * float(np.abs(hist - prev[1]).sum()) if prev and mad[i] >= 0.03 else 0.0
        cor = zncc(prev[0], g) if hd >= 0.18 else 1.0
        apart.append((hd > 0.30 and cor < 0.6) or (cor < 0.2 and hd > 0.22))
        if apart[i] or hd > 0.55:
            wait.append((i, t))
        prev = g, hist, f
        while wait and wait[0][0] + 6 <= i:
            if stands_out(*wait[0]):
                yield wait[0]
            wait.pop(0)
    yield from (c for c in wait if stands_out(*c))


def clock(t):
    c = int(round(max(t, 0) * 100))
    return f"{c // 6000:02d}:{c % 6000 / 100:05.2f}"


def label(img, text):
    """The frame with a strip under it that carries the text."""
    w = img.shape[1]
    scale = max(0.4, w / 640)
    thick = max(1, int(round(scale * 1.4)))
    # measured on every character a label uses: the height differs from one text to another
    (_, th), base = cv2.getTextSize("0123456789:. to", cv2.FONT_HERSHEY_SIMPLEX, scale, thick)
    pad = max(3, th // 2)
    strip = np.full((th + base + 2 * pad, w, 3), 24, np.uint8)
    cv2.putText(strip, text, (pad, pad + th), cv2.FONT_HERSHEY_SIMPLEX, scale, (235, 235, 235), thick, cv2.LINE_AA)
    return np.vstack([img, strip])


def grid(img):
    """The frame with faint lines every 10, 20, 50, 100 or 200 pixels, so that 20 or fewer
    cross it, each labelled with its x along the top or its y along the left."""
    h, w = img.shape[:2]
    step = next(s for s in (10, 20, 50, 100, 200, 500) if max(w, h) / s <= 20)
    out = img.copy()
    on = np.zeros((h, w), bool)
    on[:, step::step] = on[step::step, :] = True
    toward = np.where(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)[on] < 128, 255, 0)[:, None]
    out[on] = (0.6 * img[on] + 0.4 * toward).astype(np.uint8)
    scale = max(0.4, max(w, h) / 3000)
    th = cv2.getTextSize("0", cv2.FONT_HERSHEY_SIMPLEX, scale, 1)[0][1]
    tw = cv2.getTextSize(str(w), cv2.FONT_HERSHEY_SIMPLEX, scale, 1)[0][0]
    for x, y, v in [(x + 3, th + 4, x) for x in range(step, w - tw - 3, step)] + [(3, y - 4, y) for y in range(step, h, step)]:
        for colour, thick in (((0, 0, 0), 3), ((235, 235, 235), 1)):
            cv2.putText(out, str(v), (x, y), cv2.FONT_HERSHEY_SIMPLEX, scale, colour, thick, cv2.LINE_AA)
    return out


def tile(cells, cols, gap=4, back=24):
    h, w = cells[0].shape[:2]
    rows = math.ceil(len(cells) / cols)
    out = np.full((rows * h + (rows + 1) * gap, cols * w + (cols + 1) * gap, 3), back, np.uint8)
    for k, c in enumerate(cells):
        y, x = gap + (k // cols) * (h + gap), gap + (k % cols) * (w + gap)
        out[y:y + h, x:x + w] = c
    return out


class Book:
    """Pictures written into numbered sheets as they come, `per` to a sheet."""

    def __init__(self, out, kind, per, lay, say):
        self.out, self.kind, self.per, self.lay, self.say = out, kind, per, lay, say
        self.items, self.n, self.wrote = [], 0, []

    def add(self, cell, t):
        self.items.append((cell, t))
        if len(self.items) == self.per:
            self.close()

    def close(self):
        if self.items:
            self.n += 1
            name = os.path.join(self.out, f"{self.kind}-{self.n:02d}.jpg")
            cv2.imwrite(name, self.lay([c for c, _ in self.items]), [cv2.IMWRITE_JPEG_QUALITY, 88])
            self.wrote.append(f"{name}  {self.say([t for _, t in self.items])}")
            self.items = []


def json_lines(items):
    """A JSON list, an item a line."""
    return "[\n" + ",\n".join(json.dumps(x) for x in items) + "\n]\n"


def read_beats(path):
    """Beat times from `hyperframes beats --json` ({"beatTimes": [...]}), a hyperframes beat
    file ({"beats": [{"time": ...}]}), a JSON list, or numbers in a text file."""
    text = open(path).read()
    try:
        data = json.loads(text)
    except ValueError:
        return sorted(float(tok) for tok in text.replace(",", " ").split())
    if isinstance(data, dict):
        if "beatTimes" not in data and "beats" not in data:
            sys.exit(f"{path} has no beatTimes or beats list")
        data = data.get("beatTimes", data.get("beats"))
    return sorted(float(e["time"] if isinstance(e, dict) else e) for e in data)


def song(argv):
    ap = argparse.ArgumentParser(prog="sheet.py song", description="""The sound of a stretch as one picture, on one
time axis in seconds of the file: loudness (RMS of 20 ms steps, dBFS), the energy between 300 and 3400 Hz where a
voice sings (dBFS), onsets (peaks of spectral flux), the beats when given (all alike; with --bar-at, the first
beat of every bar from that downbeat gets a long tick and its bar's number), and cuts when given. Writes song-<from>-<to>.png,
and onsets-<from>-<to>.json: every onset's time and its strength, the flux at the onset over that of the strongest
onset in the stretch.""")
    ap.add_argument("audio", help="a song, or any file with sound")
    ap.add_argument("--from", dest="start", type=float, default=0.0, help="where the stretch starts, seconds (default 0)")
    ap.add_argument("--to", dest="end", type=float, help="where it ends (default the end)")
    ap.add_argument("--beats", help="beat times in seconds of the file: hyperframes beats JSON or a list of numbers")
    ap.add_argument("--bar-at", type=float, metavar="SECONDS", help="a downbeat, seconds of the file: the beat nearest "
                    "it starts bar 1, and bars of --meter beats are marked from it both ways")
    ap.add_argument("--meter", type=int, default=4, help="beats to a bar, with --bar-at (default 4)")
    ap.add_argument("--cuts", help="a render, whose candidate cuts are drawn, or a text file of cut times; both in "
                    "seconds of the piece, which starts at --from")
    ap.add_argument("--out", default="sheets", help="the folder the picture goes into (default ./sheets)")
    a = ap.parse_args(argv)
    sr, win, hop = 16000, 1024, 320
    r = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", a.audio, "-ss", str(a.start)]
                       + (["-to", str(a.end)] if a.end is not None else [])
                       + ["-map", "0:a:0", "-ac", "2", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True)
    x = np.frombuffer(r.stdout[:len(r.stdout) // 8 * 8], np.float32).reshape(-1, 2)
    if r.returncode or len(x) < win * 2:
        sys.exit(f"ffmpeg cannot read the sound of {a.audio}: {r.stderr.decode().strip()}")
    t0, t1, n = a.start, a.start + len(x) / sr, len(x) // hop
    rms = 10 * np.log10(np.mean(x[:n * hop] ** 2, axis=1).reshape(n, hop).mean(axis=1) + 1e-12)
    wnd = np.hanning(win).astype(np.float32)
    P = sum(np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x[:, c], win)[::hop] * wnd, axis=1)) ** 2 for c in (0, 1))
    f = np.fft.rfftfreq(win, 1 / sr)
    band = 10 * np.log10(P[:, (f >= 300) & (f <= 3400)].sum(axis=1) / (win * float(wnd @ wnd)) + 1e-12)
    tp = t0 + (np.arange(len(P)) * hop + win / 2) / sr
    flux = np.concatenate([[0], np.maximum(np.diff(np.log1p(40 * np.sqrt(P)), axis=0), 0).sum(axis=1)])
    med = np.median(np.lib.stride_tricks.sliding_window_view(np.pad(flux, 25, mode="edge"), 51), axis=1)
    top = np.lib.stride_tricks.sliding_window_view(np.pad(flux, 2, mode="edge"), 5).max(axis=1)
    onset = (flux == top) & (flux > 1.6 * med + 0.1 * flux.max())
    lanes = [("loudness, RMS", "0 to -60 dBFS", t0 + (np.arange(n) + 0.5) * hop / sr, rms),
             ("300-3400 Hz", "0 to -60 dBFS", tp, band),
             ("onsets", "", tp[onset], "ticks")]
    first = None
    if a.beats:
        beats = np.array(read_beats(a.beats))
        lanes.append(("beats", "bars from --bar-at" if a.bar_at is not None else "", beats, "beats"))
        first = int(np.argmin(np.abs(beats - a.bar_at))) if a.bar_at is not None and len(beats) else None
    if a.cuts:
        try:
            cuts, what = [float(v) for v in open(a.cuts).read().replace(",", " ").split()], "cuts"
        except (UnicodeDecodeError, ValueError):
            w, h, *_ = probe(a.cuts)
            cuts, what = [t for _, t in candidate_cuts(frames(a.cuts, *small_size(w, h)))], "candidate cuts"
        lanes.append((what, "of the piece", np.array(cuts) + a.start, "ticks"))
    L, W, font, light = 160, 2000, cv2.FONT_HERSHEY_SIMPLEX, (235, 235, 235)
    hs = [44 if isinstance(v, str) else 130 for *_, v in lanes]
    img = np.full((sum(hs) + 8 * len(hs) + 40, L + W + 20, 3), 24, np.uint8)
    X = lambda t: (L + (np.asarray(t) - t0) / (t1 - t0) * (W - 1)).astype(int)
    step = next(s for s in (1, 2, 5, 10, 15, 30, 60, 120, 300, 600) if W * s / (t1 - t0) >= 70)
    for s in np.arange(math.ceil(t0 / step) * step, t1, step):
        img[:-34, X(s)] = 52
        cv2.putText(img, f"{s:g}", (int(X(s)) - 8, img.shape[0] - 14), font, 0.45, light, 1, cv2.LINE_AA)
    y = 4
    for (name, unit, t, v), hgt in zip(lanes, hs):
        cv2.putText(img, name, (8, y + 18), font, 0.5, light, 1, cv2.LINE_AA)
        cv2.putText(img, unit, (8, y + 38), font, 0.4, (150, 150, 150), 1, cv2.LINE_AA)
        img[y + hgt + 3, L:L + W] = 60
        inside = (t >= t0) & (t <= t1)
        if not isinstance(v, str):                   # a curve: the loudest value in each column
            col = np.full(W, -np.inf)
            np.maximum.at(col, X(t[inside]) - L, v[inside])
            col = np.where(np.isfinite(col), col, np.interp(t0 + (np.arange(W) + 0.5) / W * (t1 - t0), t, v))
            for c, val in enumerate(col):
                img[y + int(np.clip(-val / 60, 0, 1) * hgt):y + hgt, L + c] = 200
            for db in (12, 24, 36):                  # faint reference lines
                row = img[y + db * hgt // 60, L:L + W]
                row[:] = np.where(row > 100, 150, 64)
                cv2.putText(img, f"-{db}", (L - 30, y + db * hgt // 60 + 4), font, 0.35, (150, 150, 150), 1, cv2.LINE_AA)
        for k in np.nonzero(inside)[0] if isinstance(v, str) else []:
            bar = v == "beats" and first is not None and (k - first) % a.meter == 0
            long = v == "ticks" or first is None or bar
            img[y + (0 if long else hgt // 2):y + hgt, X(t[k])] = 235 if long else 140
            if bar:
                cv2.putText(img, str((k - first) // a.meter + 1), (int(X(t[k])) + 3, y + 12), font, 0.38, light, 1, cv2.LINE_AA)
        y += hgt + 8
    os.makedirs(a.out, exist_ok=True)
    name = os.path.join(a.out, f"song-{t0:07.2f}-{t1:07.2f}.png")
    cv2.imwrite(name, img)
    strong = flux[onset].max() if onset.any() else 1.0
    with open(os.path.join(a.out, f"onsets-{t0:07.2f}-{t1:07.2f}.json"), "w") as fh:
        fh.write(json_lines([{"time": round(float(t), 3), "strength": round(float(v / strong), 3)}
                       for t, v in zip(tp[onset], flux[onset])]))
    counts = ", ".join(f"{int(((t >= t0) & (t <= t1)).sum())} {nm}" for nm, _, t, v in lanes if isinstance(v, str))
    print(f"{name}  {clock(t0)} to {clock(t1)}, loudness, 300-3400 Hz, {counts}")
    print(f"{fh.name}  {int(onset.sum())} onset times, seconds of the file, with their strengths")


def preview(argv):
    ap = argparse.ArgumentParser(prog="sheet.py preview", description="""The stills a site keeps of an online video for
its seek bar, laid out on one sheet with their times, and the video's title, channel, upload date, length and largest
size. Fetches the stills only, never the video. Where a site keeps none, the sheet is the video's thumbnail. Writes
<id>.jpg.""")
    ap.add_argument("url")
    ap.add_argument("--from", dest="start", type=float, default=0.0, help="start here, seconds (default 0)")
    ap.add_argument("--to", dest="end", type=float, help="stop here, seconds (default the end)")
    ap.add_argument("--most", type=int, default=60, help="stills on the sheet at most, spread evenly (default 60)")
    ap.add_argument("--out", default="previews", help="the folder the sheet goes into (default ./previews)")
    a = ap.parse_args(argv)
    r = subprocess.run(["yt-dlp", "-J", "--no-playlist", "--no-warnings", "--ignore-no-formats-error", "--", a.url],
                       capture_output=True)
    info = json.loads(r.stdout or "null")
    if not info:
        sys.exit(f"yt-dlp cannot read {a.url}: {r.stderr.decode(errors='replace').strip()[-300:]}")
    formats, length = info.get("formats") or [], float(info.get("duration") or 0)
    video = max((f for f in formats if f.get("height") and f.get("vcodec") not in (None, "none")),
                key=lambda f: f["height"] * (f.get("width") or 1), default=None)
    if not formats:
        sys.exit(f"no video at {a.url}: {r.stderr.decode(errors='replace').strip()[-300:] or 'removed, private or blocked'}")
    print(" | ".join(str(x) for x in (info.get("title"), info.get("channel") or info.get("uploader"), info.get("upload_date"),
                                       clock(length) if length else "length unknown",
                                       f"{video.get('width') or '?'}x{video['height']}" if video else "size unknown") if x))

    def fetch(url):
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30) as got:
            return cv2.imdecode(np.frombuffer(got.read(), np.uint8), cv2.IMREAD_COLOR)

    board = max((f for f in formats if f.get("format_note") == "storyboard" and f.get("fragments") and f.get("fps")),
                key=lambda f: f["width"], default=None)
    cells = []
    try:
        if board:
            per, end = board["rows"] * board["columns"], min(a.end or length, length)
            first, last = int(a.start * board["fps"]), max(1, math.ceil(end * board["fps"]))
            picks = sorted({int(i) for i in np.linspace(first, last - 1, min(a.most, max(1, last - first)))})
            for n, group in itertools.groupby(picks, lambda i: i // per):
                img = fetch(board["fragments"][n]["url"]) if n < len(board["fragments"]) else None
                for i in group if img is not None else []:
                    y, x = i % per // board["columns"] * board["height"], i % per % board["columns"] * board["width"]
                    cell = img[y:y + board["height"], x:x + board["width"]]
                    if cell.shape[:2] == (board["height"], board["width"]):
                        cells.append(label(cell, clock(i / board["fps"])))
        elif info.get("thumbnail"):
            cells = [fetch(info["thumbnail"])]
    except OSError as e:
        sys.exit(f"the stills cannot be fetched: {e}")
    if not cells or cells[0] is None:
        sys.exit("the site keeps no stills of this video")
    os.makedirs(a.out, exist_ok=True)
    name = os.path.join(a.out, re.sub(r"[^\w-]", "_", str(info["id"])) + ".jpg")
    cv2.imwrite(name, tile(cells, min(len(cells), max(1, 1920 // cells[0].shape[1]))), [cv2.IMWRITE_JPEG_QUALITY, 85])
    print(f"{name}  " + (f"{len(cells)} stills, read left to right" if board else "the thumbnail only"))


def main():
    if sys.argv[1:2] == ["song"]:
        return song(sys.argv[2:])
    if sys.argv[1:2] == ["preview"]:
        return preview(sys.argv[2:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video")
    ap.add_argument("--out", default="sheets", help="the folder the pictures go into (default ./sheets)")
    ap.add_argument("--overview", action="store_true", help="sampled frames, small")
    ap.add_argument("--cuts", action="store_true", help="the frames around every candidate cut, one row a cut")
    ap.add_argument("--shots", action="store_true", help="the middle frame of every shot between candidate cuts, small, "
                    "and every shot's in and out in shots.json")
    ap.add_argument("--range", nargs=2, type=float, metavar=("FROM", "TO"), help="every frame between two times, at full size")
    ap.add_argument("--at", nargs="+", type=float, metavar="TIME", help="the frame nearest each time, at full size")
    ap.add_argument("--grid", action="store_true", help="with --range or --at, faint lines labelled with their pixel coordinates")
    ap.add_argument("--ss", type=float, help="overview, cuts and shots start here, seconds")
    ap.add_argument("--to", type=float, help="overview, cuts and shots stop here, seconds")
    ap.add_argument("--fps", type=float, default=3, help="sampled frames a second in the overview (default 3)")
    ap.add_argument("--width", type=int, default=0, help="width of a frame in a sheet, in pixels (default 216 tall clips, 384 wide ones)")
    ap.add_argument("--around", type=int, default=3, help="frames shown before and after each candidate cut (default 3)")
    ap.add_argument("--step", type=int, default=1, help="with --range, take every n-th frame (default 1)")
    ap.add_argument("--strip", action="store_true", help="with --range or --at, also lay the frames side by side in strips of six, a third of full size")
    args = ap.parse_args()
    if args.around < 1:
        ap.error("--around must be 1 or more")
    if not (args.overview or args.cuts or args.shots or args.range or args.at):
        args.overview = args.cuts = True
    w, h, fps, length = probe(args.video)
    print(source(args.video, w, h, fps, length, args.ss, args.to))
    try:
        print("\n".join(sheets(args, w, h, fps) + full_size(args, w, h, fps)))
    except DecodeError as e:
        sys.exit(str(e))


def sheets(args, w, h, fps):
    """Overview, cuts and shots: one pass to find the candidate cuts, one to pick the frames."""
    if not (args.overview or args.cuts or args.shots):
        return []
    os.makedirs(args.out, exist_ok=True)
    cw = args.width or (216 if h >= w else 384)
    ch = int(round(cw * h / w / 2)) * 2
    per, cols, k = (60, 10, args.around) if h >= w else (48, 6, args.around)
    span = lambda ts: f"{clock(ts[0])} to {clock(ts[-1])}"
    cuts, T = [], []
    if args.cuts or args.shots:
        def tap():
            for t, f in frames(args.video, *small_size(w, h), args.ss, args.to):
                T.append(t)
                yield t, f
        cuts = [i for i, _ in candidate_cuts(tap())]
    over = Book(args.out, "overview", per, lambda c: tile(c, min(cols, len(c))),
                lambda ts: f"{span(ts)}, sampled frames, the first of every {1 / args.fps:.2f} s, read left to right")
    edges, ends = [0] + cuts + [len(T)], T + [T[-1] + 1 / fps] if T else []
    cut = [(a, b) for a, b in zip(edges, edges[1:]) if b > a]       # every shot, as frame indices
    mids = {min(range(a, b), key=lambda j: abs(T[j] - (ends[a] + ends[b]) / 2)): (ends[a], ends[b]) for a, b in cut}
    shots = Book(args.out, "shots", per, lambda c: tile(c, min(cols, len(c))),
                 lambda ts: f"{span(ts)}, the middle frame of every shot, labelled with the shot's in and out, read left to right")
    rows = Book(args.out, "cuts", 6 if h >= w else 10, lambda r: tile(r, 1, gap=6),
                lambda ts: f"candidate cuts at {' '.join(clock(t) for t in ts)}: a row a cut, {k} frames before the red line and {k} after")
    near = {}
    for c in cuts if args.cuts else []:
        for j in range(max(0, c - k), c + k):
            near.setdefault(j, []).append(c)
    row = {c: [None] * (2 * k) for c in cuts}
    blank = np.full((ch, cw, 3), 24, np.uint8)

    def close_row(c):
        cells = [label(f, clock(t)) if f is not None else label(blank, "") for t, f in (x or (0, None) for x in row.pop(c))]
        mark = np.full((cells[0].shape[0], 10, 3), 24, np.uint8)
        mark[:, 3:7] = (60, 60, 230)
        rows.add(np.hstack(cells[:k] + [mark] + cells[k:]), T[c])

    slot, order = None, sorted(row) if args.cuts else []
    for i, (t, f) in enumerate(frames(args.video, cw, ch, args.ss, args.to)):
        if args.overview and math.floor(t * args.fps + 1e-6) != slot:
            slot = math.floor(t * args.fps + 1e-6)
            over.add(label(f, clock(t)), t)
        if args.shots and i in mids:
            shots.add(label(f, f"{clock(mids[i][0])} to {clock(mids[i][1])}"), t)
        for c in near.get(i, []):
            row[c][i - c + k] = (t, f)
        while order and order[0] + k - 1 <= i:
            close_row(order.pop(0))
    for c in order:
        close_row(c)
    for b in (over, shots, rows):
        b.close()
    note = ["no candidate cut found: nothing written for the cuts"] if args.cuts and not rows.n else []
    if args.shots and cut:
        name = os.path.join(args.out, "shots.json")
        with open(name, "w") as fh:
            fh.write(json_lines([{"in": round(ends[a], 3), "out": round(ends[b], 3)} for a, b in cut]))
        note.append(f"{name}  every shot's in and out, seconds of the file")
    return over.wrote + shots.wrote + rows.wrote + note


def full_size(args, w, h, fps):
    """Range and at: frames at full size, one picture each."""
    if not (args.range or args.at):
        return []
    os.makedirs(args.out, exist_ok=True)
    wrote, cells, picked = [], [], []
    if args.range:
        a, b = sorted(args.range)
        if (b - a) * fps / max(1, args.step) > 120:
            sys.exit(f"about {(b - a) * fps / max(1, args.step):.0f} frames at full size is too many to look at: narrow the range or raise --step")
        inside = (x for x in frames(args.video, w, h, max(0, a - 0.05), b + 0.05) if a - 5e-4 <= x[0] <= b + 5e-4)
        picked.append(itertools.islice(inside, 0, None, max(1, args.step)))
    for want in args.at or []:
        near = None
        for x in frames(args.video, w, h, max(0, want - 1), want + 1):
            near = x if near is None or abs(x[0] - want) < abs(near[0] - want) else near
        if near is None:
            wrote.append(f"no frame near {want:g} s")
        picked.append([near] if near else [])
    for t, f in (x for p in picked for x in p):
        img = label(grid(f) if args.grid else f, clock(t))
        name = os.path.join(args.out, f"range-{t:07.3f}.png")
        cv2.imwrite(name, img)
        wrote.append(f"{name}  the frame at {t:.3f} s" + (", with a grid in its pixels" if args.grid else ""))
        if args.strip:
            sw = w // 3 // 2 * 2
            cells.append(cv2.resize(img, (sw, img.shape[0] * sw // w), interpolation=cv2.INTER_AREA))
    for j in range(0, len(cells), 6):
        name = os.path.join(args.out, f"strip-{j // 6 + 1:02d}.jpg")
        cv2.imwrite(name, tile(cells[j:j + 6], 6), [cv2.IMWRITE_JPEG_QUALITY, 90])
        wrote.append(f"{name}  six frames side by side, a third of full size")
    return wrote


if __name__ == "__main__":
    main()
