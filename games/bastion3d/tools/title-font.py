# Rebuild the title face: Noto Serif SC Black with the common characters of GB 2312 level 1 and every character of the
# game source, from the slices of the npm package @fontsource/noto-serif-sc (docs/notes/fonts.md).
import re
import sys
import tempfile
from pathlib import Path

from fontTools.merge import Merger
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

GAME = Path(__file__).resolve().parents[1]
FONTS = GAME / 'src/assets/fonts'
PLAIN = {*range(0x20, 0x7F), *map(ord, '·×—…→')}


def common():
    """GB 2312 level 1: rows 16 to 55, the 3755 characters everyday text is made of."""
    for row in range(0xB0, 0xD8):
        for col in range(0xA1, 0xFA if row == 0xD7 else 0xFF):
            yield ord(bytes([row, col]).decode('gb2312'))


def cut(file, chars, first):
    font = TTFont(file)
    tool = Subsetter(Options(hinting=True, layout_features=['*'] if first else []))
    tool.populate(unicodes=chars)
    tool.subset(font)
    # only the latin slice keeps its kerning and smoothing hints: they are the same or empty in the other slices
    for tag in ('STAT', 'BASE', 'vhea', 'vmtx', *(() if first else ('GSUB', 'GPOS', 'GDEF', 'gasp', 'prep'))):
        if tag in font:
            del font[tag]
    font.flavor = None
    return font


source = ''.join(p.read_text(encoding='utf8') for p in sorted(GAME.glob('src/**/*.ts*')))
used = {ord(c) for c in re.findall('[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]', source)}
left = PLAIN | used | set(common())
slices = sorted(Path(sys.argv[1]).glob('*-900-normal.woff2'), key=lambda p: ('sc-latin-900' not in p.name, p.name))
with tempfile.TemporaryDirectory() as folder:
    parts = []
    for file in slices:
        chars = left & set(TTFont(file, lazy=True).getBestCmap())
        if chars:
            left -= chars
            parts.append(f'{folder}/{len(parts)}.ttf')
            cut(file, chars, len(parts) == 1).save(parts[-1])
    font = Merger().merge(parts)
lost = ''.join(chr(c) for c in sorted(left & used))
if lost:
    sys.exit(f'no glyph for {lost}')
font.flavor = 'woff2'
font.save(FONTS / 'noto-serif-sc-900.woff2')
chars = ''.join(chr(c) for c in sorted(font.getBestCmap()))
(FONTS / 'title-chars.txt').write_text(chars + '\n', encoding='utf8')
print(len(chars), 'characters,', (FONTS / 'noto-serif-sc-900.woff2').stat().st_size, 'bytes')
