#!/usr/bin/env python3
"""matte.py: a clean, steady cut-out of the subject of a shot.

  matte.py shot.mp4 --out mat/shot                 the largest subject
  matte.py shot.mp4 --out mat/shot --keep 540,900  the subject at that point of the first frame
  matte.py shot.mp4 --ss 2.0 --to 4.5 --keep all   a stretch of a file, everything the model sees
  matte.py still.jpg --out mat/still               a still

Give it the shot as it is used in the piece: cut to its length and framed at
the piece's size. It writes into --out:

  alpha.mp4      the matte, white subject on black, same size and rate as the shot
  cutout.webm    the subject alone, VP9 with alpha (Chromium plays the alpha in a <video>;
                 ffmpeg needs `-c:v libvpx-vp9` before `-i` to read it)
  preview.mp4    the shot beside the cut-out over a dimmed copy of it, for inspection
  report.json    the numbers for every frame
  (a still gives alpha.png, cutout.png and preview.jpg)

Frame i is the frame a <video> of the shot shows at --ss + i/fps: the last one
whose own time is not later, as track.py reads them. An odd width or height is
scaled to the even size below it in alpha.mp4 and cutout.webm.

The numbers are measured on the final matte, after its edge is redrawn. It
prints, for each of these, the frames (counted from 0) and the times in the
input file where the number passes its mark, and the highest value there:

  flicker  share of the matte that differs from the last frame's, carried along by the motion (0.11)
  jump     change of the subject's area from the last frame (0.22)
  ragged   length of the outline against a smoothed outline (1.9)
  soft     share of the matte that is half open (0.38)
  empty    next to no subject
  cut      a candidate cut by sheet.py's test: another shot may begin

A number past its mark is a place to look, not a fault: a subject coming
closer jumps in size, hair is ragged, motion blur is soft. The exit status is
0 unless the tool failed, the decode stopped short of the stretch, or every
frame is empty.

Models (rembg's):
  u2net            what stands out in the frame: a person, a car, a horse alone   (default)
  u2net_human_seg  people only, without what they hold or sit at
  isnet-anime      drawn characters; three times slower, finer edges
  birefnet-general-lite
                   the most exact by far, where u2net sees half a subject or none: horses in a
                   race, a dark subject, a busy frame. Thirty times slower than u2net; with
                   --every 3 a shot of three seconds takes some minutes, a still a few seconds.
  A model the machine lacks is fetched on first use (birefnet 214 MB).

The model works on one shot: a file with a cut in it is two shots.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile


def cpu_budget():
    """CPUs this process may really use: a container's quota, not the host's cores."""
    try:
        quota, period = open("/sys/fs/cgroup/cpu.max").read().split()
        if quota != "max":
            return max(1, int(float(quota) / float(period) + 0.5))
    except (OSError, ValueError):
        pass
    try:
        return max(1, len(os.sched_getaffinity(0)))
    except AttributeError:
        return os.cpu_count() or 1


THREADS = int(os.environ.get("MATTE_THREADS") or min(cpu_budget(), 8))
# onnxruntime and OpenCV size their pools by the host's cores; inside a box with
# two CPUs that makes thirty threads fight over two, several times slower.
os.environ["OMP_NUM_THREADS"] = str(THREADS)

import numpy as np  # noqa: E402
import cv2  # noqa: E402

cv2.setNumThreads(THREADS)

from sheet import candidate_cuts  # noqa: E402
from track import frames_of  # noqa: E402

STILLS = (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff")


def die(msg):
    sys.stdout.flush()
    print(f"matte: {msg}", file=sys.stderr)
    sys.exit(1)


def probe(path):
    """Size as shown, frame rate and the time the video ends, of the first video stream
    that is not a cover picture."""
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "V:0", "-show_entries",
         "stream=width,height,r_frame_rate,avg_frame_rate,start_time,duration:stream_side_data=rotation"
         ":format=start_time,duration", "-of", "json", path], capture_output=True, text=True)
    j = json.loads(out.stdout or "{}")
    if out.returncode or not j.get("streams"):
        die(f"cannot read {path}: {out.stderr.strip() or 'no video stream'}")
    s, f = j["streams"][0], j.get("format", {})

    def num(v):
        a, _, b = str(v or "").partition("/")
        try:
            return float(a) / float(b or 1)
        except (ValueError, ZeroDivisionError):
            return 0.0
    # r_frame_rate is the rate the frames keep to; avg is frames over duration, often a hair off
    r, avg = num(s.get("r_frame_rate")), num(s.get("avg_frame_rate"))
    fps = r if r and (not avg or r < 3 * avg) else avg or 30.0
    w, h = int(s["width"]), int(s["height"])
    for sd in s.get("side_data_list", []):
        if abs(int(sd.get("rotation", 0))) in (90, 270):
            w, h = h, w
    if num(s.get("duration")):
        end = num(s.get("start_time")) + num(s["duration"])
    else:
        end = num(f.get("start_time")) + num(f.get("duration"))
    return w, h, fps, end


class Writer:
    """A pipe into ffmpeg for raw frames."""

    def __init__(self, path, w, h, fps, pix, args):
        self.p = subprocess.Popen(
            ["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "rawvideo", "-pix_fmt", pix,
             "-s", f"{w}x{h}", "-r", f"{fps:.6f}", "-i", "-", "-an"] + args + [path],
            stdin=subprocess.PIPE)

    def write(self, arr):
        self.p.stdin.write(np.ascontiguousarray(arr).tobytes())

    def close(self):
        self.p.stdin.close()
        if self.p.wait():
            die("ffmpeg failed while writing")


# ---------------------------------------------------------------- the model

def session_options():
    """Sessions that give memory back: onnxruntime's arena otherwise keeps the
    largest thing it ever held, which in a box of 8 GB is the whole box."""
    import onnxruntime as ort
    o = ort.SessionOptions()
    o.intra_op_num_threads = THREADS
    o.inter_op_num_threads = 1
    o.enable_cpu_mem_arena = False
    o.enable_mem_pattern = False
    return o


class Model:
    """One session for the whole shot. A model looks at a small square (320 px,
    or 1024 for the isnet ones), so a frame is handed over at that size."""

    def __init__(self, name):
        try:
            from rembg import new_session
        except ImportError:
            die("rembg is not installed (pip install 'rembg[cpu]')")
        self.s = new_session(name, sess_opts=session_options())
        inp = self.s.inner_session.get_inputs()[0]
        self.name = inp.name
        self.size = int(inp.shape[2]) if isinstance(inp.shape[2], int) else 1024
        isnet = name.startswith("isnet")
        self.mean = (0.485, 0.456, 0.406)
        self.std = (1.0, 1.0, 1.0) if isnet else (0.229, 0.224, 0.225)
        # These three are read directly; any other model goes through the
        # library's own reading of it, which knows its scaling and its output.
        self.direct = isnet or name.startswith("u2net") or name == "silueta"

    def __call__(self, bgr):
        """Alpha of a BGR picture, float32 in 0..1, at about the model's own size."""
        from PIL import Image
        S = self.size
        h, w = bgr.shape[:2]
        k = S / max(w, h)
        nw, nh = max(1, int(round(w * k))), max(1, int(round(h * k)))
        small = cv2.resize(bgr, (nw, nh), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
        x0, y0 = (S - nw) // 2, (S - nh) // 2
        if (nw, nh) != (S, S):
            # A tall or wide frame is set into the square whole, on a blur of
            # its own edges: squeezed into it, a horse stops looking like one.
            canvas = cv2.copyMakeBorder(small, y0, S - nh - y0, x0, S - nw - x0, cv2.BORDER_REPLICATE)
            canvas = cv2.GaussianBlur(canvas, (0, 0), S / 64)
            canvas[y0:y0 + nh, x0:x0 + nw] = small
        else:
            canvas = small
        pil = Image.fromarray(cv2.cvtColor(canvas, cv2.COLOR_BGR2RGB))
        if not self.direct:
            pred = np.asarray(self.s.predict(pil)[0].convert("L")).astype(np.float32) / 255.0
            return np.clip(pred[y0:y0 + nh, x0:x0 + nw], 0, 1)
        feed = self.s.normalize(pil, self.mean, self.std, (S, S))
        pred = self.s.inner_session.run(None, feed)[0][0, 0].astype(np.float32)
        lo, hi = float(pred.min()), float(pred.max())
        # Stretched to the full range only when the model is sure it sees
        # something: a frame without a subject stays empty instead of noise.
        if hi > 0.6 and hi > lo:
            pred = (pred - lo) / (hi - lo)
        return np.clip(pred[y0:y0 + nh, x0:x0 + nw], 0, 1)


# ---------------------------------------------------------------- helpers

def fit(w, h, long_side):
    k = min(1.0, long_side / max(w, h))
    return max(2, int(round(w * k))), max(2, int(round(h * k)))


def grid(w, h):
    xs, ys = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return xs, ys


def warp(img, flow, xs, ys):
    """img as seen from the frame the flow starts in (flow points into img's frame)."""
    return cv2.remap(img, xs + flow[..., 0], ys + flow[..., 1], cv2.INTER_LINEAR,
                     borderMode=cv2.BORDER_REPLICATE)


def components(binary, min_area):
    n, lab, stats, cent = cv2.connectedComponentsWithStats(binary.astype(np.uint8), 8)
    return lab, [(i, stats[i, cv2.CC_STAT_AREA], cent[i]) for i in range(1, n)
                 if stats[i, cv2.CC_STAT_AREA] >= min_area]


def pick_first(lab, comps, keep, w, h):
    if not comps:
        return None
    if keep == "largest":
        return max(comps, key=lambda c: c[1])[0]
    if keep == "centre":
        return min(comps, key=lambda c: (c[2][0] - w / 2) ** 2 + (c[2][1] - h / 2) ** 2)[0]
    x, y = keep
    x, y = int(min(max(x, 0), w - 1)), int(min(max(y, 0), h - 1))
    if lab[y, x]:
        hit = [c for c in comps if c[0] == lab[y, x]]
        if hit:
            return hit[0][0]
    # The point missed: the component whose nearest pixel lies closest to it.
    best, bd = None, 1e18
    for i, _, _ in comps:
        py, px = np.nonzero(lab == i)
        d = float(((px - x) ** 2 + (py - y) ** 2).min())
        if d < bd:
            best, bd = i, d
    return best


def bbox(mask):
    ys, xs = np.nonzero(mask)
    if not len(xs):
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def pad_box(b, w, h, frac, square=True):
    x0, y0, x1, y1 = b
    bw, bh = x1 - x0, y1 - y0
    px, py = bw * frac + 8, bh * frac + 8
    x0, y0, x1, y1 = x0 - px, y0 - py, x1 + px, y1 + py
    if square:  # the model squares what it gets; a square crop is not squeezed
        side = max(x1 - x0, y1 - y0)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        x0, x1, y0, y1 = cx - side / 2, cx + side / 2, cy - side / 2, cy + side / 2
        if x0 < 0:
            x1 -= x0; x0 = 0
        if y0 < 0:
            y1 -= y0; y0 = 0
        if x1 > w:
            x0 -= x1 - w; x1 = w
        if y1 > h:
            y0 -= y1 - h; y1 = h
    return max(0, int(x0)), max(0, int(y0)), min(w, int(round(x1))), min(h, int(round(y1)))


def guided(I, p, r, eps, s):
    """Fast guided filter with a colour guide: p takes on the edges of I.
    I: HxWx3 float32 in 0..1, p: HxW float32, r: radius in pixels of I."""
    h, w = p.shape
    ws, hs = max(2, w // s), max(2, h // s)
    Is = cv2.resize(I, (ws, hs), interpolation=cv2.INTER_AREA)
    ps = cv2.resize(p, (ws, hs), interpolation=cv2.INTER_AREA)
    k = 2 * max(1, int(round(r / s))) + 1

    def box(x):
        return cv2.blur(x, (k, k), borderType=cv2.BORDER_REFLECT)

    mI, mp = box(Is), box(ps)
    cov = box(Is * ps[..., None]) - mI * mp[..., None]
    r_, g_, b_ = Is[..., 0], Is[..., 1], Is[..., 2]
    mr, mg, mb = mI[..., 0], mI[..., 1], mI[..., 2]
    rr = box(r_ * r_) - mr * mr + eps
    rg = box(r_ * g_) - mr * mg
    rb = box(r_ * b_) - mr * mb
    gg = box(g_ * g_) - mg * mg + eps
    gb = box(g_ * b_) - mg * mb
    bb = box(b_ * b_) - mb * mb + eps
    # inverse of the symmetric 3x3 covariance, by cofactors
    c00 = gg * bb - gb * gb
    c01 = rb * gb - rg * bb
    c02 = rg * gb - rb * gg
    c11 = rr * bb - rb * rb
    c12 = rb * rg - rr * gb
    c22 = rr * gg - rg * rg
    det = rr * c00 + rg * c01 + rb * c02
    det = np.where(np.abs(det) < 1e-12, 1e-12, det)
    a0 = (c00 * cov[..., 0] + c01 * cov[..., 1] + c02 * cov[..., 2]) / det
    a1 = (c01 * cov[..., 0] + c11 * cov[..., 1] + c12 * cov[..., 2]) / det
    a2 = (c02 * cov[..., 0] + c12 * cov[..., 1] + c22 * cov[..., 2]) / det
    b = mp - a0 * mr - a1 * mg - a2 * mb
    a = box(np.dstack([a0, a1, a2]))
    b = box(b)
    a = cv2.resize(a, (w, h), interpolation=cv2.INTER_LINEAR)
    b = cv2.resize(b, (w, h), interpolation=cv2.INTER_LINEAR)
    return (a * I).sum(-1) + b


def refine(frame, coarse, band, choke=0.5):
    """The alpha at full size, its edge laid along the picture's own edges.
    Only the band around the coarse edge is open; inside and outside stay as
    the model had them."""
    h, w = coarse.shape
    hard = (coarse > 0.5).astype(np.uint8)
    b = bbox(coarse > 0.02)
    if b is None:
        return np.zeros((h, w), np.float32)
    x0, y0, x1, y1 = pad_box(b, w, h, 0.0, square=False)
    x0, y0 = max(0, x0 - 2 * band), max(0, y0 - 2 * band)
    x1, y1 = min(w, x1 + 2 * band), min(h, y1 + 2 * band)
    c = coarse[y0:y1, x0:x1]
    hd = hard[y0:y1, x0:x1]
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * band + 1, 2 * band + 1))
    sure_fg = cv2.erode(hd, k)
    sure_bg = 1 - cv2.dilate(hd, k)
    I = frame[y0:y1, x0:x1].astype(np.float32) / 255.0
    s = 4 if max(I.shape[:2]) > 900 else 2 if max(I.shape[:2]) > 400 else 1
    q = guided(I, c, band * 1.5, 1e-4, s)
    # The edge is drawn a little inside the subject: a matte that is too wide
    # carries a rim of backdrop along and eats into a word that nothing covers.
    lo = 0.08 + 0.3 * choke
    q = np.clip((q - lo) / (0.94 - lo), 0, 1)
    q = np.where(sure_fg > 0, 1.0, np.where(sure_bg > 0, 0.0, q)).astype(np.float32)
    # The seam between the band and the sure areas is eased, so no line shows.
    q = cv2.GaussianBlur(q, (0, 0), 0.6)
    out = np.zeros((h, w), np.float32)
    out[y0:y1, x0:x1] = q
    return out


def despill(frame, alpha, band):
    """Colour for the half-open edge pixels, taken from the subject beside
    them: the backdrop that shone through them does not travel with the cut-out."""
    b = bbox(alpha > 0.02)
    if b is None:
        return frame
    h, w = alpha.shape
    x0, y0 = max(0, b[0] - band), max(0, b[1] - band)
    x1, y1 = min(w, b[2] + band), min(h, b[3] + band)
    a = alpha[y0:y1, x0:x1]
    I = frame[y0:y1, x0:x1].astype(np.float32)
    m = (a > 0.92).astype(np.float32)
    k = 2 * band + 1
    num = cv2.blur(I * m[..., None], (k, k))
    den = cv2.blur(m, (k, k))
    fg = np.where(den[..., None] > 1e-3, num / np.maximum(den[..., None], 1e-3), I)
    wgt = np.clip((a - 0.45) / 0.5, 0, 1)[..., None]
    out = frame.copy()
    out[y0:y1, x0:x1] = np.clip(wgt * I + (1 - wgt) * fg, 0, 255).astype(np.uint8)
    return out


def despeck(m, speck):
    """Islands too small to be part of anything are taken out of the matte."""
    nl, lab, st, _ = cv2.connectedComponentsWithStats((m > 127).astype(np.uint8), 8)
    small = [i for i in range(1, nl) if st[i, cv2.CC_STAT_AREA] < speck]
    if not small:
        return m
    tiny = np.isin(lab, small)
    gone = cv2.dilate(tiny.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    near = cv2.dilate(((lab > 0) & ~tiny).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    m = m.copy()
    m[gone & ~near] = 0
    return m


def small(w, h, short=135):
    """The size sheet.py's cut test looks at a frame."""
    return int(round(w * short / min(w, h) / 2)) * 2, int(round(h * short / min(w, h) / 2)) * 2


def stretches(idx):
    """[3,4,5,9] -> [(3, 5), (9, 9)]"""
    out = []
    for i in idx:
        if out and i == out[-1][1] + 1:
            out[-1][1] = i
        else:
            out.append([i, i])
    return [tuple(s) for s in out]


# ---------------------------------------------------------------- the work

MARKS = {"flicker": 0.11, "jump": 0.22, "ragged": 1.9, "soft": 0.38}


def main():
    tmp = tempfile.mkdtemp(prefix="matte-")
    try:
        run(tmp)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def run(tmp):
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input", help="a video or a still")
    ap.add_argument("--out", help="folder for the results (default: <input>-matte)")
    ap.add_argument("--ss", type=float, default=0.0, help="start of the stretch, in seconds")
    ap.add_argument("--to", type=float, default=0.0, help="end of the stretch, in seconds")
    ap.add_argument("--model", default="u2net",
                    help="u2net (default), u2net_human_seg, isnet-anime, birefnet-general-lite, or another rembg model")
    ap.add_argument("--keep", default="largest",
                    help="which subject stays: largest (default), centre, all, or X,Y: the one at that pixel of the "
                         "first frame. It is followed through the shot and the others are dropped; when nothing "
                         "the model sees lies on it any more, it is chosen again the same way (for X,Y: the one "
                         "nearest where it was last)")
    ap.add_argument("--every", type=int, default=1,
                    help="ask the model on every Nth frame only and carry the matte between by the picture's "
                         "motion: for the slow models (default 1: every frame)")
    ap.add_argument("--no-webm", action="store_true", help="skip cutout.webm (the slowest output)")
    ap.add_argument("--steady", type=float, default=1.0,
                    help="strength of the smoothing over time, 0 (off) to 1 (default)")
    ap.add_argument("--edge", type=float, default=1.0,
                    help="width of the band in which the edge is re-drawn along the picture, as a factor (default 1)")
    ap.add_argument("--choke", type=float, default=0.5,
                    help="how far the edge is drawn inside the subject, 0 (wide) to 1 (tight); default 0.5")
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()

    src = a.input
    if not os.path.exists(src):
        die(f"no such file: {src}")
    if a.model == "sam":
        die("sam needs a prompt this tool does not give; use another model")
    out = a.out or os.path.splitext(src)[0] + "-matte"
    os.makedirs(out, exist_ok=True)
    keep = a.keep
    if keep not in ("largest", "centre", "center", "all"):
        try:
            keep = tuple(float(v) for v in keep.split(","))
            assert len(keep) == 2
        except (ValueError, AssertionError):
            die("--keep is largest, centre, all or X,Y")
    if keep == "center":
        keep = "centre"

    def say(*x):
        if not a.quiet:
            print(*x, file=sys.stderr, flush=True)

    still = src.lower().endswith(STILLS)
    if still:
        first = cv2.imread(src, cv2.IMREAD_COLOR)
        if first is None:
            die(f"cannot read {src}")
        H, W = first.shape[:2]
        fps, end, cap = 25.0, 0.0, 1

        def frames():
            yield first
    else:
        W, H, fps, video_end = probe(src)
        end = min(a.to, video_end) if a.to and video_end else (a.to or video_end)
        cap = int((end - a.ss) * fps * 1.02) + 8 if end > a.ss else 4096
        if cap > 4096:
            die(f"about {cap} frames: give a stretch of under two minutes with --ss and --to")

        def frames():
            span = a.to - a.ss if a.to else 0
            return (f for f, _ in frames_of(src, a.ss, span, fps, (W, H), False, limit=cap + 1))

    aw, ah = fit(W, H, 960)       # the size the matte is worked out at
    fw, fh = fit(W, H, 448)       # the size motion is measured at
    k_a = aw / W
    up = np.float32([aw / fw, ah / fh])
    min_area = max(16, int(0.002 * aw * ah))
    model = Model(a.model)
    a.every = max(1, a.every)
    say(f"matte: {W}x{H} at {fps:.3f} fps, model {a.model}, {THREADS} threads")

    def scratch(name, dtype, shape):
        """An array on disk, gone from the disk as soon as nothing holds it any more."""
        path = os.path.join(tmp, name + ".npy")
        arr = np.lib.format.open_memmap(path, "w+", dtype, shape)
        os.remove(path)
        return arr

    raw = scratch("raw", np.uint8, (cap, ah, aw))
    gray = scratch("gray", np.uint8, (cap, fh, fw))
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    xs, ys = grid(aw, ah)
    fx, fy = grid(fw, fh)

    def upflow(f):
        """A flow measured at the motion size, at the worked size."""
        return cv2.resize(f, (aw, ah), interpolation=cv2.INTER_LINEAR) * up

    # ---- pass 1: what the model sees in every frame, at the worked size
    n = 0
    prev_sel = None       # the kept subject of the last frame, at the worked size
    prev_small = None     # the last picture that was not a held copy
    since = a.every       # frames since the model last looked
    held = 0
    infer = 0
    carried = []          # frames whose matte was carried over by motion alone

    def place(pred, box):
        """A prediction for a box of the frame, laid into an empty frame at the worked size."""
        x0, y0, x1, y1 = box
        canvas = np.zeros((ah, aw), np.float32)
        bx0, by0 = int(round(x0 * k_a)), int(round(y0 * k_a))
        bx1, by1 = min(aw, max(bx0 + 1, int(round(x1 * k_a)))), min(ah, max(by0 + 1, int(round(y1 * k_a))))
        canvas[by0:by1, bx0:bx1] = cv2.resize(pred, (bx1 - bx0, by1 - by0), interpolation=cv2.INTER_LINEAR)
        return canvas

    def select(alpha):
        """The kept subject as a mask at the worked size, or None."""
        lab, comps = components(alpha > 0.5, min_area)
        if not comps:
            return None
        if keep == "all":
            return alpha > 0.5
        if prev_sel is None:
            first = (keep[0] * k_a, keep[1] * k_a) if isinstance(keep, tuple) else keep
            i = pick_first(lab, comps, first, aw, ah)
            return lab == i if i else None
        # Every part that lies mostly on last frame's subject belongs to it.
        grown = cv2.dilate(prev_sel.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        mine = np.zeros_like(prev_sel)
        best, best_ov = None, 0
        for i, area, _ in comps:
            ov = int((grown & (lab == i)).sum())
            if ov > best_ov:
                best, best_ov = i, ov
            if ov > 0.5 * area:
                mine |= lab == i
        if best is not None:
            mine |= lab == best
        if mine.any():
            return mine
        # Nothing lies on it: the subject is chosen again as in the first frame,
        # one given by a point nearest where it was last.
        py, px = np.nonzero(prev_sel)
        i = pick_first(lab, comps, (px.mean(), py.mean()) if isinstance(keep, tuple) else keep, aw, ah)
        return lab == i if i else None

    def salient(frame):
        """The subject by what stands out: the whole frame decides what it is,
        and a closer look at it draws its outline finer."""
        nonlocal infer
        alpha = place(model(frame), (0, 0, W, H))
        infer += 1
        sel = select(alpha)
        if sel is None:
            return None, None
        near = cv2.dilate(sel.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
        alpha = np.where(near, alpha, 0.0)
        b = bbox(sel)
        box = pad_box((b[0] / k_a, b[1] / k_a, b[2] / k_a, b[3] / k_a), W, H, 0.3)
        if (box[2] - box[0]) * (box[3] - box[1]) < 0.45 * W * H:
            close = place(model(frame[box[1]:box[3], box[0]:box[2]]), box)
            infer += 1
            wide = cv2.dilate(sel.astype(np.uint8), np.ones((2 * (aw // 40) + 1,) * 2, np.uint8)) > 0
            close = np.where(wide, close, 0.0)
            hard = close > 0.5
            inter = float((hard & sel).sum())
            if inter / max(1.0, float((hard | sel).sum())) > 0.6:   # the closer look agrees: take its outline
                alpha, sel = close, hard
        return alpha, sel

    cs = small(W, H)

    def look():
        """Pass 1, a frame at a time; yields each frame small, for the cut test."""
        nonlocal n, prev_sel, prev_small, since, held
        for frame in frames():
            if n >= cap:
                die(f"more frames than the file's duration says ({cap}): give a stretch with --ss and --to")
            g = cv2.cvtColor(cv2.resize(frame, (fw, fh), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
            gray[n] = g
            # A drawn frame is often held for two or three frames: the same
            # picture gets the same matte, which is quicker and cannot flicker.
            if n > 0 and float(cv2.absdiff(g, prev_small).mean()) < 0.35:
                raw[n] = raw[n - 1]
                held += 1
            elif since < a.every:
                # Between two looks of the model the matte travels with the picture,
                # and so does the subject the next look is to keep.
                prev_small = g
                raw[n] = warp(raw[n - 1], upflow(dis.calc(g, gray[n - 1], None)), xs, ys)
                moved = raw[n] > 127
                if prev_sel is not None and moved.any():
                    prev_sel = moved
                carried.append(n)
            else:
                prev_small = g
                alpha, sel = salient(frame)
                since = 0
                if sel is None:
                    raw[n] = 0
                else:
                    prev_sel = sel
                    raw[n] = np.clip(alpha * 255, 0, 255).astype(np.uint8)
            since += 1
            n += 1
            if n % 25 == 0:
                say(f"matte: {n} frames seen")
            yield a.ss + (n - 1) / fps, cv2.resize(frame, cs, interpolation=cv2.INTER_AREA)

    cuts = [i for i, _ in candidate_cuts(look())]
    if n == 0:
        die("no frames in that stretch")
    if not still and a.ss + (n + 2) / fps < end:
        die(f"the decode stopped at {a.ss + n / fps:.2f} s, short of {end:.2f} s: the file is damaged or cut short")

    # ---- motion between neighbours, and the smoothing that follows it
    model = None              # the model is done; its memory is needed for the frames
    import gc
    gc.collect()
    flows = scratch("flow", np.float16, (n, 2, fh, fw, 2))
    trust = scratch("trust", np.uint8, (n, 2, fh, fw))
    if n > 1:
        for t in range(n):
            for side, j in ((0, t - 1), (1, t + 1)):
                if 0 <= j < n:
                    f = dis.calc(gray[t], gray[j], None)
                    err = cv2.absdiff(warp(gray[j], f, fx, fy), gray[t])
                    flows[t, side] = f
                    trust[t, side] = cv2.blur(err.astype(np.float32), (5, 5)) < 14
    gray = None

    def motion(t, side):
        """The flow from frame t to its neighbour and where it can be trusted, at the worked size."""
        j = t - 1 if side == 0 else t + 1
        if not 0 <= j < n:
            return None
        f = upflow(flows[t, side].astype(np.float32))
        ok = cv2.resize(trust[t, side], (aw, ah), interpolation=cv2.INTER_NEAREST) > 0
        return f, ok

    def neighbours(src_arr, t):
        cur = src_arr[t].astype(np.float32)
        outs = []
        for side, nb in ((0, t - 1), (1, t + 1)):
            fl = motion(t, side)
            if fl is None:
                outs.append(cur)
                continue
            f, ok = fl
            w_ = warp(src_arr[nb].astype(np.float32), f, xs, ys)
            # Where the motion could not be followed, the neighbour has no say.
            outs.append(np.where(ok, w_, cur))
        return cur, outs

    if n > 1 and a.steady > 0:
        A = scratch("a", np.uint8, (n, ah, aw))
        for t in range(n):   # a median of three takes out what is there for one frame only
            cur, (p, q) = neighbours(raw, t)
            med = np.median(np.stack([p, cur, q]), axis=0)
            A[t] = np.clip(cur + a.steady * (med - cur), 0, 255).astype(np.uint8)
        raw = None
        S = scratch("s", np.uint8, (n, ah, aw))
        for t in range(n):   # then a light mean, which calms the edge
            cur, (p, q) = neighbours(A, t)
            mean = 0.25 * p + 0.5 * cur + 0.25 * q
            S[t] = np.clip(cur + a.steady * (mean - cur), 0, 255).astype(np.uint8)
        A = None
    else:
        S, raw = raw, None

    # ---- the numbers a matte is judged by, taken from the final matte at the worked size
    ksm = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * max(2, aw // 90) + 1,) * 2)
    speck = max(12, int(0.0004 * aw * ah))

    def measure(t, s, prev):
        area = float(s.mean())
        row = {"frame": t, "time": round(a.ss + t / fps, 3), "area": round(area, 5)}
        hard = (s > 0.5).astype(np.uint8)
        if hard.any():
            cs_, _ = cv2.findContours(hard, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            per = sum(cv2.arcLength(c, True) for c in cs_)
            sm = cv2.morphologyEx(cv2.morphologyEx(hard, cv2.MORPH_OPEN, ksm), cv2.MORPH_CLOSE, ksm)
            cs2, _ = cv2.findContours(sm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            per2 = sum(cv2.arcLength(c, True) for c in cs2)
            row["ragged"] = round(per / per2, 3) if per2 > 0 else 9.0
            row["soft"] = round(float(((s > 0.15) & (s < 0.85)).sum()) / max(1.0, float((s > 0.15).sum())), 3)
        else:
            row.update(ragged=0.0, soft=0.0)
        if prev is None:
            row.update(flicker=0.0, followed=1.0, jump=0.0)
            return row
        f, ok = motion(t, 0)
        pw = warp(prev, f, xs, ys)
        okf = ok.astype(np.float32)
        union = float((np.maximum(s, pw) * okf).sum())
        row["flicker"] = round(float((np.abs(s - pw) * okf).sum()) / union, 4) if union > 1 else 0.0
        row["followed"] = round(float(okf.mean()), 3)
        pa = float(prev.mean())
        row["jump"] = round(abs(area - pa) / max(area, pa, 1e-6), 3)
        return row

    # ---- pass 2: full size, the edge laid along the picture, the files and the numbers
    band = max(3, int(round(0.007 * max(W, H) * a.edge)))
    pw_, ph_ = fit(W, H, 960)
    pw_, ph_ = pw_ // 2 * 2, ph_ // 2 * 2
    ew, eh = W // 2 * 2, H // 2 * 2
    writers = {}
    if not still:
        x264 = ["-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
        writers["alpha"] = Writer(os.path.join(out, "alpha.mp4"), W, H, fps, "gray",
                                  ["-vf", f"scale={ew}:{eh}"] + x264 + ["-crf", "12"])
        writers["preview"] = Writer(os.path.join(out, "preview.mp4"), 2 * pw_, ph_, fps, "bgr24",
                                    x264 + ["-crf", "20"])
        if not a.no_webm:
            # BT.709, and tagged so: a browser reads an untagged HD file as BT.709 anyway,
            # and ffmpeg's default (BT.601) would shift its hues against the shot.
            writers["webm"] = Writer(
                os.path.join(out, "cutout.webm"), W, H, fps, "bgra",
                ["-vf", f"scale={ew}:{eh}:out_color_matrix=bt709:out_range=tv,format=yuva420p,"
                 "setparams=color_primaries=bt709:color_trc=bt709", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "24", "-deadline", "realtime",
                 "-cpu-used", "6", "-row-mt", "1", "-threads", str(THREADS), "-auto-alt-ref", "0"])
    rows = []
    prev = None
    for t, frame in enumerate(frames()):
        if t >= n:
            break
        coarse = cv2.resize(despeck(S[t], speck), (W, H), interpolation=cv2.INTER_LINEAR).astype(np.float32) / 255.0
        alpha = refine(frame, coarse, band, a.choke)
        rgb = despill(frame, alpha, band)
        a8 = np.clip(alpha * 255 + 0.5, 0, 255).astype(np.uint8)
        bgra = np.dstack([rgb, a8])
        # for inspection only: the cut-out over the shot itself, dimmed
        over = (rgb * alpha[..., None] + frame * (0.3 * (1 - alpha[..., None]))).astype(np.uint8)
        pair = np.hstack([cv2.resize(im, (pw_, ph_), interpolation=cv2.INTER_AREA) for im in (frame, over)])
        if still:
            cv2.imwrite(os.path.join(out, "alpha.png"), a8)
            cv2.imwrite(os.path.join(out, "cutout.png"), bgra)
            cv2.imwrite(os.path.join(out, "preview.jpg"), pair, [cv2.IMWRITE_JPEG_QUALITY, 90])
        else:
            writers["alpha"].write(a8)
            writers["preview"].write(pair)
            if "webm" in writers:
                writers["webm"].write(bgra)
        s = cv2.resize(a8, (aw, ah), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
        rows.append(measure(t, s, prev))
        prev = s
    for w_ in writers.values():
        w_.close()
    if len(rows) != n:
        die(f"the second reading gave {len(rows)} frames, the first {n}")

    # ---- where each number passes its mark
    areas = np.array([r["area"] for r in rows])
    typical = float(np.median(areas[areas > 0])) if (areas > 0).any() else 0.0
    found = {k: [] for k in ("flicker", "jump", "ragged", "soft", "empty", "cut")}
    found["cut"] = cuts
    for r in rows:
        t = r["frame"]
        if r["area"] < max(0.0015, 0.12 * typical):
            found["empty"].append(t)
            continue
        for k, v in MARKS.items():
            if r[k] > v:
                found[k].append(t)
    marked = {}
    for k, idx in found.items():
        marked[k] = [{"frames": [s0, s1], "seconds": [rows[s0]["time"], rows[s1]["time"]],
                      **({"max": max(rows[i][k] for i in range(s0, s1 + 1))} if k in MARKS else {})}
                     for s0, s1 in stretches(idx)]

    summary = {
        "frames": n, "fps": round(fps, 3), "size": [W, H], "model": a.model, "keep": a.keep,
        "marks": MARKS, "stretches": marked,
        "flicker_mean": round(float(np.mean([r["flicker"] for r in rows])), 4),
        "flicker_max": round(float(np.max([r["flicker"] for r in rows])), 4),
        "area_typical": round(typical, 4), "held_frames": held,
        "carried_frames": ", ".join(f"{s0}" if s0 == s1 else f"{s0}-{s1}" for s0, s1 in stretches(carried)),
        "model_runs": infer,
    }
    with open(os.path.join(out, "report.json"), "w") as f:
        json.dump({"summary": summary, "frames": rows}, f, indent=1)

    print(f"{out}: {n} frames at {fps:.3f} fps from {a.ss:.2f} s; the subject covers {100 * typical:.0f}% of the "
          f"frame (median); flicker {summary['flicker_mean']:.3f} mean, {summary['flicker_max']:.3f} max")
    names = {"flicker": f"flicker over {MARKS['flicker']}", "jump": f"jump over {MARKS['jump']}",
             "ragged": f"ragged over {MARKS['ragged']}", "soft": f"soft over {MARKS['soft']}",
             "empty": "empty", "cut": "cut"}
    for k, ss in marked.items():
        parts = []
        for s in ss:
            (s0, s1), (u0, u1) = s["frames"], s["seconds"]
            p = f"{s0} ({u0:.2f} s)" if s0 == s1 else f"{s0}-{s1} ({u0:.2f}-{u1:.2f} s)"
            parts.append(p + (f" up to {s['max']}" if "max" in s else ""))
        print(f"  {names[k]:<17} {', '.join(parts) or 'none'}")
    if len(found["empty"]) == n:
        die("every frame is empty: the model found no subject")


if __name__ == "__main__":
    main()
