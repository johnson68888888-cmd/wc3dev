// Death Aura on the frost knight (view only): a blood sigil burning under the feet, with stains, red mist and wisps
// shed into the world behind the knight.
import { emit, FxInstances } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { AURA_FX } from './data/summon-fx.ts';
import { Drape } from './drape.ts';
import { onFxStep } from './fx.ts';
import { G } from './game-state.ts';
import { groundY } from './heights.ts';
import { heroUnit } from './hero.ts';
import { FX, R } from './particles.ts';
import { scene } from './render.ts';
import { discGeo, pillarGeo } from './skill-mats.ts';
import { SPELL } from './spell-mats.ts';
import { HERO_AT } from './unit-view.ts';

const TURN = Math.PI * 2;
const { stain: STAIN, mist: MIST, wisps: WISPS } = AURA_FX;
const between = (r: readonly [number, number]): number => r[0] + R() * (r[1] - r[0]);

const stains = new FxInstances(discGeo(), SPELL.stain, 24);
const floor = new Drape(new THREE.RingGeometry(0.02, 1, 48, 10).rotateX(-Math.PI / 2));
const rings = new Drape(mergeGeometries(AURA_FX.flames.map(([r, h]) => pillarGeo().scale(r, h, r))));
/** Fired anew every frame: its progress t is the aura's strength. */
const sigil = new FxInstances(floor.geo, SPELL.aura, 1);
const flames = new FxInstances(rings.geo, SPELL.flame, 1);
const pools = [stains, sigil, flames];
for (let i = 0; i < pools.length; i++) {
  pools[i].mesh.renderOrder = 1.7 + i * 0.1;
  scene.add(pools[i].mesh);
}

/** Aura strength and stillness 0..1, the knight, its velocity, the last stain, the emission debts and the clock. */
const A = { k: 0, calm: 1, x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0, mist: 0, wisp: 0, spark: 0, time: 0 };

function burn(): void {
  const k = Math.min(0.999, A.k * A.k * (3 - 2 * A.k));
  const r = AURA_FX.r * (0.5 + 0.5 * k);
  const at = { x: A.x, z: A.z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life: 1 };
  const y = groundY(A.x, A.z);
  floor.lay(A.x, A.z, r);
  rings.lay(A.x, A.z, r);
  sigil.fire({ ...at, y: y + AURA_FX.y }, A.calm);
  sigil.step(k);
  flames.fire({ ...at, y }, 0);
  flames.step(k);
}

function bleed(): void {
  if (Math.hypot(A.x - A.px, A.z - A.pz) < STAIN.step) return;
  A.px = A.x;
  A.pz = A.z;
  const a = R() * TURN;
  const x = A.x + Math.sin(a) * R() * STAIN.off;
  const z = A.z + Math.cos(a) * R() * STAIN.off;
  const r = between(STAIN.r);
  const y = groundY(x, z) + STAIN.y;
  // it lies on a ramp's slope, +z straight uphill
  const d = STAIN.slope;
  const gx = (groundY(x + d, z) - groundY(x - d, z)) / (2 * d);
  const gz = (groundY(x, z + d) - groundY(x, z - d)) / (2 * d);
  const up = gx * gx + gz * gz;
  const aim = up > 1e-6 ? { dx: gx, dy: up, dz: gz } : { dx: Math.sin(a), dy: 0, dz: Math.cos(a) };
  stains.fire({ x, y, z, ...aim, sx: r, sy: 1, sz: r, life: STAIN.life });
}

function breatheMist(dt: number): void {
  A.mist += dt * MIST.rate * A.k;
  for (; A.mist >= 1; A.mist--) {
    const a = R() * TURN;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const d = between(MIST.ring);
    const x = A.x + s * d;
    const z = A.z + c * d;
    const out = MIST.out * (0.5 + R());
    const y = groundY(x, z) + (R() < MIST.high ? between(MIST.highY) : MIST.y);
    emit(FX.mist, x, y, z, s * out, between(MIST.up), c * out, between(MIST.life), between(MIST.size));
  }
  A.spark += dt * AURA_FX.sparks * A.k;
  for (; A.spark >= 1; A.spark--) {
    const a = R() * TURN;
    const x = A.x + Math.sin(a) * AURA_FX.r * AURA_FX.flames[0][0];
    const z = A.z + Math.cos(a) * AURA_FX.r * AURA_FX.flames[0][0];
    emit(FX.wisps, x, groundY(x, z) + 0.15, z, 0, 0.7 + R() * 0.9, 0, 0.6 + R() * 0.7, 0.05 + R() * 0.06);
  }
}

/** Blood wisps run round the knight, rising and sinking, each shedding a fading trail that drifts after the knight. */
function circleWisps(dt: number): void {
  A.wisp += dt * WISPS.rate * A.k;
  const n = Math.floor(A.wisp);
  A.wisp -= n;
  const y = groundY(A.x, A.z);
  const vx = A.vx * WISPS.carry;
  const vz = A.vz * WISPS.carry;
  for (let i = 1; i <= n; i++) {
    const late = dt * (1 - i / n);
    const t = A.time - late;
    for (let k = 0; k < WISPS.n; k++) {
      const turn = t * WISPS.turn + (k / WISPS.n) * TURN;
      const wave = WISPS.wave[1] * Math.sin(t * WISPS.wave[0] + k * 1.3);
      const r = WISPS.r + wave + WISPS.rBob * Math.sin(t * 1.7 + k * 2);
      const h = WISPS.lo + (WISPS.hi - WISPS.lo) * (0.5 + 0.5 * Math.sin(t * WISPS.bob + k * 2.2)) + wave;
      const x = A.x - A.vx * late + Math.sin(turn) * r;
      const z = A.z - A.vz * late + Math.cos(turn) * r;
      emit(FX.wisps, x, y + h, z, vx, 0.12, vz, WISPS.life * (0.6 + R() * 0.6), between(WISPS.size));
    }
  }
}

/** Follows the drawn knight, with a smoothed velocity. */
function follow(dt: number): void {
  const dx = HERO_AT.x - A.x;
  const dz = HERO_AT.z - A.z;
  A.x = HERO_AT.x;
  A.z = HERO_AT.z;
  const jump = A.k === 0 || Math.hypot(dx, dz) > 4;
  const f = 1 - Math.exp(-dt * 10);
  A.vx = jump ? 0 : A.vx + (dx / dt - A.vx) * f;
  A.vz = jump ? 0 : A.vz + (dz / dt - A.vz) * f;
  const still = Math.hypot(A.vx, A.vz) < AURA_FX.still;
  A.calm = Math.min(1, Math.max(0, A.calm + (still ? dt : -dt) * 2));
  if (jump) {
    A.px = A.x;
    A.pz = A.z;
  }
}

/** New game: nothing left. */
export function lichAuraReset(): void {
  A.k = 0;
  for (const p of pools) p.clear();
}

onFxStep((dt) => {
  stains.step(dt);
  const s = G.hero.kind === 'lichking' ? heroUnit() : null;
  const on = !!s && G.hero.skills.deathaura > 0;
  if (dt <= 0) return;
  if (s) follow(dt);
  A.k = Math.min(1, Math.max(0, A.k + (on ? dt : -dt) / AURA_FX.fade));
  if (A.k > 0) burn();
  else if (sigil.mesh.visible) {
    sigil.clear();
    flames.clear();
  }
  if (!on) return;
  A.time += dt;
  bleed();
  breatheMist(dt);
  circleWisps(dt);
});
