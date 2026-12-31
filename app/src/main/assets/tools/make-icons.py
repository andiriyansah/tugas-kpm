"""Generate PWA icons for TUGAS KPM without external dependencies."""
import struct
import zlib
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
os.makedirs(OUT, exist_ok=True)

TOP = (23, 107, 58)
BOTTOM = (67, 160, 71)


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def rounded_alpha(x, y, size, radius):
    """Return coverage 0..1 for a rounded square."""
    r = radius
    cx = min(max(x, r), size - r)
    cy = min(max(y, r), size - r)
    if x >= r and x <= size - r:
        cy = y
        return 1.0
    if y >= r and y <= size - r:
        cx = x
        return 1.0
    dx = x - cx
    dy = y - cy
    dist = (dx * dx + dy * dy) ** 0.5
    return 1.0 if dist <= r else 0.0


def capsule(x, y, cx, cy_top, cy_bottom, half_width):
    if y < cy_top or y > cy_bottom:
        return 0.0
    dx = abs(x - cx)
    if dx > half_width:
        return 0.0
    return 1.0


def circle(x, y, cx, cy, r):
    dx = x - cx
    dy = y - cy
    return 1.0 if dx * dx + dy * dy <= r * r else 0.0


def render(size, scale=1.0, supersample=3):
    radius = size * 0.22
    total = size * supersample
    white = (255, 255, 255)
    acc_rows = []
    for py in range(size):
        row = bytearray()
        for px in range(size):
            r_acc = g_acc = b_acc = 0
            for sy in range(supersample):
                for sx in range(supersample):
                    x = px + (sx + 0.5) / supersample
                    y = py + (sy + 0.5) / supersample
                    bg_a = rounded_alpha(x, y, size, radius)
                    if bg_a <= 0:
                        continue
                    t = y / size
                    base = lerp(TOP, BOTTOM, t)
                    # glyph geometry in unit space
                    u = (x - size / 2) / (size * scale)
                    v = (y - size / 2) / (size * scale)
                    glyph = 0.0
                    # head
                    glyph = max(glyph, circle(u, v, 0.0, -0.20, 0.135))
                    # body capsule
                    glyph = max(glyph, capsule(u, v, 0.0, -0.02, 0.26, 0.175))
                    color = white if glyph > 0 else base
                    r_acc += color[0]
                    g_acc += color[1]
                    b_acc += color[2]
            n = supersample * supersample
            row += bytes((round(r_acc / n), round(g_acc / n), round(b_acc / n), 255))
        acc_rows.append(bytes(row))
    raw = b"".join(b"\x00" + r for r in acc_rows)
    compressed = zlib.compress(raw, 9)

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", compressed)
            + chunk(b"IEND", b""))


for name, size, scale in [
    ("icon-192.png", 192, 1.0),
    ("icon-512.png", 512, 1.0),
    ("icon-maskable-512.png", 512, 0.72),
    ("apple-touch-icon.png", 180, 1.0),
]:
    data = render(size, scale)
    with open(os.path.join(OUT, name), "wb") as handle:
        handle.write(data)
    print(name, size, len(data))
