"""Reference-data refresh primitives.

``ini.refresh_inis`` downloads the five progettoSnaps reference INIs via
``mame_curator.downloads.download``.

P10 chunk 3a adds ``snaps.refresh_snaps`` — downloads + extracts the
progettoSnaps snap pack (snap kind only; other kinds aren't maintained
upstream).

``app`` is the app's self-update: the release check, the git fast-forward,
and the desktop-bundle download (mame-curator-1010).
"""

from mame_curator.updates.ini import (
    INI_CONFIG_FIELDS,
    INI_DEFAULT_SOURCES,
    INIRefreshReport,
    refresh_inis,
)
from mame_curator.updates.snaps import (
    INDEX_URL as SNAPS_INDEX_URL,
)
from mame_curator.updates.snaps import (
    SNAP_PACK_MAX_BYTES,
    SnapsRefreshReport,
    discover_snap_pack_url,
    refresh_snaps,
)

__all__ = [
    "INI_CONFIG_FIELDS",
    "INI_DEFAULT_SOURCES",
    "SNAPS_INDEX_URL",
    "SNAP_PACK_MAX_BYTES",
    "INIRefreshReport",
    "SnapsRefreshReport",
    "discover_snap_pack_url",
    "refresh_inis",
    "refresh_snaps",
]
