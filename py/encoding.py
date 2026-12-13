"""Encoding helpers: time parsing, color normalization, and packed streams."""

import base64


def hms_to_sec(hms: str) -> int:
    """Convert an HH:MM:SS GTFS time string to seconds since midnight."""
    h, m, s = hms.split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def norm_hex(s: str) -> str:
    """Normalize a route color to '#RRGGBB', defaulting to TriMet blue."""
    s = (s or "").strip()
    if not s:
        return "#084C8D"
    if s.startswith("#"):
        return "#" + s[1:].upper()
    return "#" + s.upper()


def zigzag_encode(n: int) -> int:
    return (n << 1) ^ (n >> 31)


def varint_encode(n: int) -> bytes:
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if n:
            out.append(b | 0x80)
        else:
            out.append(b)
            break
    return bytes(out)


def pack_stream(int_values) -> bytes:
    """Delta-encode then zigzag+varint-encode a stream of integers."""
    out = bytearray()
    prev = 0
    for v in int_values:
        delta = v - prev
        prev = v
        out.extend(varint_encode(zigzag_encode(delta)))
    return bytes(out)


def b64_stream(int_values) -> str:
    return base64.b64encode(pack_stream(int_values)).decode("ascii")