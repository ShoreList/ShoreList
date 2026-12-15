"""Frame raw simulator screenshots for the App Store: navy field, a Caslon headline,
a DM Sans line under it, and the screen with rounded corners and a soft shadow.
Output keeps the exact pixel size Apple asks for.

usage: python3 frame-store-shots.py <raw dir> <out dir> <fonts dir>
"""
import io
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

NAVY = (14, 31, 51)
SAIL = (244, 241, 234)
AQUA = (133, 206, 209)

# Shot key -> (headline, line under it). Keys match the raw file names.
CAPTIONS = {
    "01_today": ("Today on the coast", "Sunrise, sunset and what is on in Wilmington"),
    "02_ask": ("Just ask", "Answered from real local listings, never made up"),
    "03_book": ("Book a local tour", "Pick a day and time, then pay securely"),
    "04_booked": ("You're all set", "Your meeting spot, time and receipt"),
    "05_explore": ("Every corner of the coast", "Landmarks, beaches, events and the shop"),
    "06_today-dark": ("Made for the evening too", "A calm dark mode that follows your phone"),
}


def font(path, size):
    tt = TTFont(path)
    tt.flavor = None
    buf = io.BytesIO()
    tt.save(buf)
    buf.seek(0)
    return ImageFont.truetype(buf, size)


def wrap(draw, text, fnt, width):
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=fnt) <= width or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    lines.append(line)
    return lines


def frame(src, dst, head, sub, fonts):
    shot = Image.open(src).convert("RGB")
    W, H = shot.size
    canvas = Image.new("RGB", (W, H), NAVY)
    # A faint aqua glow at the top, like light on water.
    glow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(glow).ellipse((-W * 0.3, -H * 0.35, W * 1.3, H * 0.3), fill=38)
    glow = glow.filter(ImageFilter.GaussianBlur(W * 0.12))
    canvas.paste(Image.new("RGB", (W, H), AQUA), (0, 0), glow)

    d = ImageDraw.Draw(canvas)
    hf = font(fonts / "libre-caslon-display-400-latin.woff2", round(H * 0.036))
    sf = font(fonts / "dm-sans-400-latin.woff2", round(H * 0.0165))
    y = round(H * 0.06)
    for line in wrap(d, head, hf, W * 0.86):
        d.text((W / 2, y), line, font=hf, fill=SAIL, anchor="ma")
        y += round(H * 0.044)
    y += round(H * 0.008)
    for line in wrap(d, sub, sf, W * 0.80):
        d.text((W / 2, y), line, font=sf, fill=AQUA, anchor="ma")
        y += round(H * 0.024)

    scale = 0.76
    sw, sh = round(W * scale), round(H * scale)
    top = max(y + round(H * 0.03), H - sh - round(H * 0.035))
    small = shot.resize((sw, sh), Image.LANCZOS)
    radius = round(sw * 0.075)
    mask = Image.new("L", (sw, sh), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, sw - 1, sh - 1), radius, fill=255)
    left = (W - sw) // 2
    shadow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(shadow).rounded_rectangle((left, top + H * 0.01, left + sw, top + sh + H * 0.01), radius, fill=150)
    shadow = shadow.filter(ImageFilter.GaussianBlur(W * 0.025))
    canvas.paste(Image.new("RGB", (W, H), (4, 10, 18)), (0, 0), shadow)
    canvas.paste(small, (left, top), mask)
    ImageDraw.Draw(canvas).rounded_rectangle((left, top, left + sw - 1, top + sh - 1), radius, outline=(70, 92, 115), width=max(2, W // 600))
    canvas.save(dst, "PNG")


def main():
    raw, out, fonts = (Path(p) for p in sys.argv[1:4])
    out.mkdir(parents=True, exist_ok=True)
    n = 0
    for src in sorted(raw.glob("*.png")):
        key = src.stem.split("_", 1)[1]
        if key not in CAPTIONS:
            continue
        frame(src, out / src.name, *CAPTIONS[key], fonts)
        n += 1
    print(f"framed {n} screenshots")


if __name__ == "__main__":
    main()
