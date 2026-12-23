"""Another port when the usual one is taken (`cli/spec.md` § Port, "A taken port")."""

from __future__ import annotations

import errno
import os
import socket

# How many ports after the usual one are tried.
_TRIES = 10

# EACCES: Windows refuses a port it has reserved for something else this way.
_TAKEN = {errno.EADDRINUSE, errno.EACCES}


def port_is_taken(host: str, port: int) -> bool:
    """Would the server fail to bind `host:port` because the port is not free?

    Binds and lets go, the way asyncio does for uvicorn. Any other failure,
    such as a host name that does not exist, is not about the port: that is
    False, and the server's own start reports it.
    """
    try:
        found = socket.getaddrinfo(
            host or None, port, type=socket.SOCK_STREAM, flags=socket.AI_PASSIVE
        )
    except (OSError, OverflowError):
        return False
    for family, kind, protocol, _, address in found:
        try:
            with socket.socket(family, kind, protocol) as probe:
                if os.name == "posix":
                    probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                if family == socket.AF_INET6:
                    probe.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 1)
                probe.bind(address)
        except OSError as exc:
            if exc.errno in _TAKEN:
                return True
        except OverflowError:
            return False
    return False


def free_port(host: str, wanted: int) -> int:
    """`wanted`, or the first free port after it; `wanted` too when none is.

    Port 0 already means "any free port".
    """
    if wanted == 0 or not port_is_taken(host, wanted):
        return wanted
    for port in range(wanted + 1, min(wanted + _TRIES, 65535) + 1):
        if not port_is_taken(host, port):
            return port
    return wanted
