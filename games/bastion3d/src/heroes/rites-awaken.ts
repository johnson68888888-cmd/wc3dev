// A weapon reaches its last rank: the light of the ground is drawn into it faster and faster while the day goes dark,
// then it breaks free in its hero's own way. Wings of sun, a hammer blow, a blood moon cut in two, a crown of ice.
import * as T from 'three/webgpu';
import { WAVE } from '../data/awakening.ts';
import { between } from '../data/cast-beat.ts';
import { AWAKEN_RITE as A, RITE_BLOW, type RiteKind } from '../data/hero-rites.ts';
import { hues } from '../fx/awakening-ink.ts';
import { dice } from '../fx/cards.ts';
import { RITE } from '../fx/ritual-batch.ts';
import { TONE } from '../fx/ritual-mats.ts';
import { ribbonPoint, type StrokeInk } from '../fx/strike-batch.ts';
import { throwSparks } from '../fx/thrown.ts';
import { camera } from '../render/render.ts';
import { AWAKE } from './awaken-state.ts';
import { crossed, DUST, EDGE, type HeroStage, MIST, type Rite } from './hero-stage.ts';
import { drawFrost } from './rites-frost.ts';
import { drawStomp, shiver } from './rites-iron.ts';
import { drawMoonCut } from './rites-strike.ts';
import { drawDawn } from './rites-watcher.ts';

const BLOW = RITE_BLOW.awakenSun.at;
const right = new T.Vector3();
const up = new T.Vector3();
const cut = new T.Vector3();
const across = new T.Vector3();
const from = new T.Vector3();
const sub = {} as Rite;

/** The same place as another cast, `lead` s into it at the blow. */
function other(c: Rite, r: number, lead: number): Rite {
  Object.assign(sub, c);
  sub.t = c.t - BLOW + lead;
  sub.was = c.was - BLOW + lead;
  sub.r = r;
  return sub;
}

/** Streams of light that leave the ground around him and wind into the weapon. */
function gather(s: HeroStage, c: Rite, hue: number): void {
  const u = c.t / BLOW;
  const { tip } = AWAKE;
  for (let i = 0; i < A.streams; i++) {
    const w = (u * (0.9 + 2.4 * u) + dice(i, c.seed)) % 1;
    const turn = i * 2.4 + c.seed;
    const far = A.reach * (0.6 + 0.4 * dice(i, c.seed + 1));
    const foot = s.at(Math.sin(turn) * far, Math.cos(turn) * far);
    const { x, y, z } = foot;
    for (let n = 0; n <= 14; n++) {
      const f = Math.max(0, w ** 1.5 - (0.3 + 0.35 * u) * (1 - n / 14));
      const bend = Math.sin(f * Math.PI) * (0.9 + 0.5 * dice(i, c.seed + 2));
      const wide = (0.03 + 0.03 * u) * Math.sin((Math.PI * n) / 14);
      const px = x + (tip.x - x) * f + Math.cos(turn) * bend;
      const pz = z + (tip.z - z) * f - Math.sin(turn) * bend;
      const py = y + 0.1 + (tip.y - y) * f ** 1.6;
      ribbonPoint(
        !n,
        px,
        py,
        pz,
        wide * Math.cos(turn),
        wide,
        -wide * Math.sin(turn),
        hues[hue],
        (0.5 + 0.5 * u) * Math.min(1, f * 5),
      );
    }
  }
  shiver(s, u, A.reach, 0.8);
}

/** Everything the four share. Returns the seconds since the blow. */
function common(s: HeroStage, c: Rite, hue: number, tone: number): number {
  const { x, y, z } = AWAKE.tip;
  const cold = hue === 3;
  const a = c.t - BLOW;
  if (a < 0) {
    const u = c.t / BLOW;
    gather(s, c, hue);
    RITE.star.face(x, y, z, 0.3 + 1.1 * u * u * (1 + 0.14 * Math.sin(c.t * c.t * 70)), 0.3 + 0.6 * u, tone);
    return a;
  }
  RITE.star.face(x, y, z, 4.6 * (1 - 0.4 * between(0, 0.24, a)), 1 - between(0, 0.24, a), tone);
  s.dustRing(a, A.r * 1.3, 24, 1.7, c.seed, cold ? MIST : DUST, 1.1);
  return a;
}

/** Two rows of golden primaries on `side` that snap open behind him, hold, and lift away. */
function wing(s: HeroStage, c: Rite, a: number, side: number): void {
  const open = 1 - (1 - between(0, 0.16, a)) ** 3;
  const k = 1 - between(0.75, 1.25, a);
  if (k <= 0) return;
  const base = s.at(0, -0.3).y + 1.5 + 0.5 * between(0.7, 1.25, a);
  for (let i = 0; i < 22; i++) {
    const outer = i < 13;
    const u = outer ? i / 12 : (i - 13) / 8;
    const p = s.at(side * open * (0.25 + u * (outer ? 2.1 : 1.5)), -0.3 - u * 0.4);
    const high = base + open * (0.2 + 1.1 * u * u + 0.25 * Math.sin(u * 3.5));
    const reach = (outer ? 2 : 1.15) * (0.8 + 0.6 * u) * (0.3 + 0.7 * open);
    const sweep = side * ((2.5 - 1.8 * u) * open + 0.4 * (1 - open));
    RITE.plume.stand(p.x, high, p.z, outer ? 0.7 : 0.55, reach, k * 0.9, TONE.wind, c.yaw, 0.2 * u, -sweep);
  }
}

export function drawAwakenSun(s: HeroStage, c: Rite): void {
  const a = common(s, c, 0, TONE.wind);
  if (a < 0) return;
  drawDawn(s, other(c, A.r, 0));
  wing(s, c, a, -1);
  wing(s, c, a, 1);
  const p = s.at(0, 0);
  RITE.column.link(p.x, p.y, p.z, p.x, p.y + 11, p.z, 2.4 * (1 - 0.6 * between(0, 0.6, a)), 1 - between(0, 0.6, a), 4);
}

export function drawAwakenForge(s: HeroStage, c: Rite): void {
  const a = common(s, c, 1, TONE.magma);
  if (a < 0) return;
  drawStomp(s, other(c, A.r, RITE_BLOW.stomp.at));
  if (crossed(c, BLOW)) s.mark(0, 0, 0, A.r * 0.62, 0.95, 0);
  throwSparks(s, 0, 0, a, 46, A.r * 2, c.seed + 9);
}

export function drawAwakenFrost(s: HeroStage, c: Rite): void {
  if (common(s, c, 3, TONE.steel) >= 0) drawFrost(s, other(c, A.r, 0));
}

/** Lit from the left; the rest of the ball sinks into shadow. */
const MOON: StrokeInk = [
  [-1, 1.9, 0.07, 0.05, 0.3],
  [-0.93, 0.62, 0.012, 0.016, 0.98],
  [-0.25, 0.24, 0.004, 0.007, 0.98],
  [0.45, 0.07, 0.0015, 0.004, 0.98],
  [1, 0.12, 0.002, 0.005, 0.7],
];
/** Seas on each half of the moon: along the cut, off it, size, all shares of its radius. */
const SEAS = {
  near: [
    [-0.36, 0.34, 0.34],
    [0.36, 0.52, 0.2],
    [0.05, 0.2, 0.16],
  ],
  far: [
    [0.3, 0.36, 0.38],
    [-0.44, 0.24, 0.17],
    [-0.12, 0.66, 0.2],
  ],
} as const;
/** Dark basalt, soft at its shores. */
const SEA: StrokeInk = [
  [-1, 0.12, 0.002, 0.004, 0],
  [-0.4, 0.06, 0.001, 0.003, 0.5],
  [0, 0.05, 0.001, 0.003, 0.62],
  [0.4, 0.06, 0.001, 0.003, 0.5],
  [1, 0.12, 0.002, 0.004, 0],
];
/** One half of the moon on `side` of the cut, `gone` 0..1. */
function halfMoon(r: number, side: number, gap: number, gone: number): void {
  for (let n = 0; n <= 24; n++) {
    const d = (n / 24) * r;
    const half = Math.sqrt(Math.max(0, r * r - d * d));
    const o = side * (d + gap);
    const slip = side * gap * 0.7;
    ribbonPoint(
      !n,
      from.x + across.x * o + cut.x * slip,
      from.y + across.y * o + cut.y * slip - gone * gone * 1.2,
      from.z + across.z * o + cut.z * slip,
      cut.x * half,
      cut.y * half,
      cut.z * half,
      MOON,
      1 - gone,
    );
  }
  for (const [u, v, size] of side > 0 ? SEAS.near : SEAS.far) sea(r, side, gap, gone, u, v, size);
}
function sea(r: number, side: number, gap: number, gone: number, u: number, v: number, size: number): void {
  for (let n = 0; n <= 10; n++) {
    const f = (n / 10) * 2 - 1;
    const half = Math.sqrt(1 - f * f) * size * r * (1 + 0.16 * Math.sin(n * 1.3 + u * 9));
    const o = side * ((v + f * size * 0.62) * r + gap);
    const slip = side * (u * r + gap * 0.7);
    ribbonPoint(
      !n,
      from.x + across.x * o + cut.x * slip,
      from.y + across.y * o + cut.y * slip - gone * gone * 1.2,
      from.z + across.z * o + cut.z * slip,
      cut.x * half,
      cut.y * half,
      cut.z * half,
      SEA,
      1 - gone,
    );
  }
}

export function drawAwakenMoon(s: HeroStage, c: Rite): void {
  const a = common(s, c, 2, TONE.ichor);
  camera.matrixWorld.extractBasis(right, up, from);
  cut.copy(right).multiplyScalar(0.86).addScaledVector(up, 0.5).normalize();
  across.copy(up).multiplyScalar(0.86).addScaledVector(right, -0.5).normalize();
  // it hangs behind him, whichever way the camera looks
  const p = s.at(0, 0);
  const flat = Math.hypot(from.x, from.z) || 1;
  from.set(p.x - (from.x / flat) * 2, p.y + 2.6, p.z - (from.z / flat) * 2);
  const grown = A.moon * (1 - (1 - between(0, BLOW, c.t)) ** 2);
  const gap = a < 0 ? 0 : 0.9 * (1 - Math.exp(-a * 11)) + a * 0.5;
  const gone = between(0.45, 1.05, a);
  if (gone < 1) for (const side of [-1, 1]) halfMoon(grown, side, gap, gone);
  if (a < 0) return;
  from.addScaledVector(cut, -A.moon * 1.7);
  s.blades.push(from, cut, across, A.moon * 3.4, 0.7, 0.9, between(0.1, 0.5, a), EDGE.blood);
  for (let i = 0; i < 3; i++) {
    const way = other(c, A.r, -0.05 * i);
    way.yaw = c.yaw + (i - 1) * WAVE.half * 1.94;
    s.stand(c.x, c.z, way.yaw);
    way.high = 0.6;
    if (way.t > 0) drawMoonCut(s, way);
  }
  s.stand(c.x, c.z, c.yaw);
}

/** The rites that wait for the weapon and go with the hero until it breaks free. */
export const followsHero = (c: Rite): boolean => c.t < BLOW && isAwakening(c.kind);
export const isAwakening = (k: RiteKind): boolean => Object.values<RiteKind>(A.of).includes(k);
