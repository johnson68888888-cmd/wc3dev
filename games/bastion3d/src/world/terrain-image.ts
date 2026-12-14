// Top-down picture of a map's terrain, one pixel per cell: trees, water, cliffs, open ground lighter per level, snow
// tints (the minimap and the lobby preview).
import { MINIMAP as MM } from '../data/view.ts';
import { CELL } from './grid.ts';

type Rgb = readonly number[];
const palette = (snow: boolean): { cell: Partial<Record<number, Rgb>>; open: Rgb } => ({
  cell: { [CELL.tree]: snow ? MM.snowTree : MM.tree, [CELL.water]: MM.water, [CELL.cliff]: MM.cliff },
  open: snow ? MM.snowOpen : MM.open,
});

/** `block` / `level`: the grid's cell kinds and cliff levels, `n` × `n`. */
export function terrainImage(block: Uint8Array, level: Uint8Array, n: number, snow: boolean): ImageData {
  const img = new ImageData(n, n);
  const { cell, open } = palette(snow);
  for (let i = 0; i < n * n; i++) {
    const k = i * 4;
    const rgb = cell[block[i]];
    const lit = 1 + MM.perLevel * level[i];
    for (let j = 0; j < 3; j++) img.data[k + j] = rgb ? rgb[j] : open[j] * lit;
    img.data[k + 3] = 255;
  }
  return img;
}
