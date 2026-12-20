// The frost knight's summoning effects: the rune circle turning under the knight's feet and round every rising ghoul,
// and the sky gate the Frost Wyrm comes out of, with lightning. Meshes: summon-pools.ts.
import { TAU } from '@wc3dev/core';
import { burst } from '@wc3dev/render';
import { flightFloor } from '../boss/wyrm-clearance.ts';
import { BURSTS } from '../data/fx.ts';
import { FROST_LIGHT, GATE_FX, SUMMON_FX, WYRM_FLIGHT } from '../data/summon-fx.ts';
import { SOUL_LOOK } from '../data/summon-growth.ts';
import { fxFlash, onFxStep } from '../fx/fx.ts';
import { FX, fxDust, R, randIn } from '../fx/particles.ts';
import { camera } from '../render/render.ts';
import { crownHeight } from '../trees/trees.ts';
import { groundY } from '../world/heights.ts';
import { fxIceShards } from './lich-ice-fx.ts';
import {
  summonBeams,
  summonBolts,
  summonCircles,
  summonFrosts,
  summonGates,
  summonPools,
  summonWalls,
} from './summon-pools.ts';
import { soulStacks } from './summon-souls.ts';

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
function fxFrostPatch(x: number, z: number, r: number, life: number): void {
  const a = R() * TAU;
  const dx = Math.sin(a);
  summonFrosts.fire({ x, y: groundY(x, z) + 0.06, z, dx, dy: 0, dz: Math.cos(a), sx: r, sy: 1, sz: r, life });
}

function circle(x: number, z: number, r: number, life: number): void {
  summonCircles.fire({ x, y: groundY(x, z) + SUMMON_FX.y, z, dx: 0, dy: 0, dz: 1, sx: r, sy: 1, sz: r, life });
}
function wall(x: number, z: number, r: number, h: number, vy: number, life: number, seed: number): void {
  summonWalls.fire({ x, y: groundY(x, z) + 0.05, z, dx: 0, dy: 0, dz: 1, sx: r, sy: h, sz: r, vy, life }, seed);
}

function beam(x: number, z: number, r: number, h: number, life: number): void {
  summonBeams.fire({ x, y: groundY(x, z), z, dx: 0, dy: 0, dz: 1, sx: r, sy: h, sz: r, life });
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
  const growth = 1 + soulStacks() * SOUL_LOOK.size;
  const facing = Math.atan2(GATE.cx, GATE.cz);
  GATE.y = Math.max(
    flightFloor(GATE.x, GATE.z, gy, facing, 0, growth, crownHeight) + WYRM_FLIGHT.gateGap,
    gy + Math.min(GATE_FX.hMax, Math.max(GATE_FX.hMin, dist * GATE_FX.h)),
  );
  // the disc's axis leans half way from straight up to the camera
  const { x: px, y, z: pz, cx, cz } = GATE;
  summonGates.fire({ x: px, y, z: pz, dx: cx, dy: -1, dz: cz, sx: r, sy: 1, sz: r, life: GATE_FX.life });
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
  const a = R() * TAU;
  const d = randIn(B.ring);
  const x = footX + Math.sin(a) * d;
  const z = footZ + Math.cos(a) * d;
  const y = groundY(x, z);
  const dx = x - GATE.x;
  const dy = y - GATE.y;
  const dz = z - GATE.z;
  const len = Math.hypot(dx, dy, dz);
  const sx = R() < 0.5 ? B.w : -B.w;
  summonBolts.fire({
    x: GATE.x,
    y: GATE.y,
    z: GATE.z,
    dx,
    dy,
    dz,
    sx,
    sy: B.w,
    sz: len,
    life: B.life * (0.8 + R() * 0.5),
  });
  fxFrostPatch(x, z, B.frost, 2.4);
  fxIceShards(x, y + 0.1, z, B.shards, 2.6, 2.6);
  fxDust(x, z, 3, 1.2, 0.5, 0.7);
}

/** New game: nothing left. */
export function summonFxReset(): void {
  for (const p of summonPools) p.clear();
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
  for (let i = 0; i < summonPools.length; i++) summonPools[i].step(dt);
});
