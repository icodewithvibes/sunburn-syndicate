# Contact sheet: rows = places, cols = views. usage: python tests/sheet.py <prefix> <out.jpg>
import sys
from PIL import Image, ImageDraw
pre, out = sys.argv[1], sys.argv[2]
rows, cols = ['down', 'sub', 'coast', 'hw'], ['eagle', 'fp', 'side']
W, H = 640, 400
sheet = Image.new('RGB', (W * 3, H * 4), 'black')
d = ImageDraw.Draw(sheet)
for r, row in enumerate(rows):
    for c, col in enumerate(cols):
        try:
            im = Image.open(f'tests/shots/{pre}-{row}-{col}.jpg').convert('RGB').resize((W, H))
        except FileNotFoundError:
            continue
        sheet.paste(im, (c * W, r * H))
        d.rectangle([c * W, r * H, c * W + 150, r * H + 22], fill='black')
        d.text((c * W + 6, r * H + 5), f'{row} / {col}', fill='white')
sheet.save(out, quality=85)
print(out)
