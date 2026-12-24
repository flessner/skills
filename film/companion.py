"""Sits beside a film's session. A placeholder for now."""

import signal
import sys

signal.signal(signal.SIGINT, lambda *_: sys.exit())
print(f"\n  {sys.argv[1]}\n  Companion", flush=True)
signal.pause()
