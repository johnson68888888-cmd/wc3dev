// Ordered broad phase for rectangular footprints. Each axis stores 32 boxes per word; intersecting
// the two candidate masks suppresses duplicates and preserves the full scan's order, including ties.
const PAD = 1e-7;

export class BoxIndex {
  private readonly cell: number;
  private origin = 0;
  private side = 0;
  private count = 0;
  private axes = new Int32Array(0);
  hits = new Int32Array(0);

  constructor(cell: number) {
    if (!(cell > 0 && Number.isFinite(cell))) throw new RangeError('Invalid box index cell size');
    this.cell = cell;
  }

  private at(p: number): number {
    return Math.max(0, Math.min(this.side - 1, Math.floor((p - this.origin) / this.cell)));
  }

  /** Boxes in [x, z, half-width, half-depth] order. Coordinates outside the square clamp to edge bins. */
  build(n: number, boxes: Float64Array, origin: number, span: number): void {
    if (!(span > 0 && Number.isFinite(span) && Number.isInteger(n) && n >= 0 && 4 * n <= boxes.length))
      throw new RangeError('Invalid footprint count or extent');
    this.origin = origin;
    this.count = n;
    const side = Math.ceil(span / this.cell);
    this.side = side;
    const size = Math.ceil(n / 32) * side * 4;
    if (this.axes.length < size) this.axes = new Int32Array(size * 2);
    if (this.hits.length < n) this.hits = new Int32Array(n * 2);
    const a = this.axes;
    a.fill(0, 0, size);
    for (let i = 0; i < n; i++) {
      const row = (i >>> 5) * side * 4;
      const bit = 1 << (i & 31);
      const x = boxes[i * 4];
      const z = boxes[i * 4 + 1];
      const w = boxes[i * 4 + 2];
      const d = boxes[i * 4 + 3];
      a[row + this.at(x - w - PAD)] |= bit;
      a[row + side + this.at(z - d - PAD)] |= bit;
      a[row + 2 * side + this.at(x + w + PAD)] |= bit;
      a[row + 3 * side + this.at(z + d + PAD)] |= bit;
    }
    // Overlap requires both a start before the far edge and an end after the near one.
    // Prefixes and suffixes make even a map-wide search four loads per 32 buildings.
    for (let row = 0; row < size; row += 4 * side) {
      for (let j = 1; j < side; j++) {
        const left = row + j;
        const right = row + 4 * side - 1 - j;
        a[left] |= a[left - 1];
        a[left + side] |= a[left + side - 1];
        a[right] |= a[right + 1];
        a[right - side] |= a[right - side + 1];
      }
    }
  }

  /** `hits[0..n)` after the call is a superset. The caller checks exact edges and eligibility. */
  gather(x: number, z: number, r: number): number {
    const left = this.at(x - r) + 2 * this.side;
    const right = this.at(x + r);
    const top = this.at(z - r) + 3 * this.side;
    const bottom = this.at(z + r) + this.side;
    let count = 0;
    const a = this.axes;
    for (let q = 0; q < this.count; q += 32) {
      const row = (q >>> 5) * this.side * 4;
      const mask = a[row + left] & a[row + right] & a[row + top] & a[row + bottom];
      for (let m = mask; m; m &= m - 1) this.hits[count++] = q + 31 - Math.clz32(m & -m);
    }
    return count;
  }
}
