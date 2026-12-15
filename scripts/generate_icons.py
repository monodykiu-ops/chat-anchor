#!/usr/bin/env python3
"""
Zero-dependency PNG icon generator for ChatAnchor (16x16, 32x32, 48x48, 128x128).
Renders an indigo-violet rounded square with a crisp white & gold conversation timeline motif.
"""
import os
import struct
import zlib


def write_rgba_png(filepath: str, width: int, height: int, rgba_bytes: bytes) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw_rows = bytearray()
    stride = width * 4
    for y in range(height):
        raw_rows.append(0)
        raw_rows.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    compressed = zlib.compress(bytes(raw_rows), level=9)
    png_data = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", compressed)
        + chunk(b"IEND", b"")
    )
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, "wb") as f:
        f.write(png_data)


def inside_rounded_rect(nx: float, ny: float, x0: float, y0: float, x1: float, y1: float, r: float) -> bool:
    if nx < x0 or nx > x1 or ny < y0 or ny > y1:
        return False
    cx = min(max(nx, x0 + r), x1 - r)
    cy = min(max(ny, y0 + r), y1 - r)
    return (nx - cx) ** 2 + (ny - cy) ** 2 <= r * r


def inside_circle(nx: float, ny: float, cx: float, cy: float, r: float) -> bool:
    return (nx - cx) ** 2 + (ny - cy) ** 2 <= r * r


def sample_color(nx: float, ny: float):
    if not inside_rounded_rect(nx, ny, 0.05, 0.05, 0.95, 0.95, 0.22):
        return (0, 0, 0, 0)

    # Indigo gradient (#6366f1 -> #3730a3)
    t = (nx + ny) * 0.5
    bg_r = int(99 * (1 - t) + 55 * t)
    bg_g = int(102 * (1 - t) + 48 * t)
    bg_b = int(241 * (1 - t) + 163 * t)

    # Timeline nodes (left circles)
    if inside_circle(nx, ny, 0.29, 0.30, 0.058):
        return (255, 255, 255, 255)
    if inside_circle(nx, ny, 0.29, 0.50, 0.060):
        return (251, 191, 36, 255)  # Gold starred turn node
    if inside_circle(nx, ny, 0.29, 0.70, 0.058):
        return (255, 255, 255, 255)

    # Left vertical spine
    if inside_rounded_rect(nx, ny, 0.262, 0.22, 0.318, 0.78, 0.028):
        return (199, 210, 254, 215)

    # Right outline horizontal bars
    if inside_rounded_rect(nx, ny, 0.41, 0.26, 0.76, 0.34, 0.04):
        return (255, 255, 255, 255)
    if inside_rounded_rect(nx, ny, 0.41, 0.46, 0.70, 0.54, 0.04):
        return (253, 230, 138, 255)  # Highlighted gold bar
    if inside_rounded_rect(nx, ny, 0.41, 0.66, 0.74, 0.74, 0.04):
        return (224, 231, 255, 245)

    return (bg_r, bg_g, bg_b, 255)


def render_icon(size: int) -> bytes:
    ss = 4
    buf = bytearray(size * size * 4)
    idx = 0
    for y in range(size):
        for x in range(size):
            acc_r = acc_g = acc_b = acc_a = 0
            for sy in range(ss):
                ny = (y + (sy + 0.5) / ss) / size
                for sx in range(ss):
                    nx = (x + (sx + 0.5) / ss) / size
                    r, g, b, a = sample_color(nx, ny)
                    acc_r += r * a
                    acc_g += g * a
                    acc_b += b * a
                    acc_a += a
            samples = ss * ss
            out_a = acc_a // samples
            if out_a > 0:
                out_r = min(255, acc_r // acc_a)
                out_g = min(255, acc_g // acc_a)
                out_b = min(255, acc_b // acc_a)
            else:
                out_r = out_g = out_b = 0
            buf[idx] = out_r
            buf[idx + 1] = out_g
            buf[idx + 2] = out_b
            buf[idx + 3] = out_a
            idx += 4
    return bytes(buf)


def main() -> None:
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons_dir = os.path.join(root_dir, "icons")
    for sz in (16, 32, 48, 128):
        out_path = os.path.join(icons_dir, f"icon{sz}.png")
        rgba = render_icon(sz)
        write_rgba_png(out_path, sz, sz, rgba)
        print(f"Generated {out_path} ({len(rgba)} raw bytes)")


if __name__ == "__main__":
    main()
