"""Follow a film's files in a scrollable terminal beside the session."""

import base64
import os
import re
import select
import signal
import socket
import struct
import subprocess
import sys
import termios
import textwrap
import time
import tty
import unicodedata
from collections import Counter
from functools import lru_cache
from pathlib import Path

MEDIA = Path("MEDIA.md")
BOARD = Path("BOARD.md")
PITCH = Path("pitch")
PREVIEW = PITCH / "PREVIEW.png"
OUTPUT = Path("OUTPUT.mp4")
HOME = "\x1b[H"
RESET = "\x1b[0m"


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


def checklist():
    for line in read(MEDIA).splitlines():
        task = re.fullmatch(r"- \[([ xX!])\]\s+(.+)", line.strip())
        if task:
            mark, label = task.groups()
            # Earlier checklists put ! after the box and used Markdown links.
            if label.startswith("! "):
                mark, label = "!", label[2:]
            label = re.sub(r"\[([^]]+)\]\((https?://\S+)\)", r"\1 \2", label)
            url = re.search(r"https?://\S+", label)
            if url:
                label = " ".join(label.replace(url[0], "").split()) or url[0]
            yield mark.lower(), label, url and url[0]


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


def header(title, width, tasks):
    title = title.removeprefix("film/")
    done = sum(mark == "x" for mark, *_ in tasks)
    total = sum(mark != "!" for mark, *_ in tasks)
    count = f"{done}/{total}"
    progress = f"Media  {count}" if width >= len(count) + 15 else count
    left = max(0, width - len(progress))
    title = next(wrap(title, left - 1), "") if left > 1 else ""
    padding = " " * (left - sum(map(cells, title)))
    return "\x1b[1m" + title + padding + link(progress[:width], MEDIA) + RESET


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
    width = 1000 if path == PREVIEW else 480 if path == OUTPUT else 200
    command += ["-i", path, "-frames:v", "1", "-vf", f"scale='min(iw,{width})':-1",
                "-pix_fmt", "rgb24", "-c:v", "png", "-f", "image2pipe", "-"]
    data = subprocess.check_output(command)
    w, h = struct.unpack_from(">II", data, 16)
    return data, h / w / 2, duration


def document(title, width, height):
    """Lay out the whole list. Row keys keep a reader in place as files arrive."""
    tasks = list(checklist())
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
        gallery(sorted(path for path in PITCH.glob("*.png") if path != PREVIEW), 5)
    if PREVIEW.is_file():
        section(3, "Interview")
        gallery([PREVIEW])
    if BOARD.is_file():
        section(4, "Draft")
        lines.append((BOARD, link(BOARD.name, BOARD)))
        intro = re.sub(r"^(?:# |Format:).*\n?", "", read(BOARD), flags=re.M)
        intro = re.split(r"\n\s*\n", intro.split("## ", 1)[0].strip(), maxsplit=1)[0]
        for i, line in enumerate(wrap(intro, width)):
            lines.append((("intro", i), line))
        lines.append(("media", ""))
        occurrences = Counter()
        for mark, label, url in tasks:
            occurrences[label, url] += 1
            symbol = {"x": "\x1b[32m✓", " ": "\x1b[2m□", "!": "\x1b[33m!"}[mark]
            for i, line in enumerate(wrap(label, width - 3)):
                prefix = "   " if i else symbol + RESET + "  "
                lines.append(((label, url, occurrences[label, url], i), prefix + link(line, url)))
    if Path("build").is_dir() or OUTPUT.is_file():
        section(5, "Build & Review")
        if Path("build").is_dir():
            lines.append(("build", link("build/", Path("build"))))
        if OUTPUT.is_file():
            duration = gallery([OUTPUT])
            lines.append((OUTPUT, link((OUTPUT.name + duration)[:width], OUTPUT)))
    return header(title, width, tasks), lines, pictures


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


def run(title):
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
            heading, lines, pictures = document(title, max(1, size.columns), height)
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

        if last_header != (size, heading):
            print(HOME + "\x1b[2K" + heading + "\x1b[2;1H\x1b[2m" +
                  "─" * size.columns + RESET, end="", flush=True)
            last_header = size, heading
        images = tuple(visible(pictures, offset, height)) if pending or now - last_reply <= 3 else ()
        view = (tuple(text for _, text in lines[offset:offset + height]), images)
        if view != last_view:
            pending = draw(*view, uploaded)
            retry = time.monotonic() + 30
            last_view = view

        if not select.select([sys.stdin], [], [], max(0, poll - time.monotonic()))[0]:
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
    signal.signal(signal.SIGTERM, lambda *_: sys.exit())
    old = termios.tcgetattr(sys.stdin)
    try:
        tty.setcbreak(sys.stdin, termios.TCSANOW)
        print("\x1b[?1049h\x1b[?25l\x1b[?7l\x1b[?1000h\x1b[?1006h\x1b[2J", end="", flush=True)
        run(sys.argv[1])
    except KeyboardInterrupt:
        pass
    finally:
        termios.tcsetattr(sys.stdin, termios.TCSANOW, old)
        print("\x1b[?1006l\x1b[?1000l\x1b[?7h\x1b[?25h\x1b[?1049l", end="", flush=True)


if __name__ == "__main__":
    main()
