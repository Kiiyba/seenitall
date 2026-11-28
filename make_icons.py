# Generates the app icons (binary files can't be stored as project docs).
# Run from the app folder: python3 make_icons.py   (needs Pillow)
# The mark: a cinema screen on two feet, with an outlined eye and a red iris.
# Drawn on a 48x36 grid (same as the SVG logo in index.html/app.js), at 4x then downscaled for smooth edges.
from PIL import Image, ImageDraw

BG, INK, RED = (13, 13, 16, 255), (241, 241, 244, 255), (229, 56, 59, 255)

def quad(p0, p1, p2, n=40):
    return [((1-t)**2*p0[0] + 2*(1-t)*t*p1[0] + t*t*p2[0], (1-t)**2*p0[1] + 2*(1-t)*t*p1[1] + t*t*p2[1]) for t in [i/n for i in range(n+1)]]

def icon(size, mark_ratio, path):
    S = size * 4
    img = Image.new('RGBA', (S, S), BG); d = ImageDraw.Draw(img)
    k = S * mark_ratio / 48; ox = (S - 48*k) / 2; oy = (S - 36*k) / 2
    P = lambda x, y: (ox + x*k, oy + y*k)
    # screen
    d.rounded_rectangle([P(3.5, 3.5), P(44.5, 27.5)], radius=4*k, outline=INK, width=round(3*k))
    # feet, with round caps
    for x0, x1 in ((7, 15), (33, 41)):
        d.line([P(x0, 33), P(x1, 33)], fill=INK, width=round(3*k))
        for x in (x0, x1):
            cx, cy = P(x, 33); r = 1.5*k; d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=INK)
    # eye outline
    pts = quad(P(9, 15.5), P(24, 2.5), P(39, 15.5)) + quad(P(39, 15.5), P(24, 28.5), P(9, 15.5))[1:]
    d.line(pts + [pts[1]], fill=INK, width=round(2.5*k), joint='curve')
    # iris
    cx, cy = P(24, 15.5); r = 5*k; d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=RED)
    img.resize((size, size), Image.LANCZOS).save(path)

icon(192, 0.74, 'icon-192.png'); icon(512, 0.74, 'icon-512.png'); icon(512, 0.58, 'icon-maskable-512.png'); icon(180, 0.74, 'apple-touch-icon.png')
