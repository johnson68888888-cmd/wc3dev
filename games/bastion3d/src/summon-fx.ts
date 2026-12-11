// The frost knight's summoning effects: the rune circle turning under the knight's feet and round every rising ghoul,
// and the sky gate the Frost Wyrm comes out of, with lightning. Meshes join `scene` at load so warmUp() compiles them.
import { burst, FxInstances } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { BURSTS } from './data/fx.ts';
import { FROST_LIGHT, GATE_FX, SUMMON_FX } from './data/summon-fx.ts';
import { fxFlash, onFxStep } from './fx.ts';
import { groundY } from './heights.ts';
import { fxIceShards } from './lich-ice-fx.ts';
import { FX, fxDust, R } from './particles.ts';
import { camera, scene } from './render.ts';
import { discGeo, pillarGeo } from './skill-mats.ts';
import { SPELL } from './spell-mats.ts';

const TURN = Math.PI * 2;
const easeOut = (k: number): number => 1 - (1 - Math.min(1, k)) ** 3;

const spread = (t: number, k: Float32Array): void => {
  k[0] = k[2] = 0.3 + 0.7 * easeOut(t / 0.14);
};
const tear = (t: number, k: Float32Array): void => {
  const open = easeOut(t / 0.13);
  const shut = Math.min(1, (1 - t) / 0.16);
  k[0] = k[2] = Math.max(0.01, open * shut * shut);
};

/** Sideways offsets of a lightning bolt along its length. */
const ZIG = [0, 0.16, -0.2, 0.07, 0.24, -0.13, -0.05, 0.18, -0.1, 0.04, 0];
/** One ribbon of a bolt along +z (0..1); u runs across it. */
function ribbon(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(0.24, 1, 1, ZIG.length - 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + ZIG[i >> 1]);
  return g;
}
const boltGeo = (): THREE.BufferGeometry => mergeGeometries([ribbon(), ribbon().rotateZ(Math.PI / 2)]);

const circles = new FxInstances(discGeo(), SPELL.circle, 16, spread);
const walls = new FxInstances(pillarGeo(), SPELL.wall, 24);
const gates = new FxInstances(discGeo(), SPELL.gate, 2, tear);
const beams = new FxInstances(pillarGeo(), SPELL.beam, 12);
const bolts = new FxInstances(boltGeo(), SPELL.bolt, 16);
const frosts = new FxInstances(discGeo(), SPELL.frost, 48);
const pools = [frosts, circles, walls, gates, beams, bolts];
for (let i = 0; i < pools.length; i++) {
  pools[i].mesh.renderOrder = 2 + i * 0.1;
  scene.add(pools[i].mesh);
}

/** Where the latest sky gate hangs, and the way (unit, level) from it toward the camera. */
export const GATE = { x: 0, y: 0, z: 0, cx: 0, cz: 1 };

let clock = 99;
let circleAt = -99;
let gateAt = -99;
let boltsLeft = 0;
let boltT = 0;
let footX = 0;
let footZ = 0;

/** A patch of frost on the ground, `r` wide, that melts after `life` s. */
export function fxFrostPatch(x: number, z: number, r: number, life: number, y = 0.06): void {
  const a = R() * TURN;
  const dx = Math.sin(a);
  frosts.fire({ x, y: groundY(x, z) + y, z, dx, dy: 0, dz: Math.cos(a), sx: r, sy: 1, sz: r, life });
}

function circle(x: number, z: number, r: number, life: number): void {
  circles.fire({ x, y: groundY(x, z) + SUMMON_FX.y, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life });
}
function wall(x: number, z: number, r: number, h: number, vy: number, life: number, seed: number): void {
  walls.fire({ x, y: groundY(x, z) + 0.05, z, dx: 0, dy: 0, dz: 1, sx: r, sy: h, sz: r, vy, life }, seed);
}

function beam(x: number, z: number, r: number, h: number, life: number): void {
  beams.fire({ x, y: groundY(x, z), z, dx: 0, dy: 0, dz: 1, sx: r, sy: h, sz: r, life });
}

/** Raise Ghouls is being cast at (x, z): the circle opens under the knight's feet (once per cast). */
export function fxSummonCharge(x: number, z: number): void {
  if (clock - circleAt < SUMMON_FX.again) return;
  circleAt = clock;
  const C = SUMMON_FX.charge;
  circle(x, z, SUMMON_FX.r, SUMMON_FX.life);
  wall(x, z, C.r, C.h, C.climb, C.life, 0.2);
}

/** Raise Ghouls goes off: rune rings climb round the knight, souls fly up. */
export function fxSummonBurst(x: number, z: number): void {
  const W = SUMMON_FX.walls;
  for (let i = 0; i < W.length; i++) wall(x, z, W[i][0], W[i][1], W[i][2], W[i][3], i % 2 ? 0.8 : 0.3);
  const y = groundY(x, z);
  burst(FX.souls, x, y + 0.2, z, SUMMON_FX.souls, BURSTS.souls, 1.2);
  fxFlash(x, y + SUMMON_FX.flash[0], z, SUMMON_FX.flash[1], FROST_LIGHT.flash);
}

/** A ghoul climbs out of the ground at (x, z). */
export function fxGhoulRise(x: number, z: number): void {
  const g = SUMMON_FX.ghoul;
  circle(x, z, g.r, g.life);
  beam(x, z, g.beamR, g.beamH, g.beamLife);
  fxDust(x, z, g.dust, 1.1, 0.7, 1);
  burst(FX.souls, x, groundY(x, z) + 0.1, z, g.souls, BURSTS.souls);
}

/** Summon Frost Wyrm is being cast at (x, z): the sky gate tears open over a circle on the ground (once per cast). */
export function fxGateCharge(x: number, z: number): void {
  if (clock - gateAt < SUMMON_FX.again) return;
  gateAt = clock;
  const gy = groundY(x, z);
  const vx = camera.position.x - x;
  const vz = camera.position.z - z;
  const level = Math.hypot(vx, vz) || 1;
  const dist = Math.hypot(level, camera.position.y - gy);
  const r = Math.min(GATE_FX.rMax, Math.max(GATE_FX.rMin, dist * GATE_FX.r));
  GATE.cx = vx / level;
  GATE.cz = vz / level;
  GATE.x = x - GATE.cx * r * GATE_FX.back;
  GATE.z = z - GATE.cz * r * GATE_FX.back;
  GATE.y = gy + Math.min(GATE_FX.hMax, Math.max(GATE_FX.hMin, dist * GATE_FX.h));
  // the disc's axis leans half way from straight up to the camera
  const { x: px, y, z: pz, cx, cz } = GATE;
  gates.fire({ x: px, y, z: pz, dx: cx, dy: -1, dz: cz, sx: r, sy: 1, sz: r, life: GATE_FX.life });
  circle(x, z, GATE_FX.ground, SUMMON_FX.life);
  footX = x;
  footZ = z;
}

/** Summon Frost Wyrm goes off: light falls from the gate, lightning strikes round the knight, ice rains down. */
export function fxGateBurst(x: number, z: number): void {
  const gy = groundY(x, z);
  beam(x, z, GATE_FX.beam.r, GATE.y - gy + 2, GATE_FX.beam.life);
  wall(x, z, SUMMON_FX.walls[0][0], SUMMON_FX.walls[0][1], SUMMON_FX.walls[0][2], SUMMON_FX.walls[0][3], 0.3);
  for (let i = 0; i < GATE_FX.bolts.first; i++) strikeGround();
  boltsLeft = GATE_FX.bolts.more;
  boltT = GATE_FX.bolts.gap;
  fxIceShards(GATE.x, GATE.y, GATE.z, GATE_FX.snow, 4, -2.4);
  fxFlash(x, gy + GATE_FX.flash[0], z, GATE_FX.flash[1], FROST_LIGHT.flash);
}

/** One bolt from the gate to the ground somewhere round the knight, leaving frost. */
function strikeGround(): void {
  const B = GATE_FX.bolts;
  const a = R() * TURN;
  const d = B.ring[0] + R() * (B.ring[1] - B.ring[0]);
  const x = footX + Math.sin(a) * d;
  const z = footZ + Math.cos(a) * d;
  const y = groundY(x, z);
  const dx = x - GATE.x;
  const dy = y - GATE.y;
  const dz = z - GATE.z;
  const len = Math.hypot(dx, dy, dz);
  const sx = R() < 0.5 ? B.w : -B.w;
  bolts.fire({ x: GATE.x, y: GATE.y, z: GATE.z, dx, dy, dz, sx, sy: B.w, sz: len, life: B.life * (0.8 + R() * 0.5) });
  fxFrostPatch(x, z, B.frost, 2.4);
  fxIceShards(x, y + 0.1, z, B.shards, 2.6, 2.6);
  fxDust(x, z, 3, 1.2, 0.5, 0.7);
}

/** New game: nothing left. */
export function summonFxReset(): void {
  for (const p of pools) p.clear();
  boltsLeft = 0;
  circleAt = gateAt = -99;
}

onFxStep((dt) => {
  clock += dt;
  if (boltsLeft > 0) {
    boltT -= dt;
    if (boltT <= 0) {
      boltT = GATE_FX.bolts.gap * (0.6 + R() * 0.8);
      boltsLeft--;
      strikeGround();
    }
  }
  for (let i = 0; i < pools.length; i++) pools[i].step(dt);
});
