# Cuts the portraits of the calamities and their nests from the reference paintings into the icon atlas, both sizes.
# Run from the repository root: python3 games/bastion3d/tools/calamity/portraits.py (needs Pillow). Order: hud/icons/art.ts.
import glob
from PIL import Image

OUT = 'games/bastion3d/src/assets/icons/'
IDS = 'B01 B02 B03 B04 B05 K24 M33 N01 N02 V12 V13 R01'.split()
WHOLE = (0.02, 0, 0.96)
# left, top and side of the square around the head, as shares of the painting
HEAD = {
    'K24': (0.28, 0, 0.45),
    'M33': (0.21, 0, 0.52),
    'N01': (0.25, 0.02, 0.5),
    'N02': (0.25, 0.02, 0.5),
    'V12': (0.3, 0, 0.38),
    'V13': (0.23, 0, 0.5),
    'R01': (0.2, 0, 0.56),
}
for size, folder in ((288, '2x/'), (144, '')):
    sheet = Image.new('RGB', (size * 6, size * 2))
    for i, name in enumerate(IDS):
        im = Image.open(glob.glob(f'art/calamity/{name}/reference.*')[0]).convert('RGB')
        x, y, s = (v * im.width for v in HEAD.get(name, WHOLE))
        tile = im.crop((int(x), int(y), int(x + s), int(y + s))).resize((size, size), Image.LANCZOS)
        sheet.paste(tile, (i % 6 * size, i // 6 * size))
    sheet.save(f'{OUT}{folder}calamity.webp', quality=88, method=6)
