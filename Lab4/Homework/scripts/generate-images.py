"""Generates the illustration images used by HW1 (gallery photos) and HW2 (profile avatars).

All images are drawn here (no stock photos, no network) and saved as WebP at the exact sizes
the apps declare in width/height, so the browser never has to resize or reflow.

Run from Lab4/Homework:  python scripts/generate-images.py
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
GALLERY_OUT = ROOT / "hw1-photo-gallery" / "public" / "photos"
AVATAR_OUT = ROOT / "hw2-swipe-deck" / "client" / "public" / "avatars"


def font(size):
    for name in ("segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def gradient(w, h, top, bottom):
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img


def landscape(w, h, rnd, palette):
    sky_top, sky_bottom, sun, layers = palette
    img = gradient(w, h, sky_top, sky_bottom)
    d = ImageDraw.Draw(img)
    r = h * 0.12
    cx, cy = w * rnd.uniform(0.2, 0.8), h * rnd.uniform(0.22, 0.38)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=sun)
    for i, color in enumerate(layers):
        base = h * (0.45 + i * 0.15)
        pts = [(0, h)]
        for x in range(0, w + 40, 40):
            y = base + math.sin(x / w * math.pi * rnd.uniform(1.5, 3.5) + i) * h * 0.06 + rnd.uniform(-8, 8)
            pts.append((x, y))
        pts.append((w, h))
        d.polygon(pts, fill=color)
    return img


def architecture(w, h, rnd, palette):
    sky_top, sky_bottom, wall, window = palette
    img = gradient(w, h, sky_top, sky_bottom)
    d = ImageDraw.Draw(img)
    x = 0
    while x < w:
        bw = rnd.randint(int(w * 0.08), int(w * 0.18))
        bh = rnd.randint(int(h * 0.35), int(h * 0.85))
        shade = tuple(max(0, c - rnd.randint(0, 30)) for c in wall)
        d.rectangle([x, h - bh, x + bw, h], fill=shade)
        for wy in range(h - bh + 14, h - 14, 22):
            for wx in range(x + 8, x + bw - 12, 16):
                if rnd.random() > 0.35:
                    d.rectangle([wx, wy, wx + 7, wy + 10], fill=window)
        x += bw + rnd.randint(2, 10)
    return img


def evidence(w, h, rnd, palette, label):
    bg, paper, ink, accent = palette
    img = Image.new("RGB", (w, h), bg)
    d = ImageDraw.Draw(img)
    # Evidence card on a table with a soft shadow.
    shadow = Image.new("L", (w, h), 0)
    ImageDraw.Draw(shadow).rectangle([w * 0.16, h * 0.16, w * 0.86, h * 0.88], fill=150)
    img.paste((0, 0, 0), mask=shadow.filter(ImageFilter.GaussianBlur(14)))
    d.rectangle([w * 0.13, h * 0.12, w * 0.83, h * 0.84], fill=paper)
    for i in range(6):
        y = h * (0.42 + i * 0.065)
        d.rectangle([w * 0.18, y, w * rnd.uniform(0.5, 0.78), y + h * 0.018], fill=ink)
    # Fingerprint-like rings.
    cx, cy = w * 0.66, h * 0.28
    for i in range(1, 9):
        rr = i * h * 0.014
        d.arc([cx - rr, cy - rr * 1.25, cx + rr, cy + rr * 1.25], 200, 520, fill=accent, width=2)
    d.text((w * 0.18, h * 0.2), label, font=font(int(h * 0.07)), fill=ink)
    d.rectangle([w * 0.18, h * 0.31, w * 0.42, h * 0.335], fill=accent)
    return img


PHOTOS = [
    ("p1", "evidence", "EXHIBIT A-1"),
    ("p2", "landscape", None),
    ("p3", "architecture", None),
    ("p4", "evidence", "EXHIBIT A-2"),
    ("p5", "landscape", None),
    ("p6", "architecture", None),
    ("p7", "evidence", "EXHIBIT B-1"),
    ("p8", "landscape", None),
    ("p9", "architecture", None),
    ("p10", "evidence", "EXHIBIT B-2"),
    ("p11", "landscape", None),
    ("p12", "architecture", None),
]

LANDSCAPE_PALETTES = [
    ((255, 183, 120), (255, 226, 196), (255, 244, 214), [(122, 92, 150), (84, 62, 118), (44, 34, 74)]),
    ((120, 180, 230), (210, 235, 250), (255, 250, 220), [(96, 150, 110), (60, 112, 80), (32, 72, 52)]),
    ((40, 50, 100), (120, 90, 150), (250, 220, 180), [(70, 60, 110), (45, 40, 80), (20, 20, 45)]),
    ((250, 140, 100), (250, 210, 150), (255, 240, 200), [(170, 90, 80), (120, 60, 60), (70, 35, 40)]),
]
ARCH_PALETTES = [
    ((30, 40, 70), (90, 110, 160), (40, 48, 70), (250, 210, 120)),
    ((140, 190, 230), (230, 240, 250), (90, 100, 120), (200, 225, 245)),
    ((60, 30, 70), (230, 120, 110), (50, 40, 60), (255, 200, 140)),
    ((20, 25, 35), (60, 70, 90), (35, 38, 48), (130, 220, 255)),
]
EVIDENCE_PALETTES = [
    ((70, 52, 40), (244, 236, 220), (60, 60, 70), (180, 40, 40)),
    ((40, 55, 70), (236, 240, 244), (40, 50, 65), (30, 100, 200)),
    ((55, 60, 50), (245, 240, 225), (55, 55, 55), (200, 120, 20)),
    ((60, 40, 55), (240, 235, 240), (50, 40, 60), (120, 60, 170)),
]


def make_photo(pid, category, label, index):
    rnd = random.Random(pid)
    w, h = 1200, 900
    if category == "landscape":
        img = landscape(w, h, rnd, LANDSCAPE_PALETTES[index % 4])
    elif category == "architecture":
        img = architecture(w, h, rnd, ARCH_PALETTES[index % 4])
    else:
        img = evidence(w, h, rnd, EVIDENCE_PALETTES[index % 4], label)
    for width in (480, 960):
        img.resize((width, width * 3 // 4), Image.LANCZOS).save(
            GALLERY_OUT / f"{pid}-{width}.webp", "WEBP", quality=72, method=6
        )


PROFILES = [
    ("minh-anh", (236, 72, 153), (251, 191, 36)),
    ("quoc-bao", (59, 130, 246), (16, 185, 129)),
    ("thu-trang", (168, 85, 247), (236, 72, 153)),
    ("gia-huy", (14, 165, 233), (99, 102, 241)),
    ("ngoc-han", (244, 63, 94), (249, 115, 22)),
    ("duc-thinh", (34, 197, 94), (6, 182, 212)),
    ("khanh-linh", (217, 70, 239), (59, 130, 246)),
    ("tuan-kiet", (234, 179, 8), (239, 68, 68)),
    ("bao-ngoc", (20, 184, 166), (132, 204, 22)),
    ("hoang-nam", (99, 102, 241), (14, 165, 233)),
]


def make_avatar(slug, c1, c2):
    w, h = 480, 600
    img = gradient(w, h, c1, c2)
    d = ImageDraw.Draw(img)
    initials = "".join(part[0].upper() for part in slug.split("-"))
    # Simple bust silhouette + initials.
    d.ellipse([w * 0.3, h * 0.18, w * 0.7, h * 0.5], fill=(255, 255, 255))
    d.pieslice([w * 0.12, h * 0.55, w * 0.88, h * 1.25], 180, 360, fill=(255, 255, 255))
    f = font(84)
    bbox = d.textbbox((0, 0), initials, font=f)
    d.text(((w - (bbox[2] - bbox[0])) / 2, h * 0.34 - (bbox[3] - bbox[1]) / 2 - bbox[1]), initials, font=f, fill=tuple(int(c * 0.55) for c in c1))
    img.save(AVATAR_OUT / f"{slug}.webp", "WEBP", quality=74, method=6)


if __name__ == "__main__":
    GALLERY_OUT.mkdir(parents=True, exist_ok=True)
    AVATAR_OUT.mkdir(parents=True, exist_ok=True)
    for i, (pid, category, label) in enumerate(PHOTOS):
        make_photo(pid, category, label, i // 3)
    for slug, c1, c2 in PROFILES:
        make_avatar(slug, c1, c2)
    print("photos:", len(list(GALLERY_OUT.glob("*.webp"))), "avatars:", len(list(AVATAR_OUT.glob("*.webp"))))
