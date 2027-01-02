# RJ beach photo locations

Image-quality gate for place labels on RJ Brideau photos.

The map lives in `tools/rj-beach-photo-locations.json`. CI runs `node tools/check-rj-beach-locations.mjs` and `node --test tools/test-rj-beach-locations.mjs`.

## Rule

If a photo has a recorded town, a card title or image alt that names a different town fails the build.

If the recorded location is `unknown`, the gate does not invent a town. A later owner note can replace `unknown` with a town. Until then, do not label that photo with a guessed beach.

## Recorded locations

| Photo | Location | Why |
|---|---|---|
| `water-tower` | Wrightsville Beach | VERIFIED. The tank reads WRIGHTSVILLE BEACH N.C. RJ confirmed it. |
| `dune-path`, `dune-path-desktop`, `dune-path-og` | unknown | UNKNOWN. No town name in the frame or the current alt. |
| `fog-pier` | unknown | UNKNOWN. No town name in the frame or the current alt. |
| `pier-surf` | unknown | UNKNOWN. No town name in the frame or the current alt. |
| `pelicans` | unknown | UNKNOWN. No town name in the frame or the current alt. |
| `lifeguard-wide`, `lifeguard-tall` | unknown | UNKNOWN. Stand 12 is visible. The number alone does not confirm the town. |

## What the gate reads

For each HTML page, the gate finds images whose `src` or `srcset` points at `/img/hero/rj-beach/<photo>-`. It then reads:

1. the image `alt`
2. the card title, taken from the nearest `<b>` inside the same link, or the link text if there is no `<b>`

Town names checked: Wrightsville Beach, Carolina Beach, Kure Beach, and Wilmington.
