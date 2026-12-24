"""Run three fresh interactive sessions in one film directory."""

import errno
import json
import os
from pathlib import Path
import pty
import re
import select
import shutil
import signal
import subprocess
import sys
import termios
import time
import tty

DEFAULT_HARNESS = "claude"
DEFAULT_EFFORT = "high"
DEFAULT_MODELS = {"claude": "claude-opus-5-6", "codex": "gpt-6.3-astra"}

SKILL = Path(__file__).resolve().parents[1]
STEPS = ("draft", "download", "build")


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate setting {key!r}")
        result[key] = value
    return result


def settings(options, parent=None, path=""):
    if not isinstance(options, dict):
        raise ValueError(f"{path.rstrip('.') or 'config'} must be an object")
    for key, value in options.items():
        if not path and key in STEPS:
            continue
        if key not in ("harness", "model", "effort"):
            raise ValueError(f"unknown setting {path}{key}")
        if not isinstance(value, str) or not value.strip() or "\0" in value:
            raise ValueError(f"{path}{key} must be a nonempty string")

    base, model, effort = parent or (DEFAULT_HARNESS, None, DEFAULT_EFFORT)
    harness = options.get("harness", base)
    if harness not in DEFAULT_MODELS:
        raise ValueError(f"unknown {path}harness {harness!r}")
    if harness != base or model is None:
        model = DEFAULT_MODELS[harness]
    return harness, options.get("model", model), options.get("effort", effort)


def command(harness, model, effort, prompt):
    if harness == "claude":
        return ["claude", "--model", model, "--effort", effort,
                "--setting-sources", "", "--settings", str(SKILL / "claude.json"), prompt]

    caches = [str(Path.home() / folder) for folder in (".cache", ".npm")]
    return ["codex", "--no-daemon", "--model", model,
            "-c", f"model_reasoning_effort={json.dumps(effort)}",
            "--sandbox", "workspace-write", "--ask-for-approval", "on-request",
            "-c", "sandbox_workspace_write.network_access=true",
            "-c", f"sandbox_workspace_write.writable_roots={json.dumps(caches)}",
            "-c", "project_doc_max_bytes=0", "--search", prompt]


def commands(args):
    if len(args) not in (2, 3):
        raise ValueError("usage: film.py <format> <request> [config-json]")
    kind, request = args[:2]
    draft = SKILL / "drafts" / f"{kind}.md"
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", kind) or not draft.is_file():
        raise ValueError(f"unknown format {kind!r}")
    if not request.strip():
        raise ValueError("request must be nonempty")
    config = json.loads(args[2], object_pairs_hook=unique) if len(args) == 3 else {}
    shared = settings(config)
    defaults = dict.fromkeys(STEPS, shared)
    if "harness" not in config and "model" not in config:
        defaults["download"] = settings({"harness": "codex"}, shared)
    prompts = [draft.read_text() + "\n## Request\n\n" + request,
               (SKILL / "download.md").read_text(), (SKILL / "build.md").read_text()]
    return [command(*settings(config.get(step, {}), defaults[step], step + "."), prompt)
            for step, prompt in zip(STEPS, prompts)]


def project_root():
    root = Path(".film")
    root.mkdir(exist_ok=True)
    ignore = root / ".gitignore"
    if not ignore.exists():
        ignore.write_text("*\n")
    return root.resolve()


def new_folder(request):
    root = project_root()
    name = re.sub(r"[\W_]+", "-", request.lower())[:48].strip("-") or "film"
    folder = root / name
    number = 1
    while True:
        try:
            folder.mkdir()
            return folder.resolve()
        except FileExistsError:
            number += 1
            folder = root / f"{name}-{number}"


def written(path):
    return path.is_file() and bool(path.read_bytes().strip())


def drafted():
    return written(Path("BOARD.md")) and any(map(written, Path("drafts").glob("*.md")))


def frames(path):
    # Sample actual pictures, excluding embedded covers.
    if not path.is_file() or path.suffix in (".part", ".tmp"):
        return 0
    try:
        probe = subprocess.run(
            ["ffprobe", "-v", "error", "-protocol_whitelist", "file",
             "-select_streams", "V:0", "-read_intervals", "%+#64",
             "-show_entries", "frame=media_type", "-of", "csv=p=0", str(path)],
            stdin=subprocess.DEVNULL, capture_output=True, timeout=10)
    except subprocess.TimeoutExpired:
        return 0
    return probe.stdout.count(b"video") if probe.returncode == 0 else 0


def downloaded():
    if not written(Path("MEDIA.md")):
        return False
    # A clip or a collection of stills qualifies. A lone thumbnail doesn't.
    count = 0
    for path in Path("media").rglob("*"):
        count += frames(path)
        if count >= 2:
            return True
    return False


# OSC 7501 program status. Answer the capability query ourselves, including
# on terminals that don't implement it. Relay reports to the outer terminal.
OSC = b"\x1b]7501;"
REPLY = OSC + b"?:states=idle,working,done,blocked,error:kinds=permission,question,auth\x1b\\"
END = re.compile(rb"\x07|\x1b\\")


def write(fd, data):
    while data:
        data = data[os.write(fd, data):]


def forward(fd, data):
    """Return a possible partial escape sequence and the latest root states."""
    states = []
    while data:
        start = data.find(OSC)
        if start < 0:
            # The prefix itself can be split across reads.
            for n in range(min(len(data), len(OSC) - 1), 0, -1):
                if data.endswith(OSC[:n]):
                    write(1, data[:-n])
                    return data[-n:], states
            write(1, data)
            break
        write(1, data[:start])
        data = data[start:]
        end = END.search(data)
        if not end:
            if len(data) <= 8192:
                return data, states
            write(1, data)
            break
        report = data[len(OSC):end.start()]
        if report == b"?":
            write(fd, REPLY)
        else:
            write(1, data[:end.end()])
            fields = dict(item.split(b"=", 1) for item in report.split(b":") if b"=" in item)
            if not fields.get(b"id") and b"state" in fields:
                states.append(fields[b"state"])
        data = data[end.end():]
    return b"", states


# Focus, mouse, cursor and colour replies can arrive alongside keystrokes
# or split across reads. Forward them immediately, but don't count them as edits.
REPORT = re.compile(rb"\x1b(?:\[(?:[IO]|<\d+;\d+;\d+[mM]|\d+;\d+R)|"
                    rb"\](?:10|11);[^\x07\x1b]*(?:\x07|\x1b\\))")
PARTIAL = re.compile(rb"\x1b(?:\[<?[\d;]*|\][^\x07\x1b]*\x1b?)?$")


def interact(fd, ready):
    pending = reply = b""
    working = typing = closing = False
    deadline = None
    while True:
        timeout = None if deadline is None else max(0, deadline - time.monotonic())
        readable, _, _ = select.select([fd] if closing else [0, fd], [], [], timeout)
        if fd in readable:
            try:
                data = os.read(fd, 32768)
            except OSError as exc:
                if exc.errno != errno.EIO:
                    raise
                break
            if not data:
                break
            pending, states = forward(fd, pending + data)
            for state in states:
                if state == b"working":
                    if not working:
                        typing = False
                    working = True
                    closing = False
                    deadline = None
                elif state in (b"blocked", b"error"):
                    working = closing = False
                    deadline = None
                elif not closing:
                    if state == b"done" and working and not typing and ready():
                        # Drain redraws and input queued during the check.
                        # A new turn or a user edit cancels the pending exit.
                        deadline = time.monotonic() + 0.35
                    elif state == b"clear":
                        deadline = None
                    working = False
        if 0 in readable:
            data = os.read(0, 16384)
            if not data:
                return False
            write(fd, data)
            keys = REPORT.sub(b"", reply + data)
            fragment = PARTIAL.search(keys)
            reply = fragment[0] if fragment and len(fragment[0]) <= 128 else b""
            if reply:
                keys = keys[:-len(reply)]
            if keys:
                typing = not keys.endswith(b"\r")
                deadline = None

        if deadline is not None and time.monotonic() >= deadline:
            if closing or reply:
                # A slow exit or an incomplete escape sequence leaves the UI
                # with the user. Never submit an unfinished line.
                closing = False
                deadline = None
            else:
                write(fd, b"/exit")
                time.sleep(0.15)
                write(fd, b"\r")
                closing = True
                deadline = time.monotonic() + 5
    write(1, pending)
    return closing


def session(step, argv, ready):
    saved = termios.tcgetattr(0)
    pid, fd = pty.fork()
    if pid == 0:
        os.execvp(argv[0], argv)

    def resize(*_):
        termios.tcsetwinsize(fd, termios.tcgetwinsize(0))

    previous = signal.signal(signal.SIGWINCH, resize)
    try:
        resize()
        tty.setraw(0)
        finished = interact(fd, ready)
    finally:
        signal.signal(signal.SIGWINCH, previous)
        termios.tcsetattr(0, termios.TCSAFLUSH, saved)
        os.close(fd)
        _, status = os.waitpid(pid, 0)
    if status or not finished or not ready():
        raise SystemExit(f"film: {step} stopped in {Path.cwd()}")


def main(args):
    here = args[:1] == ["--here"]
    if here:
        args = args[1:]
    draft, download, build = commands(args)
    for program in {draft[0], download[0], build[0], "ffprobe"}:
        if not shutil.which(program):
            raise ValueError(f"{program} is required")
    if not (os.isatty(0) and os.isatty(1)):
        raise ValueError("an interactive terminal is required")
    folder = Path.cwd() if here else new_folder(args[1])
    if here and (folder.parent.name != ".film" or any(folder.iterdir())):
        raise ValueError("--here requires a fresh project under .film/")
    print(f"Film in {folder}", flush=True)
    os.chdir(folder)
    os.environ.update(
        UV_TOOL_DIR=str(Path.home() / ".cache/uv/tools"),
        UV_PYTHON_INSTALL_DIR=str(Path.home() / ".cache/uv/python"),
        HYPERFRAMES_CONFIG_DIR=str(folder / ".work/hyperframes"),
        HYPERFRAMES_EXTRACT_CACHE_DIR=str(folder / ".work/frames"),
        HYPERFRAMES_SKIP_SKILLS="1",
    )
    session("draft", draft, drafted)
    session("download", download, downloaded)
    os.execvp(build[0], build)


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (ValueError, OSError) as exc:
        sys.exit(f"film: {exc}")
