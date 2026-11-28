# Generates the app icons (binary files can't be stored as project docs).
# Run from the app folder: python3 make_icons.py   (needs Pillow)
from PIL import Image, ImageDraw
def icon(size, pad_ratio, path):
    img = Image.new('RGBA', (size, size), (13, 13, 16, 255)); d = ImageDraw.Draw(img)
    p = int(size * pad_ratio); r = int((size - 2 * p) * 0.22)
    d.rounded_rectangle([p, p, size - p, size - p], radius=r, fill=(229, 56, 59, 255))
    s = size - 2 * p; cx = size / 2 + s * 0.04; cy = size / 2; h = s * 0.38
    d.polygon([(cx - h * 0.55, cy - h * 0.62), (cx - h * 0.55, cy + h * 0.62), (cx + h * 0.62, cy)], fill=(255, 255, 255, 255))
    img.save(path)
icon(192, 0.0, 'icon-192.png'); icon(512, 0.0, 'icon-512.png'); icon(512, 0.12, 'icon-maskable-512.png'); icon(180, 0.0, 'apple-touch-icon.png')
