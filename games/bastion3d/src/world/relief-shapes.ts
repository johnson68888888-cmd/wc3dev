// Structured RTS highland blueprints: chamfered-octagon mesas for ring-valley (highland), central citadel, and
// twin-wing canyon ridge layouts, adapting cleanly to map size, sea coast and camp spawn. No three / DOM.
import { rng } from '@wc3dev/core';
import { DIRS4 } from '@wc3dev/rts/sim';
import { RELIEF as R } from '../data/map.ts';
import { HALF, MAP, N } from './grid.ts';
import { inland, seaSide } from './waters.ts';

/** A chamfered-octagon plateau footprint in world metres. */
export interface Mesa {
  readonly cx: number;
  readonly cz: number;
  readonly rx: number;
  readonly rz: number;
  readonly chamfer: number;
  readonly lv: 1 | 2;
}

const QUADS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

/** Border / sea flat corridor padding (slightly tighter on small 144 m maps so mesas stay generous). */
export const reliefEdgePad = (): number => (N <= 144 ? 12 : R.edgePad);
export const reliefSeaPad = (): number => (N <= 144 ? 12 : R.seaPad);

/** Signed distance (< 0 inside) from world (x, z) to chamfered-octagon mesa `m`. */
export function mesaDist(m: Mesa, x: number, z: number): number {
  const dx = Math.abs(x - m.cx);
  const dz = Math.abs(z - m.cz);
  const diag = (dx + dz - (m.rx + m.rz - m.chamfer)) * Math.SQRT1_2;
  return Math.max(dx - m.rx, dz - m.rz, diag);
}

/** Inland shift away from the sea side (zero on maps without a sea). */
function seaShift(frac: number): [number, number] {
  const side = seaSide();
  return side >= 0 ? [-DIRS4[side][0] * HALF * frac, -DIRS4[side][1] * HALF * frac] : [0, 0];
}

/** Clamps a mesa centre inward from map borders and any sea coast; returns null if it cannot fit safely. */
function fitCenter(cx: number, cz: number, rx: number, rz: number): [number, number] | null {
  const pad = reliefEdgePad();
  const limX = HALF - pad - rx;
  const limZ = HALF - pad - rz;
  if (limX < 0 || limZ < 0) return null;
  let x = Math.max(-limX, Math.min(limX, cx));
  let z = Math.max(-limZ, Math.min(limZ, cz));
  const side = seaSide();
  if (side < 0) return [x, z];
  const [sdx, sdz] = DIRS4[side];
  const need = (sdx !== 0 ? rx : rz) + reliefSeaPad();
  const cur = inland(x, z);
  if (cur >= need) return [x, z];
  const shift = need - cur;
  x -= sdx * shift;
  z -= sdz * shift;
  if (Math.abs(x) > limX + 2 || Math.abs(z) > limZ + 2) return null;
  x = Math.max(-limX, Math.min(limX, x));
  z = Math.max(-limZ, Math.min(limZ, z));
  return inland(x, z) < need - 3 ? null : [x, z];
}

function addMesa(out: Mesa[], cx: number, cz: number, rx: number, rz: number, lv: 1 | 2, chRatio = 0.27): Mesa | null {
  const pos = fitCenter(cx, cz, rx, rz);
  if (!pos) return null;
  const m: Mesa = {
    cx: pos[0],
    cz: pos[1],
    rx,
    rz,
    chamfer: Math.max(3, Math.round(Math.min(rx, rz) * chRatio)),
    lv,
  };
  out.push(m);
  return m;
}

/** Adds outer cardinal watchtower mesas flanking valley highways on medium+ highland maps. */
function addOutpostHills(out: Mesa[], inX: number, inZ: number, r: () => number): void {
  if (N < 192) return;
  const side = seaSide();
  const oDist = HALF * 0.67;
  const oRad = HALF * 0.095;
  for (let k = 0; k < 4; k++) {
    if (k === side) continue;
    const [dx, dz] = DIRS4[k];
    const lat = (r() - 0.5) * HALF * 0.05;
    const cx = dx * oDist - dz * lat + inX;
    const cz = dz * oDist + dx * lat + inZ;
    if (side >= 0 && inland(cx, cz) < oRad + reliefSeaPad()) continue;
    addMesa(out, cx, cz, oRad * (0.92 + r() * 0.16), oRad * (0.92 + r() * 0.16), 1, 0.3);
  }
}

/** Ring-valley highlands: 4 spacious quadrant fortress mesas (2–3 with inset Lv2 keeps) + outer tactical hills. */
function planHighland(r: () => number): Mesa[] {
  const out: Mesa[] = [];
  const [inX, inZ] = seaShift(0.08);
  const qOff = HALF * 0.49;
  const baseR = HALF * 0.225;
  const l2Parity = r() < 0.5 ? 0 : 1;
  const extraL2 = N >= 320 ? Math.floor(r() * 4) : -1;

  for (let q = 0; q < 4; q++) {
    const [sx, sz] = QUADS[q];
    const rx = baseR * (0.94 + r() * 0.16);
    const rz = baseR * (0.94 + r() * 0.16);
    const jx = (r() - 0.5) * HALF * 0.07;
    const jz = (r() - 0.5) * HALF * 0.07;
    const host = addMesa(out, sx * qOff + jx + inX, sz * qOff + jz + inZ, rx, rz, 1);
    if (host && (q % 2 === l2Parity || q === extraL2))
      addMesa(
        out,
        host.cx + sx * host.rx * 0.06,
        host.cz + sz * host.rz * 0.06,
        host.rx * 0.54,
        host.rz * 0.54,
        2,
        0.25,
      );
  }
  addOutpostHills(out, inX, inZ, r);
  return out;
}

/** Adds the four outer corner tactical bastion hills around a central citadel. */
function addCitadelCorners(out: Mesa[], r: () => number): void {
  const side = seaSide();
  const cOff = HALF * 0.69;
  const cRad = HALF * 0.115;
  for (const [qxS, qzS] of QUADS) {
    const qx = qxS * cOff + (r() - 0.5) * HALF * 0.05;
    const qz = qzS * cOff + (r() - 0.5) * HALF * 0.05;
    if (side >= 0 && inland(qx, qz) < cRad + reliefSeaPad()) continue;
    addMesa(out, qx, qz, cRad * (0.94 + r() * 0.14), cRad * (0.94 + r() * 0.14), 1, 0.3);
  }
}

/** Central 2-tier citadel: grand Lv1 outer bailey + Lv2 inner keep at the heart, plus 4 outer corner bastions. */
function planCitadel(r: () => number): Mesa[] {
  const out: Mesa[] = [];
  const side = seaSide();
  const centerFixed = MAP.spawn === 'center';
  const [sx, sz] = seaShift(centerFixed ? 0 : 0.08);
  const cx = side >= 0 ? sx : centerFixed ? 0 : (r() - 0.5) * HALF * 0.06;
  const cz = side >= 0 ? sz : centerFixed ? 0 : (r() - 0.5) * HALF * 0.06;
  const base = addMesa(out, cx, cz, HALF * (0.34 + r() * 0.03), HALF * (0.34 + r() * 0.03), 1, 0.26);
  if (base) {
    const ox = centerFixed ? 0 : (r() - 0.5) * base.rx * 0.1;
    const oz = centerFixed ? 0 : (r() - 0.5) * base.rz * 0.1;
    addMesa(out, base.cx + ox, base.cz + oz, base.rx * 0.5, base.rz * 0.5, 2, 0.25);
  }
  addCitadelCorners(out, r);
  return out;
}

/** Adds one canyon wing fortress and its optional diagonally balanced Lv2 upper terrace. */
function addRidgeWing(
  out: Mesa[],
  horiz: boolean,
  sPerp: -1 | 1,
  sAlong: -1 | 1,
  stagger: number,
  inX: number,
  inZ: number,
  wantL2: boolean,
  r: () => number,
): void {
  const along = sAlong * HALF * 0.41 + stagger;
  const perp = sPerp * HALF * 0.48 + (r() - 0.5) * HALF * 0.04;
  const rp = HALF * 0.245 * (0.94 + r() * 0.12);
  const ra = HALF * 0.24 * (0.94 + r() * 0.12);
  const cx = (horiz ? along : perp) + inX;
  const cz = (horiz ? perp : along) + inZ;
  const host = addMesa(out, cx, cz, horiz ? ra : rp, horiz ? rp : ra, 1, 0.24);
  if (!host || !wantL2) return;
  const back = sPerp * rp * 0.12;
  addMesa(out, host.cx + (horiz ? 0 : back), host.cz + (horiz ? back : 0), host.rx * 0.52, host.rz * 0.52, 2, 0.24);
}

/** Twin-wing canyon ridges: 4 sweeping terraced fortresses framing a wide central canyon highway & cross-pass. */
function planRidge(r: () => number): Mesa[] {
  const out: Mesa[] = [];
  const side = seaSide();
  const horiz = side >= 0 ? DIRS4[side][0] !== 0 : r() < 0.5;
  const [inX, inZ] = seaShift(0.07);
  const l2Parity = r() < 0.5 ? 0 : 1;
  let idx = 0;

  for (const sPerp of [-1, 1] as const) {
    const stagger = (r() - 0.5) * HALF * 0.06;
    for (const sAlong of [-1, 1] as const) {
      const diag = sPerp === sAlong ? 0 : 1;
      addRidgeWing(out, horiz, sPerp, sAlong, stagger, inX, inZ, diag === l2Parity || (N >= 320 && idx === 1), r);
      idx++;
    }
  }
  return out;
}

/** Generates the seeded list of structured mesas for the current MAP.relief mode. */
export function planMesas(): Mesa[] {
  const r = rng(MAP.seed + 0x4e11);
  if (MAP.relief === 'citadel') return planCitadel(r);
  if (MAP.relief === 'ridge') return planRidge(r);
  return planHighland(r);
}
