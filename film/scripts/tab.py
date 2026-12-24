"""Open a fresh film directory in a matching Herdr tab."""

import json
import os
import random
import string
import subprocess
import sys
from pathlib import Path

from film import project_root, unique


def open_tab(word, kind, request, config=None):
    terminal = json.loads(subprocess.check_output(
        ["hc", "get", os.environ["HC_TERMINAL_ID"], "--json"]))
    space = terminal["labels"]["herdr.space"]
    word = "".join(c for c in word.lower() if c.isalnum())[:12] or "draft"
    root = project_root()
    while True:
        suffix = "".join(random.choice(pool) for pool in (string.ascii_lowercase, string.digits) * 2)
        folder = root / f"{word}-{suffix}"
        try:
            folder.mkdir()
            break
        except FileExistsError:
            continue

    name = f"film/{folder.name}"
    script = Path(__file__).resolve().with_name("film.py")
    argv = ["python3", str(script), "--here", kind, request]
    if config is not None:
        argv.append(json.dumps(config))
    tab = dict(space=space, name=name, focus=True, folder=str(folder), argv=argv)
    result = subprocess.run(["herdr-app", "do", "tab.new", json.dumps(tab)],
                            capture_output=True, text=True)
    if result.returncode:
        error = result.stderr.strip() or result.stdout.strip()
        raise SystemExit(error or "Herdr could not open the tab")
    print(f"**Opened** `{name}`")


if __name__ == "__main__":
    open_tab(*json.load(sys.stdin, object_pairs_hook=unique))
