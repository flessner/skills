"""Monitor a film workspace from its project directory."""

import base64
import fcntl
import hashlib
import json
import math
import os
import re
import select
import signal
import socket
import stat
import struct
import subprocess
import sys
import tempfile
import termios
import threading
import time
import tty
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from email.utils import parsedate_to_datetime
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

MEDIA = Path("MEDIA.md")
FILES = Path("media")
PREVIEW = Path("preview")
OUTPUT = Path("output")
SCRIPT = Path("SCRIPT.md")
HEADER_ROWS = 2
RESET = "\x1b[0m"
DIM = "\x1b[2m"


@lru_cache(maxsize=1)
def file_root():
    """Herdr opens links over SFTP when connected from another machine."""
    for process in Path("/proc").glob("[0-9]*"):
        try:
            if b"herdr-core\0connect" not in (process / "cmdline").read_bytes():
                continue
            if b"SSH_CONNECTION=" in (process / "environ").read_bytes():
                return f"sftp://{socket.gethostname()}"
        except OSError:
            pass  # It ended, or belongs to someone else.
    return "file://"


def link(label, target):
    if isinstance(target, Path):
        target = file_root() + target.absolute().as_uri().removeprefix("file://")
    if not target:
        return label
    return f"\x1b]8;;{target}\x1b\\{label}\x1b]8;;\x1b\\"


def request(lines, i):
    note = lines[i + 1] if i + 1 < len(lines) and lines[i + 1].startswith("  ") else ""
    endings = "\r\n\v\f\x1c\x1d\x1e\x85\u2028\u2029"
    return lines[i].rstrip(endings), note.rstrip(endings)


def checklist():
    try:
        lines = MEDIA.read_bytes().decode().splitlines(keepends=True)
    except (OSError, UnicodeError):
        return
    for i, line in enumerate(lines):
        task = re.fullmatch(r"- \[([ xX!])\]\s+(.+)", line.strip())
        if not task:
            continue
        mark, label = task.groups()
        # Earlier checklists put ! after the box and used Markdown links.
        if label.startswith("! "):
            mark = "!"
        label = re.sub(r"\[([^]]+)\]\((https?://\S+)\)", r"\1 \2", label)
        url = re.search(r"https?://[^\s>]+", label)
        yield mark.lower(), request(lines, i), url and url[0]


def resolve(rows, folder, path=None, source=None):
    """Edit only still-pending original rows, including duplicates."""
    mark = "[x]" if path is not None else "[!]"
    suffix = f" (`{path}`)" if path is not None else ""
    with MEDIA.open("rb") as current:
        fcntl.flock(current, fcntl.LOCK_EX)
        original = current.read()
        lines = original.decode().splitlines(keepends=True)
        changed = False
        for i, line in enumerate(lines):
            body, note = request(lines, i)
            if (body, note) in rows:
                ending = line[len(body):]
                lines[i] = body.replace("[ ]", mark, 1) + suffix + ending
                changed = True
        if not changed:
            return
        update = folder / "MEDIA.md"
        update.write_bytes("".join(lines).encode())
        update.chmod(MEDIA.stat().st_mode)
        if not os.path.samefile(MEDIA, current.fileno()) or MEDIA.read_bytes() != original:
            return
        if source is not None and source != path:
            os.link(source, path)
        if MEDIA.read_bytes() == original:
            update.replace(MEDIA)


def probe(path):
    """Require a decodable frame, and derive the extension from the actual media."""
    if path.is_symlink() or not path.is_file():
        raise ValueError("not a regular file")
    result = subprocess.run([
        "ffprobe", "-v", "error", "-protocol_whitelist", "file",
        "-read_intervals", "%+#64", "-count_frames", "-show_entries",
        "format=format_name:format_tags=major_brand:stream_disposition=attached_pic:"
        "stream=codec_type,codec_name,nb_read_frames,width,height",
        "-of", "json", path,
    ], capture_output=True, timeout=10)
    if result.returncode or result.stderr:
        raise ValueError("invalid media")
    info = json.loads(result.stdout)
    streams = info.get("streams", [])
    fmt = info["format"]["format_name"].split(",")[0]
    stream = next((s for s in streams if s.get("codec_type") == "video"
                   and not s.get("disposition", {}).get("attached_pic")), None)
    if not stream:
        if any(s.get("codec_type") == "audio" and int(s.get("nb_read_frames", 0)) for s in streams):
            return "audio", {"mov": "m4a", "matroska": "webm"}.get(fmt, fmt), 0
        raise ValueError("no media")
    if not int(stream.get("nb_read_frames", 0)):
        raise ValueError("no picture")
    brand = info["format"].get("tags", {}).get("major_brand")
    if brand in ("avif", "avis"):
        return "image", "avif", 0
    if fmt.endswith("_pipe") or fmt in ("gif", "image2", "apng", "avif"):
        codec = stream["codec_name"]
        ext = {"mjpeg": "jpg", "av1": "avif", "apng": "png"}.get(codec, codec)
        return "image", ext, 0
    ext = {"mov": "mp4", "matroska": "mkv", "mpegts": "ts"}.get(fmt, fmt)
    if brand == "qt  ":
        ext = "mov"
    if ext == "mkv" and path.suffix == ".webm":
        ext = "webm"
    return "video", ext, min(stream["width"], stream["height"])


def cached(stem, kind):
    for path in FILES.glob(stem + ".*"):
        if path.stem != stem or path.suffix in (".tmp", ".part"):
            continue
        try:
            actual, ext, resolution = probe(path)
        except (OSError, ValueError, subprocess.TimeoutExpired):
            continue
        if actual == kind and resolution <= 1080 and path.suffix == "." + ext:
            return path


def service(url):
    host = (urlsplit(url).hostname or "").removeprefix("www.")
    if host == "youtu.be" or host == "youtube.com" or host.endswith(".youtube.com"):
        return "youtube.com"
    return host


BACKOFF = (600, 1200, 2400, 3600)


class VerificationRequired(Exception):
    def __init__(self, delay):
        self.delay = delay


class Retry(Exception):
    def __init__(self, limited, delay=0):
        self.limited, self.delay = limited, delay


def retry_after(value):
    if value.isdecimal():
        return int(value)
    try:
        return max(0, parsedate_to_datetime(value).timestamp() - time.time())
    except (ValueError, TypeError, OverflowError):
        return 0


class Downloads:
    """One worker owns the queue. The terminal only reads its activity."""
    def __init__(self):
        self.stop = threading.Event()
        self.issues = 0, 0

    def command(self, folder, args):
        """Keep subprocesses off the terminal and stop the whole group on exit."""
        with subprocess.Popen(args, cwd=folder, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, text=True, errors="replace",
                              start_new_session=True) as process:
            while True:
                try:
                    output, error = process.communicate(timeout=0.1)
                    break
                except subprocess.TimeoutExpired:
                    if self.stop.is_set():
                        os.killpg(process.pid, signal.SIGKILL)
                        raise InterruptedError
        if process.returncode:
            if args[0] == "curl":
                status, _, delay = output.partition("\n")
                delay = delay.split("\n")[0].strip()
                if status in ("401", "403") and "text/html" in output.lower():
                    return output  # A platform extractor may still handle this page.
                transient = process.returncode in (5, 6, 7, 18, 28, 52, 55, 56, 92)
            else:
                codes = re.findall(r"HTTP Error (\d{3})", error)
                status = codes[-1] if codes else ""
                header = re.search(r"(?im)^retry-after:\s*(.+)$", error)
                delay = header[1].strip() if header else ""
                transient = re.search(r"timed? ?out|connection reset|temporar|incomplete read", error, re.I)
            limited = status == "429" or re.search(r"rate.limit|too many requests", error, re.I)
            if args[0] == "uvx" and "[youtube]" in error:
                message = error.lower().replace("’", "'")
                if "sign in to confirm you're not a bot" in message:
                    raise VerificationRequired(retry_after(delay))
                if "this content isn't available, try again later" in message:
                    limited = True
            if limited or transient or status in ("408", "500", "502", "503", "504"):
                raise Retry(bool(limited), retry_after(delay))
            raise ValueError("download failed")
        return output

    def download(self, url, rows, folder):
        digest = hashlib.sha256(url.encode()).hexdigest()[:12]
        for kind in ("image", "video", "audio"):
            path = cached(f"{kind}-{digest}", kind)
            if path:
                return resolve(rows, folder, path)

        platform = service(url) == "youtube.com"
        source = folder / "source"
        if not platform:
            response = self.command(folder, [
                "curl", "--disable", "--proto", "=http,https", "--globoff", "--fail",
                "--location", "--no-progress-meter", "--connect-timeout", "20", "--speed-limit", "1",
                "--speed-time", "60", "--output", "source", "--write-out",
                "%{response_code}\n%header{retry-after}\n%{content_type}", "--", url,
            ])
            platform = "text/html" in response.lower()

        if platform:
            ytdlp = ["uvx", "yt-dlp", "--ignore-config", "--no-playlist", "--playlist-items", "1",
                     "--abort-on-unavailable-fragments", "--socket-timeout", "30",
                     "--retries", "0", "--fragment-retries", "0", "--extractor-retries", "0",
                     "-f", "bv+ba/b", "-S", "res:1080"]
            metadata = self.command(folder, ytdlp + ["--ies", "default,-generic", "-J", "--", url])
            info = json.loads(metadata)
            if info.get("entries") is not None or info.get("is_live"):
                raise ValueError("expected a single recording")
            stem = re.sub(r"[^a-zA-Z0-9_-]", "_", info["extractor"].lower() + "-" + info["id"])
            path = cached(stem, "video")
            if path:
                return resolve(rows, folder, path)
            (folder / "info.json").write_text(metadata)
            self.command(folder, ytdlp + ["--load-info-json", "info.json", "--no-progress",
                                         "-o", "video.%(ext)s"])
            source, = folder.glob("video.*")

        kind, ext, resolution = probe(source)
        if platform and kind != "video":
            raise ValueError("expected video")
        if not platform:
            stem = f"{kind}-{digest}"
        if resolution > 1080:
            # 1080p refers to the short edge, including portrait footage.
            scale = "scale='if(gt(iw,ih),-2,1080)':'if(gt(iw,ih),1080,-2)'"
            self.command(folder, ["ffmpeg", "-v", "error", "-nostdin", "-protocol_whitelist", "file",
                                  "-i", source.name, "-vf", scale, "scaled.mp4"])
            source = folder / "scaled.mp4"
            kind, ext, resolution = probe(source)
        FILES.mkdir(exist_ok=True)
        resolve(rows, folder, FILES / f"{stem}.{ext}", source)

    def work(self):
        attempts, ready, cooldown = {}, {}, {}
        challenges = 0
        while not self.stop.is_set():
            pending = {}
            now = time.monotonic()
            waiting = failed = 0
            for mark, row, url in checklist():
                if mark == "!":
                    failed += 1
                if mark != " " or not url:
                    continue
                try:
                    host = service(url)
                except ValueError:
                    host = None
                when = max(ready.get(url, 0), cooldown.get(host, 0))
                if when > now:
                    waiting += 1
                else:
                    pending.setdefault(url, set()).add(row)
            self.issues = waiting, failed
            if not pending:
                self.stop.wait(1)
                continue

            url, rows = next(iter(pending.items()))
            try:
                host = service(url)
                with tempfile.TemporaryDirectory(dir=".") as tmp:
                    self.download(url, rows, Path(tmp))
            except VerificationRequired as error:
                # Check once per interval for the whole service, then leave it paused.
                delay = BACKOFF[challenges] if challenges < len(BACKOFF) else math.inf
                cooldown[host] = time.monotonic() + max(error.delay, delay)
                challenges += 1
                continue
            except Retry as error:
                waits = BACKOFF if error.limited else (5, 30, 120)
                counts = attempts.setdefault(url, [0, 0])
                n = counts[error.limited]
                counts[error.limited] += 1
                delay = max(error.delay, waits[min(n, len(waits) - 1)])
                when = time.monotonic() + delay
                if error.limited:
                    cooldown[host] = when
                if n < len(waits) and sum(counts) < 5:
                    ready[url] = when
                    continue
            except (OSError, ValueError, KeyError, TypeError, subprocess.TimeoutExpired):
                pass
            else:
                if host == "youtube.com":
                    challenges = 0
                attempts.pop(url, None)
                ready.pop(url, None)
                continue

            # A final failure must also release the session watching the checkbox.
            attempts.pop(url, None)
            ready.pop(url, None)
            while not self.stop.is_set():
                try:
                    with tempfile.TemporaryDirectory(dir=".") as tmp:
                        resolve(rows, Path(tmp))
                    break
                except FileNotFoundError:
                    break
                except (OSError, UnicodeError):
                    # Retry only the checklist write, never the exhausted download.
                    self.issues = waiting, failed + 1
                    self.stop.wait(1)


def format_size(size):
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if size < 1000 or unit == "TB":
            return f"{size} B" if unit == "B" else f"{size:.1f} {unit}"
        size /= 1000


def workspace_size():
    size = 0
    for folder, _, names in os.walk("."):
        for name in names:
            try:
                info = os.lstat(os.path.join(folder, name))
            except OSError:
                continue
            if stat.S_ISREG(info.st_mode):
                size += info.st_size
    return format_size(size)


@dataclass(frozen=True)
class File:
    path: Path
    size: int
    modified: int
    inode: int

    @property
    def name(self):
        # Show nested files relative to their tab, including duplicate basenames.
        return str(self.path).partition("/")[2] or self.path.name


def files(tab):
    """Old projects stay readable until the corresponding new folder appears."""
    folder = tab
    if not tab.exists() and not tab.is_symlink():
        if tab == PREVIEW:
            folder = Path("pitch")
        elif tab == OUTPUT:
            folder = Path("OUTPUT.mp4")
    if folder.is_symlink():
        return []
    paths = [folder] if folder.name == "OUTPUT.mp4" else folder.rglob("*")
    result = []
    for path in paths:
        if any(part.startswith(".") for part in path.parts):
            continue
        if tab == PREVIEW and (path.suffix.lower() == ".md" or
                               (folder.name == "pitch" and path.name == "PREVIEW.png")):
            continue
        try:
            info = path.lstat()
        except OSError:
            continue
        if stat.S_ISREG(info.st_mode):
            result.append(File(path, info.st_size, info.st_mtime_ns, info.st_ino))

    def natural(item):
        return [int(s) if s.isdecimal() else s for s in re.split(r"(\d+)", item.name.casefold())]

    return sorted(result, key=natural)


@dataclass(frozen=True)
class Info:
    width: int = 0
    height: int = 0
    seconds: float = 0

    @property
    def duration(self):
        if not self.seconds:
            return ""
        minutes, seconds = divmod(round(self.seconds), 60)
        return f"{minutes:02}:{seconds:02}"


def inspect(item):
    """Read stream headers only. Unknown files still get a link and size."""
    try:
        raw = subprocess.check_output([
            "ffprobe", "-v", "quiet", "-protocol_whitelist", "file",
            "-show_entries", "format=format_name,duration:format_tags=major_brand:"
            "stream=codec_type,width,height:"
            "stream_disposition=attached_pic:stream_side_data=rotation",
            "-of", "json", item.path,
        ], timeout=5, stdin=subprocess.DEVNULL)
        info = json.loads(raw)
        streams = info.get("streams", [])
        video = next((s for s in streams if s.get("codec_type") == "video"
                      and not s.get("disposition", {}).get("attached_pic")), {})
        w, h = video.get("width", 0), video.get("height", 0)
        if any(s.get("rotation", 0) % 180 for s in video.get("side_data_list", [])):
            w, h = h, w
        fmt = info.get("format", {})
        # image2 assigns a one-frame duration. Seeking would skip the frame.
        kind = fmt.get("format_name", "")
        if kind == "tty":
            return Info()  # FFmpeg interprets some plain text files as ANSI video.
        if (kind == "image2" or kind.endswith("_pipe")
                or fmt.get("tags", {}).get("major_brand") in ("avif", "avis")):
            return Info(w, h)
        seconds = float(fmt.get("duration", 0))
        return Info(w, h, seconds if math.isfinite(seconds) and seconds > 0 else 0)
    except (OSError, ValueError, TypeError, subprocess.CalledProcessError):
        return Info()


def thumbnail(item, seconds):
    """Decode only visible images, at most 480 pixels on either axis."""
    seek = ["-ss", str(seconds / 2)] if seconds else []
    try:
        data = subprocess.check_output([
            "ffmpeg", "-v", "quiet", "-nostdin", "-protocol_whitelist", "file", *seek,
            "-i", item.path, "-map", "0:V:0", "-frames:v", "1",
            "-vf", "scale=480:480:force_original_aspect_ratio=decrease",
            "-pix_fmt", "rgb24", "-c:v", "png", "-f", "image2pipe", "-",
        ], timeout=8)
        if len(data) >= 24:
            return data
    except subprocess.CalledProcessError:
        pass
    except OSError:
        return None
    if seek:
        return thumbnail(item, 0)


class Media:
    """Keep FFmpeg off the input loop. Drop work that went out of view."""
    def __init__(self, pool):
        self.pool = pool
        self.jobs = {}
        self.used = set()
        self.previous = {}

    def get(self, function, *args):
        key = (function, args)
        self.used.add(key)
        job = self.jobs.pop(key, None) or self.pool.submit(function, *args)
        self.jobs[key] = job
        if not job.done():
            return None
        try:
            return job.result()
        except subprocess.TimeoutExpired:
            # The subprocess already waited several seconds. Retry on the next pass.
            del self.jobs[key]
            return None

    def metadata(self, item):
        info = self.get(inspect, item)
        if info is None:
            self.loading = True
        else:
            self.previous[item.path] = info
        return self.previous.get(item.path) or Info()

    def prune(self, items):
        self.previous = {f.path: self.previous[f.path] for f in items if f.path in self.previous}
        # Keep recently viewed results ready for scrolling and tab changes.
        idle = [key for key in self.jobs if key not in self.used]
        for key in idle:
            if self.jobs[key].cancel() or len(self.jobs) > len(self.used) + 48:
                del self.jobs[key]
        self.used.clear()


def clip(text, width):
    """Keep control characters out of the terminal and count wide characters."""
    result = ""
    for char in text:
        if char in "\u200c\u200d":  # Zero-width join controls in prose.
            result += char
            continue
        if not char.isprintable():
            char = "?"
        cells = 2 if unicodedata.east_asian_width(char) in "WF" else 1
        if not unicodedata.combining(char):
            if cells > width:
                break
            width -= cells
        result += char
    return result, width


def fit(text, width):
    line, padding = clip(text, width)
    return line + " " * padding


def wrap(text, width):
    """Break at word boundaries where possible, measuring terminal cells."""
    while text:
        line, _ = clip(text, width)
        if not line:  # A wide character in a one-column pane.
            line = "?"
        if len(line) < len(text) and not text[len(line)].isspace() and " " in line:
            line = line.rsplit(" ", 1)[0]
        yield line
        text = text[len(line):].lstrip()


def narration():
    """Keep source line numbers for feedback, including gaps between paragraphs."""
    try:
        if SCRIPT.is_symlink() or not SCRIPT.is_file():
            return None
        text = SCRIPT.read_text(encoding="utf-8-sig", errors="replace")
    except OSError:
        return None
    section = None
    for number, line in enumerate(text.removesuffix("\n").split("\n"), 1):
        line = line.strip()
        if re.match(r"^#{1,2}(?:\s|$)", line):
            if section is not None:
                break
            if re.fullmatch(r"##\s+Narration(?:\s+#+)?", line, re.I):
                section = []
        elif section is not None:
            section.append((number, line))
    return section


def reading(section, width):
    gutter = len(str(section[-1][0])) + 4 if section else 0
    if gutter >= width:
        gutter = 0
    lines = []
    words = 0
    for number, text in section:
        if not text:
            lines.append("")
            continue
        style = ""
        if match := re.fullmatch(r"#{3,6}\s+(.+?)(?:\s+#+)?", text):
            style, text = "\x1b[1m", match[1]
        elif re.fullmatch(r"\[[^\[\]]+\]", text):
            style = DIM
        else:
            words += len(text.split())
        prefix = DIM + f"{number:>{gutter - 2}}  " + RESET if gutter else ""
        text = re.sub(r"\s", " ", text.expandtabs()).replace("\u00ad", "")
        for row in wrap(text, min(76, width - gutter)):
            lines.append(prefix + (style + row + RESET if style else row))
            prefix = " " * gutter
    minutes, seconds = divmod(round(words * 60 / 150), 60)
    unit = "word" if words == 1 else "words"
    stats = f"{words:,} {unit}  ~{minutes}:{seconds:02}"
    intro = [""]
    for row in wrap(stats, width - gutter):
        intro.append(" " * gutter + DIM + row + RESET)
    if lines and lines[0]:
        intro.append("")
    return intro + lines


def discover(previous, tab):
    """Only newly available tabs should interrupt a manual selection."""
    content = {
        "Preview": files(PREVIEW) or None,
        "Narration": narration(),
        "Output": files(OUTPUT) or None,
    }
    tabs = [name for name, value in content.items() if value is not None]
    new = [name for name in tabs if name not in previous]
    if tab not in tabs or len(new) > 1:
        tab = tabs[-1] if tabs else None
    elif new:
        tab = new[-1]
    return tabs, tab, content.get(tab)


def header(width, tabs, tab, issues, space):
    """Map the columns used by each tab to its click target."""
    if not tab:
        return [], {}
    targets = {}
    if width < 2 * len(tabs) - 1:
        tabs = [tab]
    waiting, failed = issues
    counts = " ".join(f"{symbol}{n}" for symbol, n in (("~", waiting), ("!", failed)) if n)
    gap = "  " if width >= 38 else " "
    remaining = width - len(gap) * (len(tabs) - 1)
    if counts and remaining - len(counts) - 1 >= len(tabs):
        remaining -= len(counts) + 1
    limit = max(map(len, tabs))
    while sum(min(len(t), limit) for t in tabs) > remaining:
        limit -= 1
    left = ""
    col = 1
    for i, t in enumerate(tabs):
        if i:
            left += gap
            col += len(gap)
        label = t[:limit]
        for x in range(col, col + len(label)):
            targets[x] = t
        left += ("\x1b[1m" if t == tab else DIM) + label + RESET
        col += len(label)

    room = width - col + 1
    right = ""
    for field, color in ((counts, "\x1b[33m"), (space, DIM)):
        pad = "  " if right else ""
        if field and len(pad + field) < room:
            room -= len(pad + field)
            right += pad + color + field + RESET
    return [left + " " * room + right, DIM + "─" * width + RESET], targets


def file_line(item, info, width):
    fields = [format_size(item.size)]
    if info.duration:
        fields.insert(0, info.duration)
    if info.width and info.height:
        fields.insert(0, f"{info.width}×{info.height}")
    while fields and len("  ".join(fields)) + 2 + min(12, len(item.name)) > width:
        fields.pop(0)
    tail = "  " + "  ".join(fields) if fields else ""
    name = fit(item.name, width - len(tail))
    return link(name, item.path) + DIM + tail + RESET


def grid_shape(width, height, ratios, other=0):
    """Maximise the visible image area while keeping thumbnails legible."""
    count = len(ratios)
    best = None
    for columns in range(1, min(count, max(1, (width + 2) // 21)) + 1):
        cell = (width + 2) // columns - 2
        rows = math.ceil(count / columns)
        limit = (height - other + 1) // rows - 2  # caption, then a blank line
        if limit < min(5, max(1, height - 1)):
            continue
        area = sum(min(cell, limit / r) ** 2 * r for r in ratios)
        if best is None or area > best[0]:
            best = area, columns, cell, limit
    if best:
        return best[1:]
    if other:
        return grid_shape(width, height, ratios)
    columns = min(count, max(1, (width + 2) // 28))
    return columns, (width + 2) // columns - 2, max(5, height - 1)


def document(items, media, graphics, width, height):
    media.loading = False
    lines, pictures, tiles = [], [], []
    for item in items:
        info = media.metadata(item)
        if graphics and info.width and info.height:
            tiles.append((item, info, info.height / info.width / 2))
        else:
            lines.append(file_line(item, info, width))
    if not tiles:
        return lines, pictures

    other = [""] + lines if lines else []
    lines = []
    columns, cell, limit = grid_shape(width, height, [r for _, _, r in tiles], len(other))
    for start in range(0, len(tiles), columns):
        group = tiles[start:start + columns]
        rows = min(limit, max(1, round(max(r for _, _, r in group) * cell)))
        if start:
            lines.append("")
        top = len(lines)
        labels = []
        for index, (item, info, ratio) in enumerate(group):
            w = max(1, min(cell, round(rows / ratio)))
            h = max(1, min(rows, round(w * ratio)))
            x = index * (cell + 2) + (cell - w) // 2
            pictures.append((top + (rows - h) // 2, x, w, h, item, info.seconds))
            name = item.name
            if (item.path.parent in (PREVIEW, Path("pitch")) and
                    item.path.stem.isdecimal() and item.path.suffix.lower() == ".png"):
                name = item.path.stem
            tail = "  " + info.duration if info.duration and cell > len(info.duration) + 4 else ""
            label = fit(name, cell - len(tail)).rstrip() + tail
            padding = len(fit(label, cell)) - len(label)
            labels.append(link(" " * (padding // 2) + label + " " * ((padding + 1) // 2), item.path))
        lines.extend([""] * rows)
        lines.append("  ".join(labels))
    return lines + other, pictures


def send(keys, data=b""):
    """Write one kitty graphics command, in the chunks the protocol asks for."""
    text = base64.b64encode(data)
    for i in range(0, len(text) or 1, 4096):
        more = int(i + 4096 < len(text))
        head = f"{keys},m={more}" if not i else f"m={more}"
        sys.stdout.buffer.write(b"\x1b_G%s;%s\x1b\\" % (head.encode(), text[i:i + 4096]))
    sys.stdout.buffer.flush()


def visible(pictures, offset, height, media):
    """Clip both the image and its clickable area at the viewport edges."""
    for top, col, width, rows, item, seconds in pictures:
        start = max(0, offset - top)
        end = min(rows, offset + height - top)
        if start >= end:
            continue
        data = media.get(thumbnail, item, seconds)
        if not data:
            continue
        w, h = struct.unpack_from(">II", data, 16)
        y = start * h // rows
        crop = f"w={w},h={end * h // rows - y},y={y}"
        yield HEADER_ROWS + 1 + top + start - offset, col + 1, width, end - start, item.path, crop, data


def draw(first_row, lines, pictures, uploaded):
    # Reuse the terminal's copy when scrolling. Drop it when a source changes.
    if len(uploaded) > 48 or any(
        path in uploaded and uploaded[path][1] is not data for *_, path, crop, data in pictures
    ):
        uploaded.clear()
    send("a=d,d=a,q=2" if uploaded else "a=d,d=A,q=2")
    print(f"\x1b[{first_row};1H\x1b[J" + "\r\n".join(lines), end="", flush=True)
    pending = set()
    for row, col, width, rows, path, crop, data in pictures:
        for r in range(row, row + rows):
            print(f"\x1b[{r};{col}H" + link(" " * width, path), end="")
        print(f"\x1b[{row};{col}H", end="", flush=True)
        placement = f"{crop},c={width},r={rows},C=1"
        if path in uploaded:
            i, _ = uploaded[path]
            send(f"i={i},a=p,{placement}")
        else:
            i = len(uploaded) + 100
            uploaded[path] = i, data
            send(f"i={i},a=T,f=100,{placement}", data)
        pending.add(i)
    return pending


# Graphics replies and scroll events arrive on the same stream, sometimes split.
EVENT = re.compile(rb"\t|\x1b(?:[\[O]([0-9;<]*[A-Za-z~])|_Gi=(\d+)[^\x1b]*?;([^\x1b]*)\x1b\\)")


def run(downloads, pool):
    tab, tabs = None, []
    offsets = {}
    media = Media(pool)
    pending, uploaded = set(), {}
    last_header = last_view = None
    buffer = b""
    poll = last_reply = retry = next_size = 0
    size = root = None
    space = ""
    total = pool.submit(workspace_size)
    while True:
        now = time.monotonic()
        current = os.get_terminal_size()
        if now >= poll or size != current:
            if size != current:
                last_header = last_view = None
            size = current
            width = max(1, size.columns)
            file_root.cache_clear()
            if root != file_root():
                root = file_root()
                last_view = None
            tabs, tab, content = discover(tabs, tab)
            top = HEADER_ROWS if tab else 0
            height = max(0, size.lines - top)
            items, pictures = [], []
            if tab == "Narration":
                lines = reading(content, width)
            elif tab:
                items = content
            else:
                empty = DIM + "Empty"[:width].center(width) + RESET
                lines = [""] * ((height - 1) // 2) + [empty]
            if total is not None and total.done():
                space = total.result()
                total = None
                next_size = now + 5
            if total is None and now >= next_size:
                total = pool.submit(workspace_size)
            poll = now + 1
            if uploaded or items:
                # A hidden Herdr pane loses its graphics and stops answering.
                send("i=99,s=1,v=1,a=q,f=24", b"\0\0\0")
                expired = now >= retry if pending else now - last_reply > 3
                if uploaded and expired:
                    uploaded.clear()
                    pending.clear()
                    last_view = None

        heading, targets = header(width, tabs, tab, downloads.issues, space)
        if heading and heading != last_header:
            print("\x1b[H" + "\r\n".join(heading[:size.lines]), end="", flush=True)
        last_header = heading
        graphics = bool(pending) or now - last_reply <= 3
        if items:
            lines, pictures = document(items, media, graphics, width, height)
        bottom = max(0, len(lines) - height)
        offset = min(offsets.get(tab, 0), bottom)
        # Grid rows grow as stream headers arrive. Honour scrolls against the final layout.
        if not items or (not media.loading and graphics):
            offsets[tab] = offset
        images = tuple(visible(pictures, offset, height, media)) if height else ()
        media.prune(items)
        view = (top + 1, lines[offset:offset + height], images)
        if height and view != last_view:
            pending = draw(*view, uploaded)
            retry = time.monotonic() + 30
        last_view = view

        wait = max(0, poll - time.monotonic())
        if any(not job.done() for job in media.jobs.values()):
            wait = min(wait, 0.1)
        if not EVENT.search(buffer):
            if not select.select([sys.stdin], [], [], wait)[0]:
                continue
            chunk = os.read(sys.stdin.fileno(), 4096)
            if not chunk:
                return
            buffer += chunk
        consumed = 0
        for match in EVENT.finditer(buffer):
            consumed = match.end()
            key, picture, reply = match.groups()
            if picture:
                if reply == b"OK":
                    last_reply = time.monotonic()
                    pending.discard(int(picture))
                elif int(picture) in pending:
                    retry = 0
                continue
            if not tab:
                continue
            key = key or match[0]  # Plain Tab has no escape prefix.
            action = None
            if key in (b"\t", b"Z", b"C", b"D"):
                step = 1 if key in (b"\t", b"C") else -1
                action = tabs[(tabs.index(tab) + step) % len(tabs)]
            elif click := re.fullmatch(rb"<0;(\d+);1M", key):
                action = targets.get(int(click[1]))
            if action in tabs and action != tab:
                tab = action
                poll = 0
            else:
                delta = {b"A": -1, b"B": 1, b"5~": -height, b"6~": height,
                         b"H": -offset, b"F": math.inf, b"1~": -offset, b"4~": math.inf}.get(key)
                if key.startswith(b"<64;"):
                    delta = -3
                if key.startswith(b"<65;"):
                    delta = 3
                if delta is not None:
                    offsets[tab] = max(0, offset + delta)
                    offset = min(bottom, offsets[tab])
            if poll == 0:
                break  # Recompute the new tab's scroll bounds before the next event.
        buffer = buffer[consumed:]
        if not consumed:
            buffer = buffer[-256:]


def announce():
    """Let a kept Herdr terminal restart this program in the same workspace."""
    token = os.environ.pop("OSC7577_TOKEN", None)
    if not token:
        return

    def encode(path):
        return base64.b64encode(os.fsencode(path)).decode("ascii")

    args = f"{encode(sys.executable)},{encode(Path(__file__).absolute())}"
    body = f"pid={os.getpid()}:time={int(time.time())}:argv={args}:cwd={encode(Path.cwd())}"
    mac = hashlib.sha256(f"{body}:{token}".encode()).hexdigest()
    print(f"\x1b]7577;{body}:mac={mac}\x1b\\", end="", flush=True)


def main():
    for sig in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, lambda *_: sys.exit())
    old = termios.tcgetattr(sys.stdin)
    announce()
    downloads = Downloads()
    worker = threading.Thread(target=downloads.work)
    pool = ThreadPoolExecutor(max_workers=2)
    worker.start()
    try:
        tty.setcbreak(sys.stdin, termios.TCSANOW)
        print("\x1b[?1049h\x1b[?25l\x1b[?7l\x1b[?1000h\x1b[?1006h\x1b[2J", end="", flush=True)
        run(downloads, pool)
    except KeyboardInterrupt:
        pass
    finally:
        downloads.stop.set()
        pool.shutdown(wait=False, cancel_futures=True)
        worker.join()
        termios.tcsetattr(sys.stdin, termios.TCSANOW, old)
        print("\x1b[?1006l\x1b[?1000l\x1b[?7h\x1b[?25h\x1b[?1049l", end="", flush=True)


if __name__ == "__main__":
    main()
