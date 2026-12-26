"""Redraws the icon, a photon that arrives as a wave and is stored as a row of atoms: docs/icon.svg, the PNGs and the Android launcher layers.
Needs: pip install resvg-py     Run from the repository root: python tools/make_art.py     (The avatar is in make_avatar.py.)"""
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT, RES = os.path.join(ROOT, "docs"), os.path.join(ROOT, "android", "app", "src", "main", "res", "drawable")
INK, BG, CYAN, ROSE, GOLD, LIME = "#141033", "#2A2266", "#6FE3FF", "#FF7AC6", "#FFD166", "#8DF28D"


def wave():
    """The wave packet, from the left edge to the middle of the tile."""
    pts = []
    for k in range(91):
        t = k / 90
        x = 24 + 36 * t
        y = 54 - 17 * math.exp(-((t - 0.55) / 0.27) ** 2) * math.sin(2 * math.pi * 3 * t)
        pts.append(f"{x:.2f},{y:.2f}")
    return "M" + "L".join(pts)


LINES = [(wave(), CYAN)]
DOTS = [(66, 54, 5.6, ROSE), (76.5, 46, 4.4, GOLD), (77, 62, 4.4, LIME), (86, 54, 3.4, ROSE)]


def layers(mono=False):
    if mono:
        return [(d, "#FFFFFF", 5) for d, _ in LINES], [(x, y, r, "#FFFFFF") for x, y, r, _ in DOTS]
    return [(d, INK, 10) for d, _ in LINES] + [(d, c, 5) for d, c in LINES], [(x, y, r + 2.4, INK) for x, y, r, _ in DOTS] + DOTS


def svg(rounded=True, zoom=1.3):
    s, c = layers()
    body = "".join(f'<path d="{d}" fill="none" stroke="{k}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>' for d, k, w in s) + "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{k}"/>' for x, y, r, k in c)
    rings = "".join(f'<circle cx="70" cy="54" r="{r}" fill="none" stroke="#3B3185" stroke-width="6"/>' for r in range(26, 120, 18))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><defs><clipPath id="c"><rect width="108" height="108" rx="{24 if rounded else 0}"/></clipPath></defs>'
            f'<g clip-path="url(#c)"><rect width="108" height="108" fill="{BG}"/>{rings}<g transform="translate(54 54) scale({zoom}) translate(-56 -54)">{body}</g></g></svg>')


def vector(mono=False):
    s, c = layers(mono)
    o = ['<?xml version="1.0" encoding="utf-8"?>', '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">']
    o += [f'  <path android:strokeColor="{k}" android:strokeWidth="{w}" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="{d}"/>' for d, k, w in s]
    o += [f'  <path android:fillColor="{k}" android:pathData="M{x - r},{y}a{r},{r} 0 1,0 {2 * r},0a{r},{r} 0 1,0 {-2 * r},0"/>' for x, y, r, k in c]
    return "\n".join(o + ["</vector>", ""])


if __name__ == "__main__":
    import resvg_py
    with open(os.path.join(OUT, "icon.svg"), "w") as f:
        f.write(svg())
    for name, size, s in (("icon-192.png", 192, svg()), ("icon-512.png", 512, svg()), ("icon-maskable-512.png", 512, svg(False, 1.05)), ("apple-touch-icon.png", 180, svg(False, 1.2))):
        with open(os.path.join(OUT, name), "wb") as f:
            f.write(bytes(resvg_py.svg_to_bytes(svg_string=s, width=size, height=size)))
    for name, text in (("ic_launcher_foreground.xml", vector()), ("ic_launcher_monochrome.xml", vector(True))):
        with open(os.path.join(RES, name), "w") as f:
            f.write(text)
