"""Show the five pitches beside the film session."""

import atexit
import base64
import os
import select
import signal
import socket
import struct
import subprocess
import sys
import termios
import time
import tty
from pathlib import Path

PREVIEW = Path("pitch/PREVIEW.png")
TOP = 3  # The row the picture starts on, below the name.


def send(keys, data=b""):
    """Write one kitty graphics command, in the chunks the protocol asks for."""
    text = base64.b64encode(data)
    chunks = [text[i : i + 4096] for i in range(0, len(text), 4096)] or [b""]
    for i, chunk in enumerate(chunks):
        more = int(i < len(chunks) - 1)
        head = f"{keys},m={more}" if i == 0 else f"m={more}"
        sys.stdout.buffer.write(b"\x1b_G%s;%s\x1b\\" % (head.encode(), chunk))
    sys.stdout.buffer.flush()


def answered(picture, seconds):
    """Wait for the terminal's word on a picture. Only a shown pane gets one."""
    reply = b""
    while b"i=%d;OK" % picture not in reply:
        if not select.select([sys.stdin], [], [], seconds)[0]:
            return False
        reply += os.read(sys.stdin.fileno(), 4096)
    return True


def on_screen():
    """Ask about a tiny picture, to learn if Herdr shows this pane."""
    send("i=99,s=1,v=1,a=q,f=24", b"\0\0\0")
    return answered(99, 3)


def address():
    """The picture's link: over SFTP when Herdr shows this from another machine."""
    link = PREVIEW.resolve().as_uri()
    for process in Path("/proc").glob("[0-9]*"):
        try:
            if b"herdr-core\0connect" not in (process / "cmdline").read_bytes():
                continue
            if b"SSH_CONNECTION=" in (process / "environ").read_bytes():
                return link.replace("file://", f"sftp://{socket.gethostname()}", 1)
        except OSError:
            pass  # It ended, or belongs to someone else.
    return link


def shrink(data, width):
    """A copy for the pane. Megabytes get lost on the way from another machine."""
    command = ["ffmpeg", "-v", "error", "-f", "png_pipe", "-i", "-"]
    command += ["-vf", f"scale='min(iw,{width})':-1", "-pix_fmt", "rgb24"]
    command += ["-c:v", "png", "-f", "image2pipe", "-"]
    return subprocess.run(command, input=data, capture_output=True).stdout


def draw(title, size, data):
    """Show the name, and below it the picture fitted to the pane, as a link.

    Tells if it arrived, which takes seconds from another machine.
    """
    if len(data) < 24:
        return False
    width, height = struct.unpack_from(">II", data, 16)
    if not width or not height:
        return False
    # A cell is 1 by 2. A short pane or a single portrait can run out of height.
    available = max(1, size.lines - TOP + 1)
    columns = min(size.columns, max(1, available * 2 * width // height))
    rows = max(1, min(available, round(columns * height / width / 2)))
    copy = shrink(data, columns * 10)
    if not copy:
        return False
    send("a=d,d=A,q=2")
    print(f"\x1b[2J\x1b[H{title}", end="")
    # The link is on the blank cells that the picture then covers.
    print(f"\x1b]8;;{address()}\x1b\\", end="")
    for row in range(TOP, TOP + rows):
        print(f"\x1b[{row};1H{' ' * columns}", end="")
    print(f"\x1b]8;;\x1b\\\x1b[{TOP};1H", end="", flush=True)
    send(f"i=1,a=T,f=100,c={columns},r={rows},C=1", copy)
    return answered(1, 30)


def main():
    signal.signal(signal.SIGINT, lambda *_: sys.exit())
    tty.setcbreak(sys.stdin, termios.TCSANOW)
    # Take the full screen, without history to scroll or a cursor.
    atexit.register(print, "\x1b[?25h\x1b[?1049l", end="")
    print(f"\x1b[?1049h\x1b[?25l\x1b[2J\x1b[H{sys.argv[1]}", end="", flush=True)
    seen = drawn = None
    while True:
        time.sleep(1)
        try:
            data = PREVIEW.read_bytes()
        except FileNotFoundError:
            continue
        if not data.endswith(b"IEND\xaeB`\x82"):
            continue  # Not there yet, or still being written.
        before, seen = seen, (os.get_terminal_size(), data)
        if not on_screen():
            drawn = None
        elif seen != drawn and seen == before:  # The pane has its final size.
            drawn = seen if draw(sys.argv[1], *seen) else None


main()
