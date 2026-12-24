# Extract outlines for 3D landmark names: Ma Shan Zheng brush for the Chinese names, Cinzel Bold capitals for the
# English ones. Run with both original OFL TTFs (Cinzel's variable font instanced at weight 700) and fontTools.
import json
import re
import sys
from pathlib import Path

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont


class Outline(BasePen):
    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.strokes = []

    def _moveTo(self, p):
        self.strokes.append([list(p)])

    def _lineTo(self, p):
        self.strokes[-1].append(list(p))

    def _qCurveToOne(self, control, end):
        self.strokes[-1].append([*control, *end])


src = Path(__file__).resolve().parents[1] / 'src'
names = set()
for path in (src / 'data').glob('map-layer*.ts'):
    text = path.read_text(encoding='utf8').split('export const ZONE =')[0]
    names.update(re.findall(r"name: (?:'|t`)([^'`]+)['`]", text))
for area in ('canyon', 'thornwood', 'tide', 'sky', 'arcane'):
    lab = (src / f'data/{area}-lab.ts').read_text(encoding='utf8')
    names.update(re.findall(r"name:\s*'([^']+)'[^{}]*?landmark:\s*true", lab))
# English names are lettered in capitals (scenario/site-label.ts); a space is an advance, not a glyph
LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'-.,&"
outlines = {}


def add(font, chars):
    glyphs = font.getGlyphSet()
    for char in chars:
        pen = Outline(glyphs)
        glyphs[font.getBestCmap()[ord(char)]].draw(pen)
        outlines[char] = [[[round(x / font['head'].unitsPerEm, 4) for x in pts] for pts in s] for s in pen.strokes]


add(TTFont(sys.argv[1]), sorted(set(''.join(names))))
add(TTFont(sys.argv[2]), LATIN)
dest = src / 'assets/fonts/landmarks.txt'
dest.write_text(json.dumps(outlines, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
