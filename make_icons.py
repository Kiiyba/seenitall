# Generates the app icons (binary files can't be stored as project docs).
# Run from the app folder: python3 make_icons.py   (needs Pillow)
# The mark: a cinema screen with one short bar centred on its right side, and a small white outline eye inside. All white, no red.
# Drawn on a 48x36 grid (same as the SVG logo in index.html/app.js), at 4x then downscaled for smooth edges.
from PIL import Image, ImageDraw

BG, INK = (13, 13, 16, 255), (241, 241, 244, 255)

def quad(p0, p1, p2, n=40):
    return [((1-t)**2*p0[0] + 2*(1-t)*t*p1[0] + t*t*p2[0], (1-t)**2*p0[1] + 2*(1-t)*t*p1[1] + t*t*p2[1]) for t in [i/n for i in range(n+1)]]

def ring(d, c, r, w, fill=None):
    d.ellipse([c[0]-r, c[1]-r, c[0]+r, c[1]+r], outline=INK, width=w, fill=fill)

def icon(size, mark_ratio, path, inner=False):
    S = size * 4
    img = Image.new('RGBA', (S, S), BG); d = ImageDraw.Draw(img)
    k = S * mark_ratio / 48; ox = (S - 48*k) / 2 - 2.5*k; oy = (S - 36*k) / 2  # shift left: the mark spans x 6..47
    P = lambda x, y: (ox + x*k, oy + y*k)
    # screen
    d.rounded_rectangle([P(7.5, 5), P(40.5, 31)], radius=4*k, outline=INK, width=round(3*k))
    # right-hand bar, centred vertically, with round caps
    for x in (45.5,):
        d.line([P(x, 14), P(x, 22)], fill=INK, width=round(3*k))
        for y in (14, 22):
            cx, cy = P(x, y); r = 1.5*k; d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=INK)
    # eye: white outline almond (optional outline circle inside, off by default)
    pts = quad(P(16, 18), P(24, 9), P(32, 18)) + quad(P(32, 18), P(24, 27), P(16, 18))[1:]
    d.line(pts + [pts[1]], fill=INK, width=round(2.5*k), joint='curve')
    if inner:
        ring(d, P(24, 18), 3.6*k + 1.1*k, round(2.2*k))
    img.resize((size, size), Image.LANCZOS).save(path)

icon(192, 0.74, 'icon-192.png'); icon(512, 0.74, 'icon-512.png'); icon(512, 0.58, 'icon-maskable-512.png'); icon(180, 0.74, 'apple-touch-icon.png')
