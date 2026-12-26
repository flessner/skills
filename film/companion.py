"""Follow a film's files in a scrollable terminal beside the session."""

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
import struct
import subprocess
import sys
import tempfile
import termios
import textwrap
import threading
import time
import tty
import unicodedata
from email.utils import parsedate_to_datetime
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

MEDIA = Path("MEDIA.md")
FILES = Path("media")
BOARD = Path("BOARD.md")
PITCH = Path("pitch")
OUTPUT = Path("OUTPUT.mp4")
HOME = "\x1b[H"
RESET = "\x1b[0m"
SPINNER = "·✢*✶✻✽"
CLAY = "\x1b[38;2;215;119;87m"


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


def read(path):
    try:
        text = path.read_text(errors="replace")
    except OSError:
        return ""
    # Only the companion gets to send terminal commands.
    return re.sub(r"[\x00-\x09\x0b-\x1f\x7f-\x9f]", " ", text)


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
        # Song requests are for the user to supply.
        row = request(lines, i)
        if url:
            description = label.replace(url[0], "")
            if any(re.match(r"[^\w]*(song|music|soundtrack|ost|track)\b", text, re.I)
                   for text in (description, row[1])):
                url = None
        yield mark.lower(), row, url and url[0]


def wait_for_media(urls):
    """Wake the session on a requested decision, or on a late file arrival."""
    if urls:
        # Match the raw row even when automatic downloads are disabled for it.
        pending = set(urls)
        while True:
            for mark, (line, _), _ in checklist():
                if mark in ("x", "!") and line.strip().split(maxsplit=2)[-1] in pending:
                    print(line)
                    return
            time.sleep(1)

    # A user may tick a row before copying its file. Bound the wait in case
    # the copy finished between the session's last check and this call.
    def files():
        state = {}
        for path in (MEDIA, *FILES.rglob("*")):
            try:
                state[path] = path.stat().st_mtime_ns
            except FileNotFoundError:
                pass
        return state

    before = files()
    for _ in range(60):
        time.sleep(1)
        if files() != before:
            break


def supply(rows, path, source, folder):
    """Edit only still-pending original rows, including duplicates."""
    with MEDIA.open("rb") as current:
        fcntl.flock(current, fcntl.LOCK_EX)
        original = current.read()
        lines = original.decode().splitlines(keepends=True)
        changed = False
        for i, line in enumerate(lines):
            body, note = request(lines, i)
            if (body, note) in rows:
                ending = line[len(body):]
                lines[i] = body.replace("[ ]", "[x]", 1) + (ending or "\n") + f"  `{path}`" + ending
                changed = True
        if not changed:
            return
        update = folder / "MEDIA.md"
        update.write_bytes("".join(lines).encode())
        update.chmod(MEDIA.stat().st_mode)
        if not os.path.samefile(MEDIA, current.fileno()) or MEDIA.read_bytes() != original:
            return
        if source != path:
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
        self.started = None
        self.retry = self.failed = 0

    def status(self, now):
        started = self.started
        if started is not None:
            # Ease into the smallest and largest glyphs over a two-second cycle.
            phase = (1 - math.cos(math.pi * (now - started))) / 2
            return CLAY, SPINNER[round(phase * (len(SPINNER) - 1))]
        if self.retry > now:
            minutes, seconds = divmod(math.ceil(self.retry - now), 60)
            return "\x1b[33m", f"◷ {minutes:02}:{seconds:02}"
        if self.failed:
            return "\x1b[31m", f"{self.failed} failed"
        return "", ""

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
            if limited or transient or status in ("408", "500", "502", "503", "504"):
                raise Retry(bool(limited), retry_after(delay))
            raise ValueError("download failed")
        return output

    def download(self, url, rows, folder):
        digest = hashlib.sha256(url.encode()).hexdigest()[:12]
        for kind in ("image", "video", "audio"):
            path = cached(f"{kind}-{digest}", kind)
            if path:
                return supply(rows, path, path, folder)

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
            if (info.get("entries") is not None or info.get("is_live")
                    or "Music" in (info.get("categories") or [])):
                raise ValueError("expected a single non-music recording")
            stem = re.sub(r"[^a-zA-Z0-9_-]", "_", info["extractor"].lower() + "-" + info["id"])
            path = cached(stem, "video")
            if path:
                return supply(rows, path, path, folder)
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
        supply(rows, FILES / f"{stem}.{ext}", source, folder)

    def work(self):
        attempts, ready, cooldown = {}, {}, {}
        while not self.stop.is_set():
            pending = {}
            for mark, row, url in checklist():
                if mark == " " and url:
                    pending.setdefault(url, set()).add(row)
            now = time.monotonic()
            failed = retry = 0
            for url, rows in pending.items():
                try:
                    host = service(url)
                except ValueError:
                    failed += 1
                    continue
                when = max(ready.get(url, 0), cooldown.get(host, 0))
                if when == math.inf:
                    failed += 1
                elif when > now:
                    retry = min(retry or when, when)
                else:
                    break
            else:
                self.retry, self.failed = retry, failed
                self.started = None
                self.stop.wait(1)
                continue

            if self.started is None:
                self.started = now
            try:
                with tempfile.TemporaryDirectory(dir=".") as tmp:
                    self.download(url, rows, Path(tmp))
            except Retry as error:
                waits = (600, 1200, 2400, 3600) if error.limited else (5, 30, 120)
                counts = attempts.setdefault(url, [0, 0])
                n = counts[error.limited]
                counts[error.limited] += 1
                delay = max(error.delay, waits[min(n, len(waits) - 1)])
                when = time.monotonic() + delay
                if error.limited:
                    cooldown[host] = when
                ready[url] = when if n < len(waits) and sum(counts) < 5 else math.inf
            except (OSError, ValueError, KeyError, TypeError, subprocess.TimeoutExpired):
                ready[url] = math.inf


def media_size():
    size = 0
    for path in FILES.rglob("*"):
        try:
            if not path.is_symlink() and path.is_file():
                size += path.stat().st_size
        except OSError:
            pass
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if size < 1000 or unit == "TB":
            return f"{size:g} B" if unit == "B" else f"{size:.1f} {unit}"
        size /= 1000


def cells(char):
    if unicodedata.combining(char):
        return 0
    return 2 if unicodedata.east_asian_width(char) in "WF" else 1


def wrap(text, width):
    """Wrap words, allowing two terminal cells for wide characters."""
    for line in textwrap.wrap(" ".join(text.split()), max(1, width)):
        start = used = 0
        for i, char in enumerate(line):
            n = cells(char)
            if used and used + n > width:
                yield line[start:i]
                start, used = i, 0
            used += n
        yield line[start:]


def header(title, width, tasks, status, size):
    title = title.removeprefix("film/")
    done = sum(mark == "x" for mark, *_ in tasks)
    total = sum(mark != "!" for mark, *_ in tasks)
    count = f"{done}/{total}"
    room = width - len(count)
    color, activity = status
    if activity and room >= len(activity) + 2:
        room -= len(activity) + 2
        activity = RESET + color + activity + "\x1b[1;39m  "
    else:
        activity = ""
    if room >= 7:
        count = "Media  " + count
        room -= 7
    size = "  " + size if room >= len(size) + 2 else ""
    left = max(0, room - len(size))
    title = next(wrap(title, left - 1), "") if left > 1 else ""
    padding = " " * max(0, left - sum(map(cells, title)))
    counter = link(count[:width], MEDIA)
    if total and done == total:
        counter = "\x1b[32m" + counter
    return "\x1b[1m" + title + padding + activity + counter + RESET + "\x1b[2m" + size + RESET


@lru_cache(maxsize=24)
def thumbnail(path, stamp):
    """Keep the same small copy across resizes and scrolls."""
    duration = ""
    command = ["ffmpeg", "-v", "quiet", "-nostdin"]
    if path == OUTPUT:
        length = float(subprocess.check_output([
            "ffprobe", "-v", "quiet", "-show_entries", "format=duration",
            "-of", "csv=p=0", path,
        ]))
        minutes, seconds = divmod(round(length), 60)
        duration = f"  {minutes:02}:{seconds:02}"
        command += ["-ss", str(length / 2)]
    else:
        with path.open("rb") as png:
            png.seek(-8, os.SEEK_END)
            if png.read() != b"IEND\xaeB`\x82":
                raise ValueError("unfinished PNG")
    width = 480 if path == OUTPUT else 200
    command += ["-i", path, "-frames:v", "1", "-vf", f"scale='min(iw,{width})':-1",
                "-pix_fmt", "rgb24", "-c:v", "png", "-f", "image2pipe", "-"]
    data = subprocess.check_output(command)
    w, h = struct.unpack_from(">II", data, 16)
    return data, h / w / 2, duration


def document(width, height):
    """Lay out the whole list. Row keys keep a reader in place as files arrive."""
    lines, pictures = [], []

    def section(number, name):
        if lines:
            lines.append((name + "-gap", ""))
        lines.append((name, f"\x1b[2m{number:02}  {RESET}\x1b[1m{name}{RESET}"))
        lines.append((name + "-pad", ""))

    def gallery(paths, columns=1):
        columns = min(columns, max(1, width // 2))
        duration = ""
        cell = max(1, (width + 1) // columns - 1)
        for start in range(0, len(paths), columns):
            group = paths[start:start + columns]
            if group[0].parent == PITCH and group[0].stem.isdecimal():
                labels = [path.stem.center(cell) for path in group]
                lines.append((("labels", start), " ".join(labels)))
            top = len(lines)
            tallest = 0
            for index, path in enumerate(group):
                try:
                    stat = path.stat()
                    stamp = stat.st_mtime_ns, stat.st_size
                    data, aspect, duration = thumbnail(path, stamp)
                except (OSError, ValueError, struct.error, subprocess.CalledProcessError):
                    continue  # Still being written. Try again on the next poll.
                # Fit even portrait films in the pane, leaving room for the label.
                limit = max(1, height - 4)
                cols = min(cell, max(1, int(limit / aspect)))
                rows = min(limit, max(1, round(cols * aspect)))
                col = index * (cell + 1) + (cell - cols) // 2
                pictures.append((top, col, cols, rows, path, data))
                tallest = max(tallest, rows)
            for row in range(tallest):
                lines.append(((group[0], row), ""))
        return duration

    section(1, "Research")
    for path in (Path("RESEARCH.md"), Path("REFERENCE.md")):
        if path.is_file():
            lines.append((path, link(path.name, path)))

    if PITCH.is_dir():
        section(2, "Pitch")
        numbered = [PITCH / f"{n}.png" for n in range(1, 6)]
        if any(path.is_file() for path in numbered):
            gallery(numbered, 5)
        else:
            gallery(sorted(p for p in PITCH.glob("*.png") if p.name != "PREVIEW.png"), 5)
    if BOARD.is_file():
        section(3, "Draft")
        lines.append((BOARD, link(BOARD.name, BOARD)))
        intro = re.sub(r"^(?:# |Format:).*\n?", "", read(BOARD), flags=re.M)
        intro = re.split(r"\n\s*\n", intro.split("## ", 1)[0].strip(), maxsplit=1)[0]
        for i, line in enumerate(wrap(intro, width)):
            lines.append((("intro", i), line))
    if Path("build").is_dir() or OUTPUT.is_file():
        section(4, "Build & Review")
        if Path("build").is_dir():
            lines.append(("build", link("build/", Path("build"))))
        if OUTPUT.is_file():
            duration = gallery([OUTPUT])
            lines.append((OUTPUT, link((OUTPUT.name + duration)[:width], OUTPUT)))
    return lines, pictures


def send(keys, data=b""):
    """Write one kitty graphics command, in the chunks the protocol asks for."""
    text = base64.b64encode(data)
    for i in range(0, len(text) or 1, 4096):
        more = int(i + 4096 < len(text))
        head = f"{keys},m={more}" if not i else f"m={more}"
        sys.stdout.buffer.write(b"\x1b_G%s;%s\x1b\\" % (head.encode(), text[i:i + 4096]))
    sys.stdout.buffer.flush()


def visible(pictures, offset, height):
    """Clip both the image and its clickable area at the viewport edges."""
    for top, col, width, rows, path, data in pictures:
        start = max(0, offset - top)
        end = min(rows, offset + height - top)
        if start >= end:
            continue
        w, h = struct.unpack_from(">II", data, 16)
        y = start * h // rows
        crop = f"w={w},h={end * h // rows - y},y={y}"
        yield top + start - offset + 3, col + 1, width, end - start, path, crop, data


def draw(lines, pictures, uploaded):
    # Reuse the terminal's copy when scrolling. Drop it when a source changes.
    if any(path in uploaded and uploaded[path][1] is not data
           for *_, path, crop, data in pictures):
        uploaded.clear()
    send("a=d,d=a,q=2" if uploaded else "a=d,d=A,q=2")
    print("\x1b[3;1H\x1b[J" + "\r\n".join(lines), end="", flush=True)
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
EVENT = re.compile(rb"\x1b(?:[\[O]([0-9;<]*[A-Za-z~])|_Gi=(\d+)[^\x1b]*?;([^\x1b]*)\x1b\\)")


def run(title, downloads):
    offset, follow = 0, True
    lines, pending, uploaded = [], set(), {}
    buffer = b""
    last_header = last_view = None
    poll = last_reply = retry = 0
    size = root = None
    while True:
        now = time.monotonic()
        current = os.get_terminal_size()
        if now >= poll or size != current:
            anchor = lines[offset][0] if lines and not follow else None
            file_root.cache_clear()
            if size != current or root != file_root():
                last_view = None
            root = file_root()
            size = current
            height = max(1, size.lines - 2)
            tasks, space = list(checklist()), media_size()
            lines, pictures = document(max(1, size.columns), height)
            bottom = max(0, len(lines) - height)
            if follow:
                offset = bottom
            else:
                position = next((i for i, (key, _) in enumerate(lines) if key == anchor), offset)
                offset = min(position, bottom)
            poll = time.monotonic() + 1
            if pictures:
                # A hidden Herdr pane loses its graphics and stops answering.
                send("i=99,s=1,v=1,a=q,f=24", b"\0\0\0")
                # Remote uploads can delay the probe behind the picture itself.
                expired = now >= retry if pending else now - last_reply > 3
                if uploaded and expired:
                    uploaded.clear()
                    pending.clear()
                    last_view = None

        heading = header(title, size.columns, tasks, downloads.status(now), space)
        if last_header != (size, heading):
            if last_header is None or last_header[0] != size:
                print("\x1b[2;1H\x1b[2m" + "─" * size.columns + RESET, end="")
            print(HOME + heading, end="", flush=True)
            last_header = size, heading
        images = tuple(visible(pictures, offset, height)) if pending or now - last_reply <= 3 else ()
        view = (tuple(text for _, text in lines[offset:offset + height]), images)
        if view != last_view:
            pending = draw(*view, uploaded)
            retry = time.monotonic() + 30
            last_view = view

        wait = max(0, poll - time.monotonic())
        if downloads.started is not None:
            wait = min(wait, 0.05)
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
            delta = {b"A": -1, b"B": 1, b"5~": -height, b"6~": height,
                     b"H": -bottom, b"F": bottom, b"1~": -bottom, b"4~": bottom}.get(key)
            if key.startswith(b"<64;"):
                delta = -3
            if key.startswith(b"<65;"):
                delta = 3
            if delta is not None:
                offset = min(bottom, max(0, offset + delta))
                follow = offset == bottom
        buffer = buffer[consumed:][-256:]


def main():
    for sig in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, lambda *_: sys.exit())
    old = termios.tcgetattr(sys.stdin)
    downloads = Downloads()
    worker = threading.Thread(target=downloads.work)
    worker.start()
    try:
        tty.setcbreak(sys.stdin, termios.TCSANOW)
        print("\x1b[?1049h\x1b[?25l\x1b[?7l\x1b[?1000h\x1b[?1006h\x1b[2J", end="", flush=True)
        run(sys.argv[1], downloads)
    except KeyboardInterrupt:
        pass
    finally:
        downloads.stop.set()
        worker.join()
        termios.tcsetattr(sys.stdin, termios.TCSANOW, old)
        print("\x1b[?1006l\x1b[?1000l\x1b[?7h\x1b[?25h\x1b[?1049l", end="", flush=True)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--wait"]:
        wait_for_media(sys.argv[2:])
    else:
        main()
