"""Builds every app icon and launch image from the design lead's 1024 px masters.

Masters live in mobile/design/icon/ (from the design handoff, spec section 12).
Run from mobile/:  python3 scripts/make-icons.py   (needs Pillow)
Outputs are committed, so builds never need Python.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import json

M = Path('design/icon')
NAVY = (14, 31, 51)
light = Image.open(M / 'app-icon-1024.png').convert('RGB')
dark = Image.open(M / 'app-icon-dark-1024.png').convert('RGBA')
tinted = Image.open(M / 'app-icon-tinted-1024.png').convert('RGB')
fg = Image.open(M / 'android-adaptive-foreground-1024.png').convert('RGBA')
mono = Image.open(M / 'android-monochrome-1024.png').convert('RGBA')

def save(im, path, size=None):
    path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    if size: im = im.resize((size, size), Image.LANCZOS)
    im.save(path, optimize=True)

def round_icon(im, size):
    im = im.convert('RGBA').resize((size, size), Image.LANCZOS)
    big = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(big).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), big.resize((size, size), Image.LANCZOS))
    return out

# iOS: one 1024 icon per appearance (light, dark, tinted).
ios = Path('ios/App/App/Assets.xcassets/AppIcon.appiconset')
for old in ios.glob('*.png'): old.unlink()
save(light, ios / 'AppIcon-1024.png')
save(dark, ios / 'AppIcon-Dark-1024.png')
save(tinted, ios / 'AppIcon-Tinted-1024.png')
base = {'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}
(ios / 'Contents.json').write_text(json.dumps({'images': [
    {**base, 'filename': 'AppIcon-1024.png'},
    {**base, 'filename': 'AppIcon-Dark-1024.png', 'appearances': [{'appearance': 'luminosity', 'value': 'dark'}]},
    {**base, 'filename': 'AppIcon-Tinted-1024.png', 'appearances': [{'appearance': 'luminosity', 'value': 'tinted'}]},
], 'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')

# Apple Watch: one 1024 icon; watchOS draws the circle.
watch = Path('ios/App/ShoreListWatch/Assets.xcassets')
save(light, watch / 'AppIcon.appiconset/AppIcon-1024.png')
(watch / 'Contents.json').write_text(json.dumps({'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')
(watch / 'AppIcon.appiconset/Contents.json').write_text(json.dumps({'images': [
    {'filename': 'AppIcon-1024.png', 'idiom': 'universal', 'platform': 'watchos', 'size': '1024x1024'}
], 'info': {'author': 'xcode', 'version': 1}}, indent=2) + '\n')

# Launch image: Navy ground, the mark centered. iOS fills the screen from a square
# image, so its mark is drawn smaller to land near the same size on a phone.
def launch(w, h, share=0.22):
    im = Image.new('RGB', (w, h), NAVY)
    s = round(min(w, h) * share)
    im.paste(dark.resize((s, s), Image.LANCZOS), ((w - s) // 2, (h - s) // 2), dark.resize((s, s), Image.LANCZOS))
    return im
spl = Path('ios/App/App/Assets.xcassets/Splash.imageset')
for f in spl.glob('*.png'): launch(2732, 2732, 0.1).save(f, optimize=True)

# Android launcher: adaptive layers per density, plus legacy square and round.
res = Path('android/app/src/main/res')
dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for d, k in dens.items():
    save(fg, res / f'mipmap-{d}/ic_launcher_foreground.png', round(108 * k))
    save(mono, res / f'mipmap-{d}/ic_launcher_monochrome.png', round(108 * k))
    save(light, res / f'mipmap-{d}/ic_launcher.png', round(48 * k))
    round_icon(light, round(48 * k)).save(res / f'mipmap-{d}/ic_launcher_round.png', optimize=True)
for f in res.glob('drawable*/splash.png'):
    w, h = Image.open(f).size
    launch(w, h).save(f, optimize=True)

# Wear OS: round launcher icon.
wres = Path('android/wear/src/main/res')
for d, k in dens.items():
    p = wres / f'mipmap-{d}/ic_launcher.png'; p.parent.mkdir(parents=True, exist_ok=True)
    round_icon(light, round(48 * k)).save(p, optimize=True)
print('icons built')
