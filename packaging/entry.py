"""PyInstaller entry point for the desktop bundles (mame-curator-1095 §4.4)."""

import os
import sys

from mame_curator.main import main

if getattr(sys, "frozen", False):
    # PyInstaller points this at the bundle's own libraries. The browser opener,
    # RetroArch and git must get the system's instead (mame-curator-1299).
    original = os.environ.pop("LD_LIBRARY_PATH_ORIG", None)
    if original is None:
        os.environ.pop("LD_LIBRARY_PATH", None)
    else:
        os.environ["LD_LIBRARY_PATH"] = original

raise SystemExit(main())
