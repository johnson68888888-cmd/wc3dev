// What fire did to the ground, remembered where it happened: a window of world cells round the mountain lord holding
// heat, char and melt. Walking away leaves the burnt ground behind to cool; nothing here moves with the body.
export const HEAT_EDGE = 128;
export const HEAT_CELL = 0.32;
const SPAN = HEAT_EDGE / 2 - 2;
/** Seconds for heat, char and melt to fall to a third. */
const COOL = [1.15, 4.6, 2.1] as const;
/** Colder than this shows nothing. */
const COLD = 0.004;
// Contiguous blocks wrap with the texture. Keep tiny residues for at() and subsequent partial reheats.
const SHIFT = 5;
const STRIP = 1 << SHIFT;

const wrap = (i: number) => i & (HEAT_EDGE - 1);

export class HeatField {
  /** RGBA bytes: heat, char, melt, 0. Row z, column x, each world cell at its index modulo HEAT_EDGE. */
  readonly bytes = new Uint8Array(HEAT_EDGE * HEAT_EDGE * 4);
  private readonly heat = new Float32Array(HEAT_EDGE * HEAT_EDGE);
  private readonly char = new Float32Array(HEAT_EDGE * HEAT_EDGE);
  private readonly melt = new Float32Array(HEAT_EDGE * HEAT_EDGE);
  private readonly active = new Uint8Array((HEAT_EDGE * HEAT_EDGE) >> SHIFT);
  private readonly strips = new Uint16Array(this.active.length);
  private count = 0;
  private upload = true;
  private cx = 0;
  private cz = 0;
  /** Any cell still warm or charred. */
  alive = false;
  private readonly fade: readonly [number, number, number];

  constructor(fade: readonly [number, number, number] = COOL) {
    this.fade = fade;
  }

  clear(): void {
    this.active.fill(0);
    this.count = 0;
    this.upload = true;
    this.heat.fill(0);
    this.char.fill(0);
    this.melt.fill(0);
    this.bytes.fill(0);
    this.alive = false;
  }

  /** Follows (x, z) in whole cells. Ground entering the window starts cold; the rest keeps its place in the world. */
  centre(x: number, z: number): void {
    const cx = Math.floor(x / HEAT_CELL);
    const cz = Math.floor(z / HEAT_CELL);
    const dx = cx - this.cx;
    const dz = cz - this.cz;
    if (Math.abs(dx) >= HEAT_EDGE || Math.abs(dz) >= HEAT_EDGE) this.clear();
    else {
      const far = HEAT_EDGE / 2;
      for (let i = 0; i < Math.abs(dx); i++) this.wipe(wrap(dx > 0 ? this.cx + far + i : this.cx - far - 1 - i), 0);
      for (let i = 0; i < Math.abs(dz); i++) this.wipe(0, wrap(dz > 0 ? this.cz + far + i : this.cz - far - 1 - i), 1);
    }
    this.cx = cx;
    this.cz = cz;
  }

  private wipe(x: number, z: number, step = HEAT_EDGE): void {
    for (let i = 0, k = z * HEAT_EDGE + x; i < HEAT_EDGE; i++, k += step)
      this.heat[k] = this.char[k] = this.melt[k] = 0;
  }

  /** Decays touched strips. Returns whether the GPU needs an upload, including the last clear. */
  cool(dt: number): boolean {
    const { heat, char, melt, bytes, fade, strips } = this;
    const a = Math.exp(-dt / fade[0]);
    const b = Math.exp(-dt / fade[1]);
    const c = Math.exp(-dt / fade[2]);
    let top = 0;
    let end = 0;
    let changed = +this.upload;
    for (let j = 0; j < this.count; j++) {
      const block = strips[j];
      const from = block << SHIFT;
      let hot = 0;
      for (let i = from, k = from * 4; i < from + STRIP; i++, k += 4) {
        heat[i] *= a;
        char[i] *= b;
        melt[i] *= c;
        top = Math.max(top, char[i], melt[i]);
        hot = Math.max(hot, heat[i], char[i], melt[i]);
        const r = (heat[i] * 255) & 255;
        const g = (char[i] * 255) & 255;
        const blue = (melt[i] * 255) & 255;
        changed |= (r ^ bytes[k]) | (g ^ bytes[k + 1]) | (blue ^ bytes[k + 2]);
        bytes[k] = r;
        bytes[k + 1] = g;
        bytes[k + 2] = blue;
      }
      if (hot) strips[end++] = block;
      else this.active[block] = 0;
    }
    this.count = end;
    this.alive = top > COLD;
    this.upload = false;
    return !!changed;
  }

  /** Heat now in the cell holding world (x, z), 0 outside the window. */
  at(x: number, z: number): number {
    const ix = Math.floor(x / HEAT_CELL);
    const iz = Math.floor(z / HEAT_CELL);
    if (Math.abs(ix - this.cx) > SPAN || Math.abs(iz - this.cz) > SPAN) return 0;
    return this.heat[wrap(iz) * HEAT_EDGE + wrap(ix)];
  }

  private raise(ix: number, iz: number, heat: number, melt: number, gain: number, soot: number): void {
    const k = wrap(iz) * HEAT_EDGE + wrap(ix);
    const block = k >> SHIFT;
    if (!this.active[block]) {
      this.active[block] = 1;
      this.strips[this.count++] = block;
    }
    if (heat > this.heat[k]) this.heat[k] += (heat - this.heat[k]) * gain;
    if (soot > this.char[k]) this.char[k] += (soot - this.char[k]) * gain;
    if (melt > this.melt[k]) this.melt[k] += (melt - this.melt[k]) * gain;
  }

  /** Heats a ring of ground between radii `r0` and `r1` (0 = a disc). `gain` is the share of the way it gets now,
   *  `soot` the char it leaves. */
  ring(
    x: number,
    z: number,
    r0: number,
    r1: number,
    heat: number,
    melt: number,
    gain = 1,
    soot = Math.min(1, heat * 1.25),
  ): void {
    const z0 = Math.max(Math.ceil((z - r1) / HEAT_CELL - 0.5), this.cz - SPAN);
    const z1 = Math.min(Math.floor((z + r1) / HEAT_CELL - 0.5), this.cz + SPAN);
    for (let iz = z0; iz <= z1; iz++) {
      const dz = (iz + 0.5) * HEAT_CELL - z;
      const half = Math.sqrt(Math.max(0, r1 * r1 - dz * dz));
      const x0 = Math.max(Math.ceil((x - half) / HEAT_CELL - 0.5), this.cx - SPAN);
      const x1 = Math.min(Math.floor((x + half) / HEAT_CELL - 0.5), this.cx + SPAN);
      for (let ix = x0; ix <= x1; ix++) {
        const dx = (ix + 0.5) * HEAT_CELL - x;
        if (dx * dx + dz * dz >= r0 * r0) this.raise(ix, iz, heat, melt, gain, soot);
      }
    }
  }
}
