"""Shapes the server paints in a student's own colours (backend/services/brandArt.js): the app icon and the banner of
each pop-up reminder. Only the shapes are stored, never a colour: each channel of a picture is one shape.

Writes backend/assets/brand/:
  icon-192.png, icon-512.png, maskable-512.png   red: the mark, green: its lit edge, blue: its shaded edge
  blobs.png   red and green: the two soft blobs, blue: the tile's shadow
  tile.png    red: the tile, green: its lit edge, blue: its shaded edge
  <kind>.png  red: the icon, green: the title, blue: the word FocusFlow

The normal coral pictures are not made here: they stay the files of make-logo.py and make-notify-art.py.

Usage:  python3 frontend/scripts/make-brand-masks.py   (needs Pillow and numpy; run again when a kind is added)
"""
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / "backend" / "assets" / "brand"
ICONS = ROOT / "backend" / "assets" / "icons"
FONT = ROOT / "mobile" / "modules" / "alarm" / "android" / "src" / "main" / "res" / "font" / "fredoka_bold.ttf"

spec = importlib.util.spec_from_file_location("make_logo", HERE / "make-logo.py")
logo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(logo)

W, H, TILE = 720, 360, 250
TILE_AT = (40, (H - TILE) // 2 + 6)
KINDS = {  # kind: (icon, title), as in make-notify-art.py
    "class": ("graduation-cap", "Class time"),
    "attendance": ("user-check", "Did you attend?"),
    "exam": ("calendar-clock", "Exam ahead"),
    "submit": ("send", "Hand-in check"),
    "quiz": ("award", "Marks time"),
    "routine": ("clock", "Your routine"),
    "digest": ("sun", "Your day"),
    "report": ("chart-column", "Attendance"),
    "test": ("bell", "It works!"),
}


def save(name, *channels):
    Image.merge("RGB", [c if isinstance(c, Image.Image) else Image.fromarray((np.clip(c, 0, 1) * 255).round().astype(np.uint8)) for c in channels]).save(OUT / f"{name}.png", optimize=True)


def edges(alpha):
    """The lit and the shaded edge of a shape, as clay() in make-logo.py draws them."""
    size, a = alpha.width, np.asarray(alpha, dtype=np.float32) / 255
    k = max(1, round(size * 0.014))
    return a, logo.blur(np.clip(a - logo.shift(a, k, k), 0, 1), size * 0.008) * a, logo.blur(np.clip(a - logo.shift(a, -k, -k), 0, 1), size * 0.010) * a


def blank():
    return Image.new("L", (W, H), 0)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    mark = logo.mark_alpha(Image.open(HERE.parent / "public" / "logos" / "focusflowlogo.png"))
    for name, size, pad in (("icon-192", 192, 0.2), ("icon-512", 512, 0.2), ("maskable-512", 512, 0.27)):
        save(name, *edges(logo.place(mark, size, pad)))

    def blob(box):
        img = blank()
        ImageDraw.Draw(img).ellipse(box, fill=255)
        return img.filter(ImageFilter.GaussianBlur(46))

    shape, pad = Image.new("L", (TILE, TILE), 0), int(TILE * 0.08)
    ImageDraw.Draw(shape).rounded_rectangle([pad, pad, TILE - pad, TILE - pad], radius=int(TILE * 0.3), fill=255)
    a, light, shade = edges(shape)

    def at_tile(x):
        img = blank()
        img.paste(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)), TILE_AT)
        return img

    drop = logo.blur(logo.shift(a, 0, round(TILE * 0.02)), TILE * 0.018) * 0.38
    save("blobs", blob([W * 0.55, -H * 0.55, W * 1.25, H * 0.75]), blob([-W * 0.18, H * 0.55, W * 0.32, H * 1.5]), at_tile(drop))
    save("tile", at_tile(a), at_tile(light), at_tile(shade))

    for kind, (icon, title) in KINDS.items():
        pic, words, name = blank(), blank(), blank()
        glyph = Image.open(ICONS / f"{icon}-white.png").getchannel("A").resize((112, 112), Image.LANCZOS)
        pic.paste(glyph, (TILE_AT[0] + (TILE - 112) // 2, TILE_AT[1] + (TILE - 112) // 2 - 2))
        ImageDraw.Draw(words).text((316, H // 2 - 8), title, font=ImageFont.truetype(str(FONT), 54 if len(title) <= 12 else 46), fill=255, anchor="ls")
        ImageDraw.Draw(name).text((318, H // 2 + 44), "FocusFlow", font=ImageFont.truetype(str(FONT), 31), fill=255, anchor="ls")
        save(kind, pic, words, name)


if __name__ == "__main__":
    main()
