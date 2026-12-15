#!/usr/bin/env python3
"""Follow a point, a surface or the camera through a shot, so that something
laid in moves with it.

  track.py grid   clip.mp4 --quad X,Y X,Y X,Y X,Y        look at a quad before tracking it
  track.py point  clip.mp4 --at X,Y                     a point: a head, a piece, a horse, a car
  track.py plane  clip.mp4 --quad X,Y X,Y X,Y X,Y       a surface: turf, a road, a table, a wall
  track.py camera clip.mp4                              the background as a whole
  track.py lay    clip.mp4 track.json --image layer.png  lay a picture in along a track, to check it

The clip is the shot as it is used in the piece: already cut, cropped and
scaled, starting at 0 at a constant frame rate. Frame i of a track is the frame
HyperFrames renders of the clip at --start + i/fps: the last one whose own time
is not later. On such a clip that is simply its frame i, as sheet.py counts them.
A clip that starts later than 0 or has a variable frame rate is still tracked
that way, and the track says so: `start_time` is when the clip's video starts,
and each frame's `pts` is the time in the clip of the frame it was tracked on.

Every number that goes in is in the clip's own pixels; every number that comes
out is in --frame pixels (the clip's own size unless given).

Each tracking mode writes a JSON with one entry per frame and prints the frames
it tracked and those it did not, and why. It exits with 0 when it tracked any
frame beside the reference frame, with 2 when it tracked none, and with 1 when
it cannot run. With --preview it
also writes an mp4 and a sheet of frames with the track drawn in: a grid lying
in the plane, or a marker on the point. Green is a frame checked against the
reference frame, teal one checked against an earlier frame, amber one carried
by motion alone. Look at the preview before anything is built on a track: the
numbers say whether the track holds, and only the eye whether it holds to the
right thing.

Each mode has its own --help. Needs numpy, opencv and the ffmpeg binary.
"""
import argparse
import json
import math
import os
import queue
import re
import subprocess
import sys
import threading
import time

import cv2
import numpy as np

LK = dict(winSize=(21, 21), maxLevel=4,
          criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 30, 0.01))
ROBUST = getattr(cv2, "USAC_MAGSAC", cv2.RANSAC)


# ---------------------------------------------------------------- video in/out

def stream_of(path):
    """A clip's first video stream that is not cover art: its index, frame rate,
    base rate (the finest its frames keep to) and when it starts."""
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries",
         "stream=index,avg_frame_rate,r_frame_rate,start_time:stream_disposition=attached_pic",
         "-of", "json", path], capture_output=True, text=True)
    try:
        stream = [s for s in json.loads(out.stdout)["streams"]
                  if not s.get("disposition", {}).get("attached_pic")][0]
    except (ValueError, KeyError, IndexError):
        sys.exit(f"track.py: cannot read {path}")
    rate = {}
    for key in ("avg_frame_rate", "r_frame_rate"):
        num, _, den = stream.get(key, "0/0").partition("/")
        rate[key] = float(num) / float(den) if float(den or 0) else 0.0
    try:
        start_time = float(stream.get("start_time", 0))
    except ValueError:
        start_time = 0.0
    fps = rate["avg_frame_rate"] or rate["r_frame_rate"] or 30.0
    return stream["index"], fps, rate["r_frame_rate"], start_time


def probe(path):
    """Width, height and frame rate of a clip as ffmpeg decodes it, and when its video starts."""
    index, fps, _, start_time = stream_of(path)
    png = subprocess.run(
        ["ffmpeg", "-v", "error", "-nostdin", "-i", path, "-map", f"0:{index}", "-frames:v", "1",
         "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True).stdout
    first = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_COLOR)
    if first is None:
        sys.exit(f"track.py: cannot decode {path}")
    return first.shape[1], first.shape[0], fps, start_time


def frames_of(path, start, duration, fps, size, gray, limit=0):
    """Yield (frame, pts) for the times start + i/fps, as HyperFrames renders them.

    Frame i is the last frame whose time is not later than start + i/fps; before
    the clip's first frame, its first frame. pts is the frame's own time in the
    clip, in seconds. As in HyperFrames, at a near-constant rate (the average
    within a tenth of the base rate) the time it is shown from is put on the
    clip's frame grid, from which a container that keeps time in milliseconds
    rounds it; a frame off that grid is then shown from the nearest grid time.
    """
    index, avg, base, first = stream_of(path)
    grid = base if base and abs(base - avg) <= 0.1 * max(base, avg) else 0

    def shown(t):
        return first + round((t - first) * grid) / grid if grid else t

    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-nostdin", "-copyts"]
    if start > 10:  # a seek lands on a keyframe, which in a broadcast stream can be seconds apart
        cmd += ["-ss", f"{start - 10:.6f}"]
    cmd += ["-i", path, "-map", f"0:{index}", "-vf", f"showinfo,scale={size[0]}:{size[1]}:flags=area",
            "-fps_mode", "passthrough", "-pix_fmt", "gray" if gray else "bgr24", "-f", "rawvideo", "-"]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=1 << 24)
    times = queue.Queue()

    def read_log():
        t = None
        try:
            for line in proc.stderr:
                got = re.search(rb"\] n: *\d+ pts: *\S+ pts_time:(\S+)", line)
                if got:
                    try:
                        t = float(got.group(1))
                    except ValueError:      # NOPTS: a frame after the one before
                        t = first if t is None else t + 1.0 / (base or avg)
                    times.put(t)
                elif b"rror" in line:
                    sys.stderr.write(line.decode(errors="replace"))
        finally:
            times.put(None)

    threading.Thread(target=read_log, daemon=True).start()
    step = size[0] * size[1] * (1 if gray else 3)
    shape = (size[1], size[0]) if gray else (size[1], size[0], 3)
    eps = 1e-6                        # HyperFrames' own leeway is half a microsecond
    k, held, gap = 0, None, 1.0 / fps

    def full():
        return (limit and k >= limit) or (duration and k / fps >= duration - eps)

    try:
        while not full():
            raw = proc.stdout.read(step)
            pts = times.get() if len(raw) == step else None
            if pts is None:
                break
            frame = np.frombuffer(raw, np.uint8).reshape(shape)
            at = shown(pts)
            held = held or (frame, pts, at)
            while not full() and at > start + k / fps + eps:
                yield held[:2]
                k += 1
            if at > held[2]:
                gap = at - held[2]
            held = (frame, pts, at)
        else:
            return
        if proc.wait():
            sys.exit(f"track.py: ffmpeg could not decode {path}")
        while held is not None and not full() and start + k / fps < held[2] + gap - eps:
            yield held[:2]                            # the last frame stands for its own length
            k += 1
    finally:
        proc.kill()
        proc.stdout.close()
        proc.wait()


class Writer:
    """An H.264 mp4, written through ffmpeg (an odd width or height is padded by a pixel)."""

    def __init__(self, path, size, fps):
        self.path = path
        self.proc = subprocess.Popen(
            ["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "rawvideo",
             "-pix_fmt", "bgr24", "-s", f"{size[0]}x{size[1]}", "-r", f"{fps:.6f}",
             "-i", "-", "-an", "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-c:v", "libx264", "-preset", "veryfast",
             "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path],
            stdin=subprocess.PIPE)

    def write(self, frame):
        try:
            self.proc.stdin.write(np.ascontiguousarray(frame).tobytes())
        except BrokenPipeError:
            self.close()

    def close(self):
        try:
            self.proc.stdin.close()
        except BrokenPipeError:
            pass
        if self.proc.wait():
            sys.exit(f"track.py: ffmpeg could not write {self.path}")


def even(n):
    return max(2, int(round(n / 2)) * 2)


def work_size(width, height, longest):
    if not longest or max(width, height) <= longest:
        return width, height
    k = longest / max(width, height)
    return even(width * k), even(height * k)


def load_gray(args, clip):
    """The clip's frames in grey at working size, and what is needed to map back."""
    width, height, fps, start_time = probe(clip)
    fps = args.fps or fps
    size = work_size(width, height, args.work)
    got = [(f.copy(), pts) for f, pts in frames_of(clip, args.start, args.duration, fps, size, True)]
    if len(got) < 2:
        sys.exit("track.py: fewer than two frames to track")
    return [g for g, _ in got], [pts for _, pts in got], (width, height), size, fps, start_time


def mattes_of(path, size, fps):
    """Mattes of what passes in front, one per frame from the track's frame 0, as
    0-255 greys: matte.py's alpha.mp4 (white in front), or a folder of PNGs, one per
    frame (a PNG with alpha gives its alpha)."""
    if not os.path.isdir(path):
        for alpha, _ in frames_of(path, 0, 0, fps, size, True):
            yield alpha
        return
    for name in sorted(f for f in os.listdir(path) if f.lower().endswith(".png")):
        img = cv2.imread(os.path.join(path, name), cv2.IMREAD_UNCHANGED)
        if img is None:
            sys.exit(f"track.py: cannot read {os.path.join(path, name)}")
        if img.dtype != np.uint8:
            img = (img / 257).astype(np.uint8)
        alpha = img[..., 3] if img.ndim == 3 and img.shape[2] == 4 else (
            img if img.ndim == 2 else cv2.cvtColor(img, cv2.COLOR_BGR2GRAY))
        yield cv2.resize(alpha, size, interpolation=cv2.INTER_AREA)


def load_mattes(path, count, size, fps):
    """The mattes as masks of what to leave out, one per tracked frame (None past their end)."""
    if not path:
        return None
    out = [cv2.dilate((a > 96).astype(np.uint8), np.ones((9, 9), np.uint8))
           for a, _ in zip(mattes_of(path, size, fps), range(count))]
    return out + [None] * (count - len(out))


# -------------------------------------------------------------------- geometry

def apply_h(H, pts):
    pts = np.asarray(pts, np.float64).reshape(-1, 2)
    v = np.c_[pts, np.ones(len(pts))] @ H.T
    with np.errstate(divide="ignore", invalid="ignore"):
        return v[:, :2] / v[:, 2:3]


def norm_h(H):
    return H / H[2, 2] if abs(H[2, 2]) > 1e-12 else H


def poly_area(p):
    p = np.asarray(p, np.float64)
    x, y = p[:, 0], p[:, 1]
    return 0.5 * float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


def convex(p):
    p = np.asarray(p, np.float64)
    d = np.roll(p, -1, 0) - p
    cross = d[:, 0] * np.roll(d[:, 1], -1) - d[:, 1] * np.roll(d[:, 0], -1)
    return bool(np.all(cross > 0) or np.all(cross < 0))


def visible_part(quad, size):
    """The share of a quad that lies inside the frame."""
    area = abs(poly_area(quad))
    if not np.all(np.isfinite(quad)) or area < 1e-6 or not convex(quad):
        return 0.0
    rect = np.float32([[0, 0], [size[0], 0], [size[0], size[1]], [0, size[1]]])
    inter, _ = cv2.intersectConvexConvex(np.float32(quad), rect)
    return float(min(1.0, inter / area))


def expand(quad, margin):
    c = np.mean(quad, axis=0)
    return c + (np.asarray(quad) - c) * (1.0 + margin)


def css_matrix(H):
    """A 3x3 map from an element's own pixels to the frame, as CSS matrix3d."""
    H = norm_h(np.asarray(H, np.float64))
    a, b, c = H[0]
    d, e, f = H[1]
    g, h, _ = H[2]
    vals = [a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1]
    return "matrix3d(" + ",".join(f"{v:.8g}" for v in vals) + ")"


def savgol(track, window):
    """Zero-phase quadratic smoothing along time; `track` is (frames, values)."""
    n = len(track)
    if window < 3 or n < window:
        return track.copy()
    half = window // 2
    x = np.arange(-half, half + 1)
    A = np.c_[np.ones_like(x), x, x * x].astype(np.float64)
    coef = np.linalg.pinv(A)[0]
    pad = np.r_[2 * track[0] - track[half:0:-1], track, 2 * track[-1] - track[-2:-half - 2:-1]]
    out = np.zeros_like(track, dtype=np.float64)
    for k, c in enumerate(coef):
        out += c * pad[k:k + n]
    return out


def despike(track, ok):
    """Replace single frames that jump away from both neighbours and come back.

    Returns the indices replaced. A frame is a spike when it lies further from
    the mean of its neighbours than the shot's own shake explains.
    """
    flat = track.reshape(len(track), -1)
    idx = [i for i in range(1, len(flat) - 1) if ok[i - 1] and ok[i] and ok[i + 1]]
    if len(idx) < 8:
        return []
    res = np.array([np.max(np.abs(flat[i] - 0.5 * (flat[i - 1] + flat[i + 1]))) for i in idx])
    limit = max(2.0, 6.0 * float(np.median(res)) + 1.0)
    out = []
    for i, r in zip(idx, res):
        if r > limit and (not out or out[-1] != i - 1):
            flat[i] = 0.5 * (flat[i - 1] + flat[i + 1])
            out.append(i)
    return out


def calm(track, window):
    """Take the estimator's noise out of a track and leave the shot's own motion in.

    Where the smoothed track departs from the raw one by more than noise could
    explain, the camera really moved that way, and the raw value is kept.
    """
    if window < 3 or len(track) < window:
        return track
    flat = track.reshape(len(track), -1)
    smooth = savgol(flat, window)
    dev = np.abs(smooth - flat)
    noise = np.median(dev, axis=0) + 1e-6
    limit = np.maximum(3.0 * noise, 0.75)
    w = np.clip((dev - limit) / limit, 0.0, 1.0)
    return (smooth * (1 - w) + flat * w).reshape(track.shape)


# ---------------------------------------------------------------- measurements

def corners_in(gray, mask, count=500, distance=6, cells=8):
    """Points worth following, spread evenly over the masked area.

    The area is cut into cells and each gives its own best points, so that a
    richly textured subject (horses, a crowd) cannot outvote a plain background
    (turf, a wall, a road) that fills more of the picture.
    """
    ys, xs = np.nonzero(mask) if mask is not None else (np.array([0, gray.shape[0] - 1]), np.array([0, gray.shape[1] - 1]))
    if len(xs) == 0:
        return np.zeros((0, 2), np.float32)
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    nx = max(1, min(cells, (x1 - x0) // 24))
    ny = max(1, min(cells, (y1 - y0) // 24))
    per = max(4, int(math.ceil(count / (nx * ny))))
    out = []
    for j in range(ny):
        for i in range(nx):
            ax, bx = x0 + (x1 - x0) * i // nx, x0 + (x1 - x0) * (i + 1) // nx
            ay, by = y0 + (y1 - y0) * j // ny, y0 + (y1 - y0) * (j + 1) // ny
            cell = gray[ay:by, ax:bx]
            cmask = None if mask is None else mask[ay:by, ax:bx]
            if cell.size == 0 or (cmask is not None and not cmask.any()) or float(cell.std()) < 1.0:
                continue
            pts = cv2.goodFeaturesToTrack(cell, maxCorners=per, qualityLevel=0.02,
                                          minDistance=distance, mask=cmask, blockSize=7)
            if pts is not None:
                out.append(pts.reshape(-1, 2) + [ax, ay])
    return np.float32(np.vstack(out)) if out else np.zeros((0, 2), np.float32)


def flow(a, b, pts, limit=1.0):
    """Pyramidal Lucas-Kanade from a to b and back; keeps what returns to its start."""
    if len(pts) == 0:
        return np.zeros((0, 2), np.float32), np.zeros(0, bool), np.zeros(0)
    p0 = np.float32(pts).reshape(-1, 1, 2)
    p1, s1, _ = cv2.calcOpticalFlowPyrLK(a, b, p0, None, **LK)
    back, s2, _ = cv2.calcOpticalFlowPyrLK(b, a, p1, None, **LK)
    fb = np.linalg.norm(back.reshape(-1, 2) - p0.reshape(-1, 2), axis=1)
    ok = (s1.ravel() == 1) & (s2.ravel() == 1) & (fb < limit)
    return p1.reshape(-1, 2), ok, fb


def fit(src, dst, model, threshold=1.5):
    """A robust map from src to dst: (H, inlier mask, rms of the inliers) or None."""
    src, dst = np.float32(src), np.float32(dst)
    need = {"homography": 8, "affine": 6, "similarity": 4}[model]
    if len(src) < need:
        return None
    if model == "homography":
        H, mask = cv2.findHomography(src, dst, ROBUST, threshold, maxIters=2000, confidence=0.999)
    else:
        est = cv2.estimateAffine2D if model == "affine" else cv2.estimateAffinePartial2D
        A, mask = est(src, dst, method=cv2.RANSAC, ransacReprojThreshold=threshold,
                      maxIters=2000, confidence=0.999)
        H = None if A is None else np.vstack([A, [0, 0, 1.0]])
    if H is None or mask is None:
        return None
    mask = mask.ravel().astype(bool)
    if mask.sum() < need:
        return None
    err = apply_h(H, src[mask]) - dst[mask]
    return norm_h(H.astype(np.float64)), mask, float(np.sqrt(np.mean(np.sum(err * err, axis=1))))


def is_cut(a, b):
    """Whether two frames are different pictures, as across a cut, and not one picture moved or blurred."""
    jump = float(np.mean(cv2.absdiff(cv2.resize(a, (64, 64)), cv2.resize(b, (64, 64)))))
    ha = cv2.calcHist([a], [0], None, [32], [0, 256])
    hb = cv2.calcHist([b], [0], None, [32], [0, 256])
    return jump > 22 and cv2.compareHist(ha, hb, cv2.HISTCMP_CORREL) < 0.7


def region_mask(size, polygon, leave_out=None, erode=0):
    mask = np.zeros((size[1], size[0]), np.uint8)
    poly = np.asarray(polygon, np.float64)
    if np.all(np.isfinite(poly)) and np.all(np.abs(poly) < 1e6):
        cv2.fillPoly(mask, [np.int32(np.round(poly))], 255)
    if erode:
        mask = cv2.erode(mask, np.ones((erode, erode), np.uint8))
    if leave_out is not None:
        mask[leave_out > 0] = 0
    return mask


# ------------------------------------------------------- surface/camera engine

def match(a, b, mask, model, levels, min_inliers, min_ratio, stuck=None, moving=True):
    """A robust map between two pictures that already nearly agree, found on the
    finest scale that gives one. Fine scales hold to texture; coarse ones hold to
    light and shade where there is no texture, as on turf, or where it is blurred.

    `stuck` tells where a point would be found in b if it belonged to the picture
    and not to the scene: a logo, a reflection in a windscreen, and above all the
    grain a video codec leaves standing in dark, plain areas. Such points are
    left out, or the plainest part of a night shot would track as "not moving".
    """
    best = None
    for level in levels:
        if level == 1:
            pa, pb, pm = a, b, mask
        else:
            small = (max(16, a.shape[1] // level), max(16, a.shape[0] // level))
            pa = cv2.resize(cv2.GaussianBlur(a, (0, 0), 0.6 * level), small, interpolation=cv2.INTER_AREA)
            pb = cv2.resize(cv2.GaussianBlur(b, (0, 0), 0.6 * level), small, interpolation=cv2.INTER_AREA)
            pm = cv2.erode(cv2.resize(mask, small, interpolation=cv2.INTER_NEAREST), np.ones((3, 3), np.uint8))
        pts = corners_in(pa, pm, count=500 if level == 1 else 300, distance=6 if level == 1 else 4)
        moved, ok, fb = flow(pa, pb, pts, limit=1.0 if level == 1 else 0.7)
        share = float(ok.mean()) if len(ok) else 0.0
        if stuck is not None and ok.any():
            there = stuck(pts * level) / level
            frozen = np.linalg.norm(moved - there, axis=1) < 0.35
            if moving is not True:      # only where the scene itself is expected to have moved
                frozen &= np.linalg.norm(pts - there, axis=1) > 1.5 / level
            ok &= ~frozen
        if best is None:
            best = dict(H=None, points=len(pts), share=share)
        if ok.sum() < min_inliers:
            continue
        threshold = 1.5 if level == 1 else 0.6 * level + 0.6
        got = fit(pts[ok] * level, moved[ok] * level, model, threshold)
        if got is None or got[1].sum() < min_inliers or got[1].mean() < min_ratio:
            continue
        # points that cover only a corner of the area cannot say how the rest of it
        # tilts: the less they cover, the stiffer the map they are allowed to fit
        if model == "homography":
            hull = cv2.contourArea(cv2.convexHull(np.float32(pts[ok][got[1]])))
            cover = hull / max(1.0, float(cv2.countNonZero(pm)))
            if cover < 0.3:
                stiff = fit(pts[ok] * level, moved[ok] * level, "affine" if cover >= 0.1 else "similarity", threshold)
                if stiff is not None and stiff[1].sum() >= min_inliers:
                    got = stiff
        H, inl, rms = got
        shift = float(np.median(np.linalg.norm((moved[ok][inl] - pts[ok][inl]) * level, axis=1)))
        return dict(H=H, level=level, points=len(pts), share=share, inliers=int(inl.sum()),
                    ratio=float(inl.mean()), rms=rms, fb=float(np.median(fb[ok])) * level, shift=shift)
    return best


def track_surface(grays, size, ref, quad, region, model, features, mattes, opts, log):
    """Follow a planar region from the reference frame outwards in both directions.

    Each frame is reached from the one before it, then checked against the
    reference frame, and where that is no longer in sight against the oldest
    recent frame that still is. Returns per frame the quad's corners (NaN where
    there is no track) and its measurements, and why each direction ended.
    """
    n = len(grays)
    corners = np.full((n, 4, 2), np.nan)
    meas = [dict(ok=False) for _ in range(n)]
    corners[ref] = quad
    meas[ref] = dict(ok=True, check="reference", inliers=0, ratio=1.0, rms=0.0, fb=0.0, links=0,
                     source="reference", visible=visible_part(quad, size))
    frame_rect = np.float64([[0, 0], [size[0], 0], [size[0], size[1]], [0, size[1]]])
    full = np.full((size[1], size[0]), 255, np.uint8)
    whole = features == "frame"
    area = frame_rect if whole else region
    ends = {}

    def matte(i):
        return mattes[i] if mattes and mattes[i] is not None else None

    def sane(H, last_quad):
        q = apply_h(H, quad)
        if not np.all(np.isfinite(q)) or not convex(q):
            return False
        if np.any(np.c_[np.asarray(region, np.float64), np.ones(len(region))] @ H[2] <= 1e-6):
            return False
        a0, a1 = abs(poly_area(last_quad)), abs(poly_area(q))
        if a1 < 4 or not 0.4 < a1 / max(a0, 1e-6) < 2.5:
            return False
        return np.max(np.abs(q)) < 50 * max(size)

    def check(k, H_k, base, t, last_quad):
        """Lay frame k over frame t by the estimate so far and match the two."""
        M = norm_h(base @ np.linalg.inv(H_k))
        warped = cv2.warpPerspective(grays[k], M, size, flags=cv2.INTER_LINEAR)
        mask = region_mask(size, frame_rect if whole else apply_h(base, area), matte(t), erode=7)
        mask[cv2.erode(cv2.warpPerspective(full, M, size, flags=cv2.INTER_NEAREST), np.ones((7, 7), np.uint8)) == 0] = 0
        if matte(k) is not None:
            mask[cv2.warpPerspective(matte(k), M, size, flags=cv2.INTER_NEAREST) > 0] = 0
        Minv = np.linalg.inv(M)
        got = match(warped, grays[t], mask, model, (1, 2, 4), opts.min_inliers, 0.4,
                    stuck=lambda pts: apply_h(Minv, pts).astype(np.float32), moving=None)
        if got is None or got["H"] is None or got["shift"] > opts.snap:
            return None
        cand = norm_h(got["H"] @ base)
        return (cand, got) if sane(cand, last_quad) else None

    for direction in (1, -1):
        H = np.eye(3)                 # reference -> last good frame
        last = ref
        keys = []                     # (frame, its map, its links) to check later frames against
        misses, loose = [], []
        links = 0
        reason = "end of shot"
        t = ref + direction
        while 0 <= t < n:
            cur, prev = grays[t], grays[last]
            last_quad = corners[last]
            # 1. from the last good frame to this one
            source = "frame" if whole else "plane"
            # is the picture moving at all? Then what stands still in it is not the scene
            everywhere = region_mask(size, frame_rect, matte(last))
            mask = everywhere if whole else region_mask(size, apply_h(H, area), matte(last), erode=3)
            gp = corners_in(prev, everywhere, count=200, cells=6)
            gm, gok, _ = flow(prev, cur, gp)
            pan = fit(gp[gok], gm[gok], "homography") if gok.sum() >= 20 else None
            travelled = float(np.median(np.linalg.norm(gm[gok][pan[1]] - gp[gok][pan[1]], axis=1))) if pan else 0.0
            stuck = (lambda pts: pts) if travelled > 0.5 else None    # a locked-off camera keeps its still points
            step = match(prev, cur, mask, model, (1, 2), opts.min_inliers, 0.3, stuck=stuck)
            if features == "auto" and not whole and (step is None or step["H"] is None or step["points"] < opts.min_points):
                step = match(prev, cur, everywhere, model, (1, 2), opts.min_inliers, 0.3, stuck=stuck)
                source = "frame"
            H_pred = None
            if step is not None and step["H"] is not None:
                cand = norm_h(step["H"] @ H)
                if sane(cand, last_quad):
                    H_pred = cand
            # a cut: almost nothing of the last frame is found again and the picture jumped
            if H_pred is None and (step is None or step["share"] < 0.12):
                if is_cut(prev, cur):
                    reason = "cut"
                    break
            # 2. checked against the reference, else against the oldest recent frame that still matches
            base = H_pred if H_pred is not None else H
            found, kind, via = check(ref, np.eye(3), base, t, last_quad), "reference", 0
            if found is None:
                for k, H_k, k_links in keys[-5:]:
                    if abs(t - k) < opts.key:
                        continue
                    found = check(k, H_k, base, t, last_quad)
                    if found is not None:
                        kind, via = "earlier", k_links + 1
                        break
            log(f"  {t:4d} {source:5s} "
                + (f"step L{step['level']} {step['inliers']:3d} {step['ratio']:.2f} {step['rms']:.2f}px"
                   if step and step["H"] is not None else "step -              ")
                + (f" | {kind} L{found[1]['level']} {found[1]['inliers']:3d} {found[1]['ratio']:.2f} "
                   f"shift {found[1]['shift']:.1f}px" if found else " | unchecked"))
            if found is None and H_pred is None:
                misses.append(t)
                if len(misses) > opts.patience:
                    reason = "track broke"
                    break
                t += direction
                continue
            if found is not None:
                H_new, info = found
                links = via
            else:
                H_new, info, kind = H_pred, step, "none"
                links += 1
            q = apply_h(H_new, quad)
            meas[t] = dict(ok=True, check=kind, source=source, visible=visible_part(q, size), links=links,
                           inliers=info["inliers"], ratio=info["ratio"], rms=info["rms"], fb=info["fb"])
            corners[t] = q
            # frames skipped on the way here lie between their two good neighbours
            for j, m in enumerate(misses):
                w = (j + 1) / (len(misses) + 1)
                corners[m] = corners[last] * (1 - w) + q * w
                meas[m] = dict(ok=True, check="between", source="between", inliers=0, ratio=0.0, links=links,
                               rms=float("nan"), fb=float("nan"), visible=visible_part(corners[m], size))
            # what was tracked out of the reference's sight gets the correction that
            # the reference now shows, spread over it
            if kind == "reference" and loose and H_pred is not None:
                delta = q - apply_h(H_pred, quad)
                if np.max(np.abs(delta)) < opts.snap:
                    for j, m in enumerate(loose):
                        corners[m] += delta * (j + 1) / (len(loose) + 1)
            loose = [] if kind == "reference" else loose + misses + [t]
            misses = []
            if len(loose) > opts.blind > 0:
                # checks against earlier frames slow a drift down but cannot rule it out
                reason = f"out of the reference frame's sight for {opts.blind} frames"
                for m in loose[opts.blind:]:
                    corners[m] = np.nan
                    meas[m] = dict(ok=False)
                break
            H, last = H_new, t
            if not keys or abs(t - keys[-1][0]) >= opts.key:
                keys.append((t, H_new, links))
            if meas[t]["visible"] < 0.02:
                reason = "left the frame"
                break
            t += direction
        ends[direction] = (reason, t if reason != "end of shot" else None)
        log(f"  {'forward' if direction > 0 else 'backward'}: {reason}")
    return corners, meas, ends


# ---------------------------------------------------------------- point engine

def track_point(grays, size, ref, at, radius, opts, log):
    """Follow a point and the patch around it from the reference frame outwards.

    The patch is carried from frame to frame by the motion of what lies in it,
    then pulled back onto the reference frame's patch where that is still found,
    and where it is not (a head that has turned) onto the oldest recent patch
    that is.
    """
    n = len(grays)
    pos = np.full((n, 2), np.nan)
    scale = np.ones(n)
    angle = np.zeros(n)
    meas = [dict(ok=False) for _ in range(n)]
    pos[ref] = at
    meas[ref] = dict(ok=True, check="reference", score=1.0, points=0, fb=0.0, links=0)
    ref_gray = grays[ref]
    r = int(max(6, radius))
    search = int(max(6, r * 0.6))

    def patch(gray, centre, s, a, half):
        """The neighbourhood of a point, turned and scaled back to how the reference saw it."""
        c, sn = math.cos(a) * s, math.sin(a) * s
        M = np.float32([[c, -sn, centre[0] - c * half + sn * half],
                        [sn, c, centre[1] - sn * half - c * half]])
        return cv2.warpAffine(gray, M, (2 * half + 1, 2 * half + 1),
                              flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)

    template = patch(ref_gray, at, 1.0, 0.0, r)
    flat = float(template.std()) < 4.0

    def seeds(gray, centre, s):
        rr = max(4, int(r * s))
        mask = np.zeros(gray.shape, np.uint8)
        cv2.circle(mask, (int(round(centre[0])), int(round(centre[1]))), rr, 255, -1)
        pts = corners_in(gray, mask, count=60, distance=max(3, rr // 6))
        if len(pts) < 8:
            g = np.linspace(-rr * 0.7, rr * 0.7, 5)
            grid = np.float32([[centre[0] + x, centre[1] + y] for y in g for x in g])
            pts = np.vstack([pts, grid]) if len(pts) else grid
        return np.float32(pts)

    def find(tmpl, cur, guess, s, a):
        """Where, near the guess, this frame looks like a patch: the correction, or None.

        A peak counts only where it stands out from its surroundings (skin, sky
        and turf look alike everywhere) and asks for a small correction.
        """
        win = patch(cur, guess, s, a, r + search)
        res = cv2.matchTemplate(win, tmpl, cv2.TM_CCOEFF_NORMED)
        _, score, _, (x0, y0) = cv2.minMaxLoc(res)
        dx, dy = float(x0 - search), float(y0 - search)
        if 0 < x0 < res.shape[1] - 1 and 0 < y0 < res.shape[0] - 1:   # below one pixel, on the peak's parabola
            cxx = res[y0, x0 - 1] - 2 * res[y0, x0] + res[y0, x0 + 1]
            cyy = res[y0 - 1, x0] - 2 * res[y0, x0] + res[y0 + 1, x0]
            if cxx < -1e-6:
                dx += float(np.clip(0.5 * (res[y0, x0 - 1] - res[y0, x0 + 1]) / cxx, -0.5, 0.5))
            if cyy < -1e-6:
                dy += float(np.clip(0.5 * (res[y0 - 1, x0] - res[y0 + 1, x0]) / cyy, -0.5, 0.5))
        away = res.copy()
        cv2.circle(away, (x0, y0), max(3, r // 3), -1.0, -1)
        sharp = float(score - away.max())
        if score < opts.match or sharp < 0.08 or math.hypot(dx, dy) > max(2.5, 0.25 * r):
            return float(score), None
        c, sn = math.cos(a) * s, math.sin(a) * s
        return float(score), np.array([c * dx - sn * dy, sn * dx + c * dy])

    ends = {}
    for direction in (1, -1):
        p, s, a = np.float64(at), 1.0, 0.0
        last = ref
        pts = seeds(ref_gray, p, s)
        keys = []                     # (frame, its patch, its links)
        misses, loose, unseen = [], [], []
        links = 0
        reason = "end of shot"
        t = ref + direction
        while 0 <= t < n:
            cur, prev = grays[t], grays[last]
            moved, ok, fb = flow(prev, cur, pts, limit=1.5)
            share = float(ok.mean()) if len(ok) else 0.0
            pred, ds, da, keep = None, 1.0, 0.0, None
            if ok.sum() >= 3:
                A, inl = cv2.estimateAffinePartial2D(pts[ok], moved[ok], method=cv2.RANSAC,
                                                     ransacReprojThreshold=2.0, maxIters=500)
                if A is not None and inl is not None and inl.sum() >= 3:
                    ds = float(math.hypot(A[0, 0], A[1, 0]))
                    da = float(math.atan2(A[1, 0], A[0, 0]))
                    if 0.8 < ds < 1.25:
                        pred = A[:, :2] @ p + A[:, 2]
                        keep = moved[ok][inl.ravel().astype(bool)]
                    else:
                        ds, da = 1.0, 0.0
            if pred is None and ok.sum() >= 1:
                pred = p + np.median(moved[ok] - pts[ok], axis=0)
                keep = moved[ok]
            if pred is None and share < 0.12:
                if is_cut(prev, cur):
                    reason = "cut"
                    break
            guess = pred if pred is not None else p
            s2, a2 = s * ds, a + da
            score, kind, via = 0.0, "none", links + 1
            if not flat:
                score, pull = find(template, cur, guess, s2, a2)
                if pull is not None:
                    kind, via = "reference", 0
                else:
                    for k, tmpl, k_links in keys[-5:]:
                        if abs(t - k) < opts.key:
                            continue
                        k_score, pull = find(tmpl, cur, guess, s2, a2)
                        if pull is not None:
                            score, kind, via = k_score, "earlier", k_links + 1
                            break
                if pull is not None:
                    guess = guess + pull
            log(f"  {t:4d} flow {int(ok.sum()):2d} match {score:.2f} {kind}")
            if pred is None and kind == "none":
                misses.append(t)
                if len(misses) > opts.patience:
                    reason = "track broke"
                    break
                t += direction
                continue
            if not (-r <= guess[0] < size[0] + r and -r <= guess[1] < size[1] + r):
                reason = "left the frame"
                break
            for j, m in enumerate(misses):
                w = (j + 1) / (len(misses) + 1)
                pos[m] = pos[last] * (1 - w) + guess * w
                scale[m], angle[m] = s, a
                meas[m] = dict(ok=True, check="between", score=0.0, points=0, fb=float("nan"), links=via)
            links = via
            pos[t], scale[t], angle[t] = guess, s2, a2
            meas[t] = dict(ok=True, check=kind, score=float(score), points=int(ok.sum()), links=links,
                           fb=float(np.median(fb[ok])) if ok.sum() else float("nan"))
            loose = [] if kind == "reference" else loose + misses + [t]
            unseen = [] if kind != "none" else unseen + misses + [t]
            misses = []
            if len(unseen) > 3 * opts.patience and not flat:
                # carried by motion alone, a point goes off with whatever passes in front of it
                reason = "covered, or changed beyond recognition"
                for m in unseen:
                    pos[m] = np.nan
                    meas[m] = dict(ok=False)
                break
            if len(loose) > opts.blind > 0:
                reason = f"out of the reference frame's sight for {opts.blind} frames"
                for m in loose[opts.blind:]:
                    pos[m] = np.nan
                    meas[m] = dict(ok=False)
                break
            shift = guess - (pred if pred is not None else guess)
            p, s, a, last = guess, s2, a2, t
            pts = np.float32(keep + shift) if keep is not None and len(keep) >= 12 else seeds(cur, p, s)
            if kind != "none" and (not keys or abs(t - keys[-1][0]) >= opts.key):
                # a patch to hold later frames to, as long as it is still the same thing
                now = patch(cur, p, s, a, r)
                if float(cv2.matchTemplate(now, template, cv2.TM_CCOEFF_NORMED)[0, 0]) > 0.3:
                    keys.append((t, now, links))
            t += direction
        ends[direction] = (reason, t if reason != "end of shot" else None)
        log(f"  {'forward' if direction > 0 else 'backward'}: {reason}")
    return pos, scale, angle, meas, ends


# --------------------------------------------------------------------- verdict

def judge(meas, ends, ref, what, fps):
    """The stretch of frames the track holds for, and a line that names it and
    the frames outside it and why."""
    n = len(meas)
    first = ref
    while first > 0 and meas[first - 1].get("ok"):
        first -= 1
    last = ref
    while last < n - 1 and meas[last + 1].get("ok"):
        last += 1
    notes = [f"tracked frames {first}-{last} ({first / fps:.3f}-{(last + 1) / fps:.3f} s) of 0-{n - 1}"
             if last > first else f"nothing tracked beyond the reference frame {ref}"]
    for direction, count, lo, hi, side in ((-1, first, 0, first - 1, "start"), (1, n - 1 - last, last + 1, n - 1, "end")):
        if count:
            reason = ends[direction][0]
            why = (f"{what} left the frame" if reason == "left the frame"
                   else "not found" if reason == "end of shot" else reason)
            notes.append(f"untracked at the {side}: {count} frame{'s' * (count > 1)}, {lo}-{hi} "
                         f"({lo / fps:.3f}-{(hi + 1) / fps:.3f} s, {why})")
    good = [m for m in meas[first:last + 1] if m.get("ok")]
    anchored = sum(1 for m in good if m.get("check") == "reference") / max(1, len(good))
    earlier = sum(1 for m in good if m.get("check") == "earlier") / max(1, len(good))
    seen = [i for i in range(first, last + 1) if meas[i].get("check") == "reference"]
    if seen and (seen[0] > first or seen[-1] < last):
        notes.append(f"the reference frame's picture is found again in frames {seen[0]}-{seen[-1]}; "
                     f"outside them the track is held to earlier frames only")
    notes.append(f"{anchored:.0%} of frames checked against the reference frame"
                 + (f", {earlier:.0%} against an earlier frame" if earlier else ""))
    chain = max((m.get("links", 0) for m in good), default=0)
    if chain > 8:
        notes.append(f"some frames hang on a chain of {chain} others, along which a track can drift: "
                     "look at the preview's ends")
    return first, last, "; ".join(notes), anchored


def timing(start_time, fps, pts):
    """What the clip's own times say about how its frames line up with i/fps."""
    notes = []
    if abs(start_time) > 1e-3:
        notes.append(f"the clip's video starts at {start_time:.3f} s, not 0")
    held = sum(1 for a, b in zip(pts, pts[1:]) if b == a)
    skipped = sum(1 for a, b in zip(pts, pts[1:]) if b - a > 1.5 / fps)
    if held or skipped:
        notes.append(f"at {fps:.3f} fps, {held} frames of the track repeat the frame before and {skipped} "
                     "come after a gap of more than a frame in the clip; each frame's pts says where it is")
    return notes


# ----------------------------------------------------------------- the drawing

GREEN, AMBER, RED, WHITE, BLACK = (80, 220, 120), (40, 190, 255), (60, 60, 240), (255, 255, 255), (0, 0, 0)
TEAL = (200, 200, 60)


def draw_plane(frame, quad, colour, k=1.0, tiles=1):
    """A grid lying in the quad's plane, the quad itself and its corners' numbers."""
    quad = np.asarray(quad, np.float64)
    if not np.all(np.isfinite(quad)):
        return
    unit = np.float32([[0, 0], [1, 0], [1, 1], [0, 1]])
    try:
        H = cv2.getPerspectiveTransform(unit, np.float32(quad)).astype(np.float64)
    except cv2.error:
        return
    lo, hi, steps = -tiles, 1 + tiles, 4 * (1 + 2 * tiles)
    thin = max(1, int(round(1.2 * k)))
    for i in range(steps + 1):
        v = lo + (hi - lo) * i / steps
        for line in (np.c_[np.full(80, v), np.linspace(lo, hi, 80)],
                     np.c_[np.linspace(lo, hi, 80), np.full(80, v)]):
            hom = np.c_[line, np.ones(len(line))] @ H.T
            keep = hom[:, 2] > 1e-3
            pts = hom[:, :2] / np.where(keep, hom[:, 2], 1)[:, None]
            for a in range(len(pts) - 1):
                if keep[a] and keep[a + 1] and np.all(np.abs(pts[a:a + 2]) < 20000):
                    cv2.line(frame, tuple(np.int32(np.round(pts[a]))), tuple(np.int32(np.round(pts[a + 1]))),
                             colour, thin, cv2.LINE_AA)
    cv2.polylines(frame, [np.int32(np.round(quad))], True, colour, max(2, int(round(3 * k))), cv2.LINE_AA)
    for name, corner in zip(("1", "2", "3", "4"), quad):
        cv2.putText(frame, name, tuple(np.int32(np.round(corner)) + 6), cv2.FONT_HERSHEY_SIMPLEX,
                    0.7 * k, colour, max(1, int(round(2 * k))), cv2.LINE_AA)


def hud(frame, lines, k=1.0, colour=WHITE):
    y = int(34 * k)
    for line in lines:
        cv2.putText(frame, line, (int(16 * k), y), cv2.FONT_HERSHEY_SIMPLEX, 0.75 * k, BLACK,
                    max(3, int(round(5 * k))), cv2.LINE_AA)
        cv2.putText(frame, line, (int(16 * k), y), cv2.FONT_HERSHEY_SIMPLEX, 0.75 * k, colour,
                    max(1, int(round(2 * k))), cv2.LINE_AA)
        y += int(32 * k)


def write_preview(args, clip, fps, out_base, draw, count, verdict, held=None):
    """The shot with the track drawn in, as an mp4 and as a sheet of large frames."""
    width, height, _, _ = probe(clip)
    psize = work_size(width, height, 960)
    k = psize[0] / width
    writer = Writer(out_base + ".preview.mp4", psize, fps)
    lo, hi = held if held else (0, count - 1)
    picks = sorted(set(int(round(i)) for i in np.linspace(lo, hi, 6)))
    stills = []
    for i, (frame, _) in enumerate(frames_of(clip, args.start, args.duration, fps, psize, False, limit=count)):
        frame = frame.copy()
        draw(frame, i, k)
        hud(frame, [f"{i}"], k=max(0.6, psize[1] / 1400))
        writer.write(frame)
        if i in picks:
            stills.append(frame)
    writer.close()
    if stills:
        cols = 3 if psize[0] <= psize[1] else 2
        rows = math.ceil(len(stills) / cols)
        sheet = np.zeros((rows * psize[1], cols * psize[0], 3), np.uint8)
        for j, still in enumerate(stills):
            y, x = (j // cols) * psize[1], (j % cols) * psize[0]
            sheet[y:y + psize[1], x:x + psize[0]] = still
        banner = np.zeros((int(46 * max(1, psize[0] / 540)), sheet.shape[1], 3), np.uint8)
        hud(banner, [verdict[:int(sheet.shape[1] / 13)]], k=max(0.8, psize[0] / 700))
        cv2.imwrite(out_base + ".sheet.jpg", np.vstack([banner, sheet]), [cv2.IMWRITE_JPEG_QUALITY, 88])


# ----------------------------------------------------------------- the modes

def parse_xy(text):
    try:
        x, y = text.replace("x", ",").split(",")
        return float(x), float(y)
    except ValueError:
        raise argparse.ArgumentTypeError(f"expected X,Y, got {text!r}")


def parse_size(text):
    w, h = parse_xy(text)
    return int(w), int(h)


def quad_from(args):
    if not args.quad or len(args.quad) != 4:
        sys.exit("track.py: --quad takes four corners: top-left top-right bottom-right bottom-left of the element")
    return np.float64(args.quad)


def quad_size(quad):
    """The size a quad has where it lies: its edges' mean width and height."""
    q = np.asarray(quad, np.float64)
    side = lambda a, b: float(np.linalg.norm(q[a] - q[b]))
    return max(1, int(round((side(0, 1) + side(3, 2)) / 2))), max(1, int(round((side(0, 3) + side(1, 2)) / 2)))


def out_paths(args, clip, mode):
    out = args.out or os.path.splitext(clip)[0] + f".{mode}.json"
    base = out[:-5] if out.endswith(".json") else out
    return out, base


def write_track(args, out, base, doc):
    with open(out, "w") as fh:
        json.dump(doc, fh)
    if args.js:
        with open(base + ".js", "w") as fh:
            fh.write("window.tracks = window.tracks || {};\nwindow.tracks[%s] = %s;\n"
                     % (json.dumps(args.js), json.dumps(doc)))


def clean(value):
    if isinstance(value, float) and not math.isfinite(value):
        return None
    return value


def mode_grid(args):
    width, height, fps, _ = probe(args.clip)
    fps = args.fps or fps
    quad = quad_from(args)
    got = next(frames_of(args.clip, args.start + args.ref / fps, 0, fps, (width, height), False, limit=1), None)
    if got is None:
        sys.exit("track.py: no frame there")
    frame = got[0].copy()
    draw_plane(frame, quad, GREEN, k=max(width, height) / 1100, tiles=args.tiles)
    out = args.out or os.path.splitext(args.clip)[0] + ".grid.jpg"
    cv2.imwrite(out, frame, [cv2.IMWRITE_JPEG_QUALITY, 90])
    print(f"grid drawn on frame {args.ref} (at {got[1]:.3f} s in the clip): {out}")
    if not convex(quad):
        print("the quad is not convex: nothing can be laid into it")
        sys.exit(2)


def mode_surface(args, camera):
    t0 = time.time()
    mode = "camera" if camera else "plane"
    grays, pts, full, size, fps, start_time = load_gray(args, args.clip)
    n = len(grays)
    ref = min(max(args.ref, 0), n - 1)
    kx, ky = size[0] / full[0], size[1] / full[1]
    if camera:
        quad_full = np.float64([[0, 0], [full[0], 0], [full[0], full[1]], [0, full[1]]])
        model = args.model or "homography"
        features = "frame"
    else:
        quad_full = quad_from(args)
        if not convex(quad_full):
            sys.exit("track.py: the quad is not convex")
        model = args.model or "homography"
        features = args.features
    quad = quad_full * [kx, ky]
    region = quad if camera else expand(quad, args.margin)
    mattes = load_mattes(args.matte, n, size, fps)
    log = (lambda s: print(s, file=sys.stderr)) if args.verbose else (lambda s: None)
    corners, meas, ends = track_surface(grays, size, ref, quad, region, model, features, mattes, args, log)
    first, last, verdict, anchored = judge(meas, ends, ref, "the camera's view" if camera else "the plane", fps)
    span = slice(first, last + 1)
    for i in despike(corners[span], [m.get("ok") for m in meas[span]]):
        meas[first + i]["check"] = "between"
    if args.smooth >= 3:
        corners[span] = calm(corners[span], args.smooth | 1)
    # out in --frame pixels
    frame = args.frame or full
    sx, sy = frame[0] / size[0], frame[1] / size[1]
    ew, eh = frame if camera else (args.element or quad_size(quad_full * [frame[0] / full[0], frame[1] / full[1]]))
    rect = np.float32([[0, 0], [ew, 0], [ew, eh], [0, eh]])
    frames_out, rms_all = [], []
    for i in range(n):
        m = meas[i]
        entry = dict(i=i, t=round(i / fps, 5), pts=round(pts[i], 5), ok=bool(m.get("ok")) and first <= i <= last)
        if entry["ok"]:
            q = corners[i] * [sx, sy]
            H = cv2.getPerspectiveTransform(rect, np.float32(q)).astype(np.float64)
            entry.update(
                corners=[[round(float(x), 3), round(float(y), 3)] for x, y in q],
                matrix3d=css_matrix(H),
                H=[round(float(v), 9) for v in norm_h(H).ravel()],
                check=m.get("check"), links=m.get("links", 0), visible=round(m.get("visible", 0.0), 3),
                inliers=m.get("inliers", 0), ratio=clean(round(m.get("ratio", 0.0), 3)),
                rms=clean(round(m.get("rms", float("nan")) * max(sx, sy), 3)),
                fb=clean(round(m.get("fb", float("nan")) * max(sx, sy), 3)), source=m.get("source"))
            if m.get("rms") is not None and math.isfinite(m.get("rms", float("nan"))):
                rms_all.append(m["rms"] * max(sx, sy))
        frames_out.append(entry)
    spf = (time.time() - t0) / n
    summary = dict(anchored=round(anchored, 3),
                   rms_median=round(float(np.median(rms_all)), 3) if rms_all else None,
                   rms_max=round(float(np.max(rms_all)), 3) if rms_all else None,
                   seconds_per_frame=round(spf, 4))
    out, base = out_paths(args, args.clip, mode)
    doc = dict(tool="track.py", mode=mode, clip=os.path.abspath(args.clip), fps=fps, count=n,
               start=args.start, start_time=start_time, frame=list(frame), element=[ew, eh], ref=ref,
               model=model, verdict=verdict, ok_range=[first, last], summary=summary,
               note=("matrix3d maps an element of `element` size, placed at left:0 top:0 with "
                     "transform-origin 0 0, onto the surface in a page of `frame` size."
                     if not camera else
                     "matrix3d moves a layer of `frame` size, laid out as it should sit in frame `ref`, "
                     "with the scene; use transform-origin 0 0."),
               frames=frames_out)
    write_track(args, out, base, doc)
    if args.preview:
        def draw(img, i, k):
            m = meas[i]
            if not (m.get("ok") and first <= i <= last):
                hud(img, ["", "NO TRACK"], k=max(0.8, img.shape[0] / 900), colour=RED)
                return
            q = corners[i] / [kx, ky] * k
            colour = GREEN if m.get("check") == "reference" else (TEAL if m.get("check") == "earlier" else AMBER)
            if camera:
                inner = expand(q, -0.5)
                draw_plane(img, inner, colour, k=max(0.6, img.shape[0] / 1100), tiles=1)
            else:
                draw_plane(img, q, colour, k=max(0.6, img.shape[0] / 1100), tiles=args.tiles)
        write_preview(args, args.clip, fps, base, draw, n, verdict, (first, last))
    print("\n".join([verdict] + timing(start_time, fps, pts)))
    print(f"{out}  ({n} frames, {spf:.3f} s per frame, median error "
          f"{summary['rms_median']} px)" + (f"; preview {base}.preview.mp4, {base}.sheet.jpg" if args.preview else ""))
    sys.exit(0 if last > first else 2)


def mode_point(args):
    t0 = time.time()
    grays, pts, full, size, fps, start_time = load_gray(args, args.clip)
    n = len(grays)
    ref = min(max(args.ref, 0), n - 1)
    kx, ky = size[0] / full[0], size[1] / full[1]
    at = np.float64([args.at[0] * kx, args.at[1] * ky])
    radius = (args.patch or 0.045 * max(full)) * kx
    log = (lambda s: print(s, file=sys.stderr)) if args.verbose else (lambda s: None)
    pos, scale, angle, meas, ends = track_point(grays, size, ref, at, radius, args, log)
    first, last, verdict, anchored = judge(meas, ends, ref, "the point", fps)
    span = slice(first, last + 1)
    for i in despike(pos[span], [m.get("ok") for m in meas[span]]):
        meas[first + i]["check"] = "between"
    if args.smooth >= 3:
        pos[span] = calm(pos[span], args.smooth | 1)
        scale[span] = calm(scale[span].reshape(-1, 1), args.smooth | 1).ravel()
        angle[span] = calm(angle[span].reshape(-1, 1), args.smooth | 1).ravel()
    frame = args.frame or full
    sx, sy = frame[0] / size[0], frame[1] / size[1]
    frames_out = []
    for i in range(n):
        m = meas[i]
        entry = dict(i=i, t=round(i / fps, 5), pts=round(pts[i], 5), ok=bool(m.get("ok")) and first <= i <= last)
        if entry["ok"]:
            x, y = float(pos[i][0] * sx), float(pos[i][1] * sy)
            dx, dy = x - float(pos[ref][0] * sx), y - float(pos[ref][1] * sy)
            deg = math.degrees(angle[i])
            entry.update(x=round(x, 3), y=round(y, 3), dx=round(dx, 3), dy=round(dy, 3),
                         scale=round(float(scale[i]), 5), rotation=round(deg, 4),
                         translate=f"translate({x:.3f}px,{y:.3f}px)",
                         transform=f"translate({x:.3f}px,{y:.3f}px) rotate({deg:.4f}deg) scale({scale[i]:.5f})",
                         check=m.get("check"), links=m.get("links", 0), score=round(m.get("score", 0.0), 3),
                         points=m.get("points", 0), fb=clean(round(m.get("fb", float("nan")) * max(sx, sy), 3)))
        frames_out.append(entry)
    spf = (time.time() - t0) / n
    scores = [m["score"] for m in meas[first:last + 1] if m.get("ok")]
    summary = dict(anchored=round(anchored, 3), score_median=round(float(np.median(scores)), 3),
                   seconds_per_frame=round(spf, 4))
    out, base = out_paths(args, args.clip, "point")
    doc = dict(tool="track.py", mode="point", clip=os.path.abspath(args.clip), fps=fps, count=n,
               start=args.start, start_time=start_time, frame=list(frame), ref=ref, verdict=verdict,
               ok_range=[first, last], summary=summary,
               note=("x, y: where the point is. `translate` puts an element whose own origin is "
                     "the anchor (left:0 top:0, transform-origin 0 0) on it; `transform` also "
                     "turns and scales it with what it rides on."),
               frames=frames_out)
    write_track(args, out, base, doc)
    if args.preview:
        def draw(img, i, k):
            m = meas[i]
            if not (m.get("ok") and first <= i <= last):
                hud(img, ["", "NO TRACK"], k=max(0.8, img.shape[0] / 900), colour=RED)
                return
            colour = GREEN if m.get("check") == "reference" else (TEAL if m.get("check") == "earlier" else AMBER)
            c = pos[i] / [kx, ky] * k
            rr = radius / kx * k * scale[i]
            centre = tuple(np.int32(np.round(c)))
            for j in range(max(first, i - 20), i):
                if meas[j].get("ok"):
                    cv2.circle(img, tuple(np.int32(np.round(pos[j] / [kx, ky] * k))), 1, colour, -1, cv2.LINE_AA)
            box = cv2.boxPoints(((float(c[0]), float(c[1])), (2 * rr, 2 * rr), math.degrees(angle[i])))
            cv2.polylines(img, [np.int32(np.round(box))], True, colour, 2, cv2.LINE_AA)
            cv2.drawMarker(img, centre, colour, cv2.MARKER_CROSS, int(rr), 2, cv2.LINE_AA)
            hud(img, ["", f"match {m.get('score', 0):.2f}"], k=max(0.6, img.shape[0] / 1400), colour=colour)
        write_preview(args, args.clip, fps, base, draw, n, verdict, (first, last))
    print("\n".join([verdict] + timing(start_time, fps, pts)))
    print(f"{out}  ({n} frames, {spf:.3f} s per frame, median match "
          f"{summary['score_median']})" + (f"; preview {base}.preview.mp4, {base}.sheet.jpg" if args.preview else ""))
    sys.exit(0 if last > first else 2)


def mode_lay(args):
    """Lay a picture into the shot along a track, to see the track carry it."""
    with open(args.track) as fh:
        doc = json.load(fh)
    width, height, _, _ = probe(args.clip)
    fps = doc["fps"]
    fw, fh_ = doc["frame"]
    S = np.diag([width / fw, height / fh_, 1.0])
    layer = cv2.imread(args.image, cv2.IMREAD_UNCHANGED)
    if layer is None:
        sys.exit(f"track.py: cannot read {args.image}")
    if layer.dtype != np.uint8:
        layer = (layer / 257).astype(np.uint8)
    if layer.ndim == 2:
        layer = cv2.cvtColor(layer, cv2.COLOR_GRAY2BGRA)
    elif layer.shape[2] == 3:
        layer = cv2.cvtColor(layer, cv2.COLOR_BGR2BGRA)
    if doc["mode"] == "point":
        ew, eh = args.element or (layer.shape[1], layer.shape[0])
    else:
        ew, eh = doc["element"]
    # premultiplied, so that resizing and warping carry no colour from the
    # transparent parts into the edges
    layer = layer.astype(np.float32)
    layer[..., :3] *= layer[..., 3:4] / 255.0
    layer = cv2.resize(layer, (ew, eh), interpolation=cv2.INTER_AREA)

    def matrix(entry):
        if doc["mode"] == "point":
            ox, oy = args.offset
            c = math.cos(math.radians(entry["rotation"])) * entry["scale"] if args.follow else 1.0
            s = math.sin(math.radians(entry["rotation"])) * entry["scale"] if args.follow else 0.0
            M = np.array([[c, -s, entry["x"]], [s, c, entry["y"]], [0, 0, 1.0]])
            return S @ M @ np.array([[1, 0, ox - ew / 2], [0, 1, oy - eh / 2], [0, 0, 1.0]])
        return S @ np.array(entry["H"]).reshape(3, 3)

    entries = doc["frames"]
    out = args.out or os.path.splitext(args.clip)[0] + ".laid.mp4"
    writer = Writer(out, (width, height), fps)
    mattes = mattes_of(args.matte, (width, height), fps) if args.matte else iter(())
    done = 0
    try:
        for i, (frame, pts) in enumerate(frames_of(args.clip, doc["start"], 0, fps, (width, height), False,
                                                   limit=len(entries))):
            e = entries[i]
            if abs(pts - e["pts"]) > 1e-3:
                sys.exit(f"track.py: frame {i} of {args.clip} is at {pts:.3f} s in it, the track's frame {i} "
                         f"at {e['pts']:.3f} s: lay the clip that was tracked")
            matte = next(mattes, None)
            if e.get("ok"):
                acc = cv2.warpPerspective(layer, matrix(e), (width, height), flags=cv2.INTER_LINEAR,
                                          borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
                if matte is not None:
                    acc *= 1.0 - matte[..., None].astype(np.float32) / 255.0
                frame = np.clip(frame * (1 - acc[..., 3:4] / 255.0) + acc[..., :3], 0, 255).astype(np.uint8)
            writer.write(frame)
            done = i + 1
    finally:
        writer.close()
        if done < len(entries) and os.path.exists(out):
            os.remove(out)
    if done < len(entries):
        sys.exit(f"track.py: {args.clip} gave {done} of the track's {len(entries)} frames from {doc['start']} s: "
                 "lay the clip that was tracked")
    print(f"{out}  ({done} frames)")


# ------------------------------------------------------------------------ main

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="mode", required=True)
    matte_help = ("mattes of what passes in front, one per frame from the track's frame 0: matte.py's "
                  "alpha.mp4, or a folder of PNGs, one per frame")

    def common(p, tracking=True):
        p.add_argument("clip", help="the shot, as it is used in the piece")
        p.add_argument("-o", "--out", help="where to write (default: next to the clip)")
        p.add_argument("--start", type=float, default=0, help="seconds into the clip where the shot starts (default 0)")
        p.add_argument("--fps", type=float, default=0, help="frame rate the frames are counted at (default: the clip's own); frame i is at --start + i/fps")
        if tracking:
            p.add_argument("--duration", type=float, default=0, help="seconds to track (default: to the clip's end)")
            p.add_argument("--ref", type=int, default=0, help="the frame, counted from --start, in which the point or quad is given (default 0). Take one where it is large and clear; the track runs both ways from it")
            p.add_argument("--frame", type=parse_size, help="WxH of the page the clip fills; output is in these pixels (default: the clip's size)")
            p.add_argument("--work", type=int, default=960, help="longest edge the tracker works at; 0 for the clip's own size (default 960)")
            p.add_argument("--smooth", type=int, default=5, help="frames of smoothing that takes out the tracker's noise and keeps the camera's shake; 0 for none (default 5)")
            p.add_argument("--patience", type=int, default=4, help="frames that may be missed in a row, such as a flash, before the track counts as broken (default 4)")
            p.add_argument("--blind", type=int, default=45, help="frames a track may run without finding the reference frame's picture again. It is held to earlier frames meanwhile, which slows a drift but cannot rule it out, so beyond this it ends. Raise it, or 0 for no limit, only with the preview looked at to its end (default 45)")
            p.add_argument("--preview", action="store_true", help="also write <out>.preview.mp4 and <out>.sheet.jpg with the track drawn in")
            p.add_argument("--js", metavar="NAME", help="also write <out>.js, which puts the track into window.tracks[NAME] for a page to use")
            p.add_argument("-v", "--verbose", action="store_true")

    quad_help = ("the four corners the element's corners go to, in the clip's pixels: "
                 "top-left top-right bottom-right bottom-left as the element reads")
    g = sub.add_parser("grid", help="draw a quad's plane on one frame, before tracking",
                       description="Draws the quad, its numbered corners and a grid in its plane on one frame. Use it until the grid lies on the surface and corner 1 is the element's top-left.")
    common(g, tracking=False)
    g.add_argument("--ref", type=int, default=0, help="the frame to draw on, counted from --start")
    g.add_argument("--quad", type=parse_xy, nargs="+", required=True, metavar="X,Y", help=quad_help)
    g.add_argument("--tiles", type=int, default=1, help="how far the drawn grid reaches beyond the quad, in quads (default 1)")

    pl = sub.add_parser("plane", help="follow a surface",
                        description="Follows a flat surface through the shot and gives, for every frame, the four corners and the CSS matrix3d that lays an element onto it. The surface needs some texture of its own in and around the quad; where it has too little, --features frame follows the whole picture instead, which is right when the camera only turns and zooms from one spot (a broadcast camera on a tower) and wrong when it travels.")
    common(pl)
    pl.add_argument("--quad", type=parse_xy, nargs="+", required=True, metavar="X,Y", help=quad_help)
    pl.add_argument("--element", type=parse_size, help="WxH of the element that is laid in, in --frame pixels (default: the quad's own size in frame --ref)")
    pl.add_argument("--tiles", type=int, default=1, help="how far the preview's grid reaches beyond the quad, in quads (default 1)")
    pl.add_argument("--margin", type=float, default=0.6, help="how far around the quad the same surface reaches, as a share of the quad; its texture is used too (default 0.6)")
    pl.add_argument("--features", choices=("plane", "frame", "auto"), default="plane", help="what is followed: the surface's own texture, the whole frame, or the frame when the surface has too little (default plane)")
    pl.add_argument("--model", choices=("homography", "affine", "similarity"), help="how the surface may move between frames (default homography; affine is steadier on a small or distant quad)")
    pl.add_argument("--matte", help=matte_help + "; their area is left out")
    pl.add_argument("--key", type=int, default=6, help=argparse.SUPPRESS)
    pl.add_argument("--min-points", type=int, default=40, help=argparse.SUPPRESS)
    pl.add_argument("--min-inliers", type=int, default=12, help=argparse.SUPPRESS)
    pl.add_argument("--snap", type=float, default=12.0, help=argparse.SUPPRESS)

    ca = sub.add_parser("camera", help="follow the background as a whole",
                        description="Follows the scene behind the subject and gives, for every frame, the map from the reference frame to it. A layer laid out as it should sit in the reference frame then stays in the scene while the camera moves. Exact for a camera that turns and zooms; for one that travels it holds to the part of the scene most of the picture shows.")
    common(ca)
    ca.add_argument("--model", choices=("homography", "affine", "similarity"), help="default homography; similarity is steadier when little of the background is seen")
    ca.add_argument("--matte", help=matte_help + " (the subject); without them the subject is voted out")
    ca.add_argument("--key", type=int, default=6, help=argparse.SUPPRESS)
    ca.add_argument("--min-points", type=int, default=40, help=argparse.SUPPRESS)
    ca.add_argument("--min-inliers", type=int, default=16, help=argparse.SUPPRESS)
    ca.add_argument("--snap", type=float, default=16.0, help=argparse.SUPPRESS)

    po = sub.add_parser("point", help="follow a point",
                        description="Follows a point and the patch around it, and gives its place, turn and scale for every frame. Pick a point with detail around it that keeps its look: the knot of a tie, a badge, a rider's cap, a number cloth. For something that turns, such as a head, take the whole of it as one large patch (--patch 240 on a head that fills a third of a 1080 wide frame): a nose or an eye alone changes too much and is lost. When something passes in front of the point the track ends there; start a second one from a --ref after it. In the preview green is checked against the reference frame, teal against an earlier frame.")
    common(po)
    po.add_argument("--at", type=parse_xy, required=True, metavar="X,Y", help="the point in frame --ref, in the clip's pixels")
    po.add_argument("--patch", type=float, default=0, help="half the side of the patch around the point, in the clip's pixels (default 4.5%% of the longest edge)")
    po.add_argument("--key", type=int, default=6, help=argparse.SUPPRESS)
    po.add_argument("--match", type=float, default=0.7, help="how alike a patch must be to the reference's to pull the point back onto it, 0 to 1 (default 0.7)")

    la = sub.add_parser("lay", help="lay a picture into the shot along a track, to check the track",
                        description="Lays --image into the clip along a track, behind --matte where something passes in front, to see whether the track carries it.")
    la.add_argument("clip", help="the clip that was tracked")
    la.add_argument("track", help="a JSON from plane, camera or point")
    la.add_argument("-o", "--out")
    la.add_argument("--image", required=True, help="a picture, with alpha or without; it fills the element")
    la.add_argument("--element", type=parse_size, help="for a point track: WxH of the element, centred on the point, in the track's frame pixels (default: the picture's own size)")
    la.add_argument("--offset", type=parse_xy, default=(0, 0), help="for a point track: where the element's centre sits from the point, X,Y in frame pixels")
    la.add_argument("--follow", action="store_true", help="for a point track: turn and scale with what the point rides on")
    la.add_argument("--matte", help=matte_help)

    args = ap.parse_args()
    if args.mode == "grid":
        mode_grid(args)
    elif args.mode == "plane":
        mode_surface(args, camera=False)
    elif args.mode == "camera":
        mode_surface(args, camera=True)
    elif args.mode == "point":
        mode_point(args)
    else:
        mode_lay(args)


if __name__ == "__main__":
    main()
