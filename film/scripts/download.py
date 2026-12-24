"""Fetch the image and video links in the current film's MEDIA.md."""

from dataclasses import dataclass
from email.utils import parsedate_to_datetime
import hashlib
from pathlib import Path
import re
import subprocess
import tempfile
import time
from urllib.parse import urlsplit

BACKOFF = (5, 20)
MAX_WAIT = 120


@dataclass
class Source:
    kind: str
    line: int
    url: str
    host: str
    attempts: int = 0
    ready: float = 0


def sources(log):
    seen = set()
    kind = None
    for number, line in enumerate(Path("MEDIA.md").read_text().splitlines(), 1):
        line = line.strip()
        if not line:
            continue
        if line.startswith("#"):
            heading = line.lstrip("#").strip().lower()
            kind = {"images": "image", "videos": "video"}.get(heading)
            continue
        if not kind:
            log(f"MEDIA.md line {number}: expected an Images or Videos heading")
            continue
        url = re.sub(r"^[-*]\s+", "", line)
        try:
            host = urlsplit(url).hostname if re.fullmatch(r"https?://\S+", url) else None
        except ValueError:
            host = None
        if not host:
            log(f"MEDIA.md line {number}: invalid media link")
            continue
        if url not in seen:
            seen.add(url)
            yield Source(kind, number, url, host)


def probe(path, kind):
    if not path.is_file() or path.suffix in (".part", ".tmp"):
        return None
    result = subprocess.run(
        ["ffprobe", "-v", "error", "-protocol_whitelist", "file",
         "-select_streams", "V:0", "-read_intervals", "%+#64", "-count_frames",
         "-show_entries", "stream=codec_name,nb_read_frames", "-of", "csv=p=0", path],
        capture_output=True, text=True, timeout=10)
    # A truncated clip can decode a few frames and still exit successfully.
    if result.returncode or result.stderr:
        return None
    codec, _, count = result.stdout.strip().partition(",")
    if not count.isdigit() or int(count) < (2 if kind == "video" else 1):
        return None
    if kind == "video":
        return path.suffix
    return {"mjpeg": ".jpg", "png": ".png", "webp": ".webp", "gif": ".gif",
            "av1": ".avif", "bmp": ".bmp", "tiff": ".tif"}.get(codec)


def retry_after(header):
    if header.isdigit():
        return int(header)
    try:
        return max(0, parsedate_to_datetime(header).timestamp() - time.time())
    except (TypeError, ValueError, OverflowError):
        return 0


class TemporaryError(Exception):
    def __init__(self, message, cooldown=0):
        super().__init__(message)
        self.cooldown = cooldown


def fetch(source, folder):
    if source.kind == "image":
        command = ["curl", "--disable", "--proto", "=http,https", "--globoff",
                   "--fail", "--location", "--silent", "--show-error", "--max-time", "90",
                   "--output", "source", "--write-out", "%{response_code}\n%header{retry-after}"]
    else:
        command = ["uvx", "yt-dlp", "--ignore-config", "--no-playlist", "--playlist-items", "1",
                   "--no-progress", "--abort-on-unavailable-fragments", "--socket-timeout", "30",
                   "--retries", "0", "--fragment-retries", "0", "--extractor-retries", "0",
                   "--output", "source.%(ext)s"]
    try:
        result = subprocess.run(command + ["--", source.url], cwd=folder, stdin=subprocess.DEVNULL,
                                capture_output=True, text=True, errors="replace", timeout=600)
    except subprocess.TimeoutExpired:
        raise TemporaryError("download timed out")
    if result.returncode:
        error = (result.stderr.strip() or f"{command[0]} failed").splitlines()[-1]
        if source.kind == "image":
            status, _, header = result.stdout.partition("\n")
            transient = result.returncode in (5, 6, 7, 18, 28, 52, 55, 56, 92)
        else:
            codes = re.findall(r"HTTP Error (\d{3})", result.stderr)
            status, header = codes[-1] if codes else "", ""
            transient = not status and re.search(
                r"timed? ?out|connection reset|temporar(?:il)?y|incomplete ?read", result.stderr, re.I)
        if status in ("408", "429", "500", "502", "503", "504") or transient:
            raise TemporaryError(error, max(retry_after(header), 15 if status == "429" else 0))
        raise ValueError(error)
    files = list(folder.glob("source*"))
    if len(files) != 1:
        raise ValueError("expected one complete file")
    return files[0]


def download(source):
    digest = hashlib.sha256(source.url.encode()).hexdigest()[:12]
    base = Path("media") / f"{source.kind}-{digest}"
    for path in base.parent.glob(base.name + ".*"):
        if probe(path, source.kind):
            return path
    with tempfile.TemporaryDirectory(dir=".work") as folder:
        path = fetch(source, Path(folder))
        suffix = probe(path, source.kind)
        if not suffix:
            raise ValueError(f"no decodable {source.kind}")
        return path.replace(base.with_suffix(suffix))


def run(log):
    pending = list(sources(log))
    cooldowns = {}

    def ready(source):
        return max(source.ready, cooldowns.get(source.host, 0))

    while pending:
        source = min(pending, key=ready)
        pending.remove(source)
        label = f"MEDIA.md line {source.line}"
        wait = ready(source) - time.monotonic()
        if wait > MAX_WAIT:
            log(f"{label}: deferred, {source.host} requested a longer wait")
            continue
        if wait > 0:
            time.sleep(wait)
        source.attempts += 1
        log(f"{label}: fetching from {source.host} (attempt {source.attempts})")
        try:
            path = download(source)
            log(f"{label}: {path}")
        except TemporaryError as exc:
            now = time.monotonic()
            if exc.cooldown:
                cooldowns[source.host] = now + exc.cooldown
            if exc.cooldown > MAX_WAIT:
                log(f"{label}: deferred for {exc.cooldown:.0f}s ({exc})")
            elif source.attempts <= len(BACKOFF):
                source.ready = now + BACKOFF[source.attempts - 1]
                pending.append(source)
                log(f"{label}: retry in {ready(source) - now:.0f}s ({exc})")
            else:
                log(f"{label}: failed ({exc})")
        except (OSError, ValueError, subprocess.TimeoutExpired) as exc:
            log(f"{label}: failed ({exc})")


if __name__ == "__main__":
    Path("media").mkdir(exist_ok=True)
    Path(".work").mkdir(exist_ok=True)
    with Path(".work/downloads.log").open("w") as report:
        def log(message):
            print(message, flush=True)
            print(message, file=report, flush=True)

        run(log)
