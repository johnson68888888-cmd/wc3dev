# Shipped fonts (bastion3d)

The offline client cannot reach a font CDN, so four OFL faces ship inside the build as woff2 subsets in
`games/bastion3d/src/assets/fonts/` (licences beside them), declared in `src/style/fonts.css`:

| File | Face | Subset |
|---|---|---|
| `ma-shan-zheng.woff2` | Ma Shan Zheng (brush) | only the characters in `brush-chars.txt` (logo, wave warning, 开始战役) |
| `noto-serif-sc-900.woff2` | Noto Serif SC Black | the 3755 common characters of GB 2312 level 1, every Chinese character and mark in the game source, ASCII; listed in `title-chars.txt` |
| `cinzel-700.woff2` | Cinzel Bold | Latin letters, digits, punctuation |
| `pirata-one.woff2` | Pirata One | ASCII, `·×…→`: the brush moments in English (`docs/notes/i18n.md`) |

Body text uses the installed system face (Noto Sans SC, else Microsoft YaHei / PingFang SC); it is not shipped.

## Regenerating a subset

With fonttools + brotli (for example `uv run --with fonttools --with brotli`). The title face, when
`src/style/title-font.test.ts` names a character it lacks:

```sh
npm pack @fontsource/noto-serif-sc && tar xzf fontsource-noto-serif-sc-*.tgz   # Google's slices, OFL; outside the repo
python games/bastion3d/tools/title-font.py package/files
```

The other faces, from Google Fonts (OFL):

```sh
pyftsubset MaShanZheng-Regular.ttf --text-file=brush-chars.txt --flavor=woff2 \
  --output-file=ma-shan-zheng.woff2
pyftsubset Cinzel-Bold.ttf --unicodes=U+0020-007E,U+00B7,U+00D7 --flavor=woff2 --output-file=cinzel-700.woff2
pyftsubset PirataOne-Regular.ttf --unicodes=U+0020-007E,U+00B7,U+00D7,U+2026,U+2192 --flavor=woff2 \
  --output-file=pirata-one.woff2
```

Add any new brush text to `brush-chars.txt` before regenerating the brush subset.

## Landmark lettering

The 3D labels use the same OFL brush face, and Cinzel Bold capitals for English names. Run
`python games/bastion3d/tools/landmark-font.py MaShanZheng-Regular.ttf Cinzel-Bold.ttf` with fontTools after adding
names in the map data (Cinzel's variable font instanced first: `fonttools varLib.instancer Cinzel[wght].ttf
wght=700`). Commit the generated `src/assets/fonts/landmarks.txt` with the
change. It stores contours in em units. Each contour starts with a point, followed by endpoints for straight
lines or control and end points for quadratic curves. The landmark test checks coverage of all maps.

## Fallbacks

Shipped faces fall back to the body face only (`--f-display`, `--f-title`, `--f-num` in `src/style/base.css`): the
first layout runs before the data-URL fonts are decoded, and a KaiTi / SimSun stand-in would map an 11–18 MB system
font file on every launch.
