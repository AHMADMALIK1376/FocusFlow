"""Makes the launcher icons, one for each ready-made colour. Run it after adding a palette to
frontend/src/design/theme/palettes.js:  python3 mobile/modules/app-icon/make-icons.py   (needs Pillow)

From Android 8 an icon is a colour with the mark on top, which the phone cuts to its own shape. Android 7 gets a picture.
icons.json is the list; the coral icon is first and is the app's normal one. A name is never taken out of it.
"""
import json
import re
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
RES = HERE / "android" / "src" / "main" / "res"
ASSETS = HERE.parent.parent / "assets"
SOURCE = HERE.parent.parent.parent / "frontend" / "src" / "design" / "theme" / "palettes.js"

palettes = re.findall(r"^  p\('([a-z-]+)', '[^']+', '\w+', '#\w{6}', '(#\w{6})'", SOURCE.read_text(), re.M)
mark = Image.open(ASSETS / "android-icon-foreground.png").convert("RGBA")
ids, colours = ["coral_cream"], []
for name, brand in palettes:
    key = name.replace("-", "_")
    ids.append(key)
    colours.append(f'  <color name="app_icon_{key}">{brand}</color>')
    (RES / "mipmap-anydpi-v26" / f"app_icon_{key}.xml").write_text(
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        f'  <background android:drawable="@color/app_icon_{key}" />\n'
        '  <foreground android:drawable="@mipmap/app_icon_mark" />\n'
        '  <monochrome android:drawable="@mipmap/app_icon_mono" />\n</adaptive-icon>\n')
    # The middle 72 of the 108 units is what a phone shows.
    big = Image.new("RGBA", mark.size, brand)
    big.alpha_composite(mark)
    edge = mark.width // 6
    big = big.crop((edge, edge, mark.width - edge, mark.width - edge)).resize((576, 576), Image.LANCZOS)
    cut = Image.new("L", big.size, 0)
    ImageDraw.Draw(cut).rounded_rectangle([12, 12, 563, 563], radius=130, fill=255)
    big.putalpha(cut)
    big.resize((144, 144), Image.LANCZOS).save(RES / "mipmap-xxhdpi" / f"app_icon_{key}.webp", quality=90)
mark.resize((324, 324), Image.LANCZOS).save(RES / "mipmap-xxhdpi" / "app_icon_mark.webp", lossless=True)
Image.open(ASSETS / "android-icon-monochrome.png").convert("RGBA").resize((324, 324), Image.LANCZOS).save(RES / "mipmap-xxhdpi" / "app_icon_mono.webp", lossless=True)
(RES / "values" / "app_icon_colours.xml").write_text("<resources>\n" + "\n".join(colours) + "\n</resources>\n")
(HERE / "icons.json").write_text(json.dumps(ids, indent=2) + "\n")
print(f"{len(ids)} icons")
