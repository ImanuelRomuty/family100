#!/usr/bin/env python3
"""Generate simple Broadcast Ink PWA icons without third-party image libraries."""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INK = (14, 14, 15)
PAPER = (243, 240, 232)
LINE = (44, 46, 50)
SIGNAL = (227, 160, 8)


def write_png(path: Path, size: int, pixels: list[tuple[int, int, int]]) -> None:
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            raw.extend(pixels[y * size + x])
    compressed = zlib.compress(bytes(raw), 9)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b""))


def draw_mark(size: int, inset_ratio: float = 0.0) -> list[tuple[int, int, int]]:
    pixels = [INK] * (size * size)
    inset = int(size * inset_ratio)
    board = size - inset * 2
    left = inset + int(board * 0.11)
    top = inset + int(board * 0.11)
    right = size - inset - int(board * 0.11)
    bottom = size - inset - int(board * 0.11)
    stroke = max(2, size // 32)

    def set_px(x: int, y: int, color: tuple[int, int, int]) -> None:
        if 0 <= x < size and 0 <= y < size:
            pixels[y * size + x] = color

    def fill_rect(x0: int, y0: int, x1: int, y1: int, color: tuple[int, int, int]) -> None:
        for y in range(y0, y1):
            for x in range(x0, x1):
                set_px(x, y, color)

    for i in range(stroke):
        fill_rect(left, top + i, right, top + i + 1, PAPER)
        fill_rect(left, bottom - i - 1, right, bottom - i, PAPER)
        fill_rect(left + i, top, left + i + 1, bottom, PAPER)
        fill_rect(right - i - 1, top, right - i, bottom, PAPER)

    mid_x = (left + right) // 2
    mid_y = (top + bottom) // 2
    fill_rect(mid_x, top, mid_x + max(1, stroke // 2), bottom, LINE)
    fill_rect(left, mid_y, right, mid_y + max(1, stroke // 2), LINE)
    fill_rect(left + stroke * 2, top + stroke * 2, left + stroke * 2 + size // 10, top + stroke * 2 + size // 22, SIGNAL)

    # Block numerals for "100"
    digit_h = int((bottom - top) * 0.34)
    digit_w = int((right - left) * 0.16)
    gap = int(digit_w * 0.28)
    total_w = digit_w * 3 + gap * 2
    start_x = (size - total_w) // 2
    start_y = (size - digit_h) // 2 + size // 40
    thick = max(2, digit_w // 5)

    def draw_one(x: int) -> None:
        fill_rect(x + digit_w // 2 - thick // 2, start_y, x + digit_w // 2 + thick // 2 + 1, start_y + digit_h, PAPER)
        fill_rect(x + digit_w // 2 - thick, start_y, x + digit_w // 2 + thick, start_y + thick, PAPER)

    def draw_zero(x: int) -> None:
        fill_rect(x, start_y, x + digit_w, start_y + thick, PAPER)
        fill_rect(x, start_y + digit_h - thick, x + digit_w, start_y + digit_h, PAPER)
        fill_rect(x, start_y, x + thick, start_y + digit_h, PAPER)
        fill_rect(x + digit_w - thick, start_y, x + digit_w, start_y + digit_h, PAPER)

    draw_one(start_x)
    draw_zero(start_x + digit_w + gap)
    draw_zero(start_x + (digit_w + gap) * 2)
    return pixels


def main() -> None:
    icons = ROOT / "public" / "icons"
    icons.mkdir(parents=True, exist_ok=True)
    write_png(icons / "icon-192.png", 192, draw_mark(192))
    write_png(icons / "icon-512.png", 512, draw_mark(512))
    write_png(icons / "maskable-512.png", 512, draw_mark(512, inset_ratio=0.12))
    write_png(icons / "apple-touch-icon.png", 180, draw_mark(180))
    write_png(ROOT / "src" / "app" / "favicon.png", 32, draw_mark(32))


if __name__ == "__main__":
    main()
