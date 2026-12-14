// inView (flattened side planes) never culls what three's frustum-sphere test at groundY + 1 keeps, over random points
// and camera poses on a relief map; reports its false-positive rate and times 3000 calls against the sphere test.
import { rng } from '@wc3dev/core';
import { Frustum, Matrix4, PerspectiveCamera, Sphere } from 'three/webgpu';
import { beforeAll, expect, test } from 'vitest';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { CAMERA, STAGE, ZOMBIE_VIEW } from '../data/view.ts';
import { UNIT_VIEW } from '../data/view-units.ts';
import { newGame } from '../sim/game.ts';
import { HALF } from '../world/grid.ts';
import { groundY, RELIEF_SPAN } from '../world/heights.ts';
import { inView, inViewUpdate } from './in-view.ts';

const HIGH: MapSpec = { ...DEFAULT_MAP, seed: 7, size: 'small', relief: 'highland' };
const r = rng(102);
const cam = new PerspectiveCamera(STAGE.camera.fov, 1, STAGE.camera.near, STAGE.camera.far);
const frustum = new Frustum();
const pm = new Matrix4();
const sph = new Sphere();
const span = (lo: number, hi: number): number => lo + r() * (hi - lo);

beforeAll(() => newGame(1, 7, HIGH));

/** The previous inView: three's sphere test 1 m above the ground. */
function sphereInView(x: number, z: number, rad: number): boolean {
  sph.center.set(x, groundY(x, z) + 1, z);
  sph.radius = rad;
  return frustum.intersectsSphere(sph);
}

function aim(): void {
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  frustum.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  inViewUpdate(frustum);
}

/** A pose the RTS camera can take (camera.ts camUpdate), on a tall narrow to ultrawide window. */
function gamePose(): void {
  const dist = span(CAMERA.minDist, CAMERA.maxDist);
  const t = Math.min(1, Math.max(0, (dist - CAMERA.zoomNear) / (CAMERA.zoomFar - CAMERA.zoomNear)));
  const pitch = CAMERA.pitchNear + (CAMERA.pitchFar - CAMERA.pitchNear) * t * t * (3 - 2 * t);
  const yaw = span(0, Math.PI * 2);
  const tx = span(-HALF, HALF);
  const tz = span(-HALF, HALF);
  cam.aspect = span(0.45, 2.4);
  const c = Math.cos(pitch) * dist;
  cam.position.set(tx + Math.sin(yaw) * c, Math.sin(pitch) * dist, tz + Math.cos(yaw) * c);
  cam.lookAt(tx, CAMERA.lookY, tz);
  aim();
}

/** Any pose (debug pose, shake): anywhere above or below the relief, looking anywhere. */
function anyPose(): void {
  cam.aspect = span(0.45, 2.4);
  cam.position.set(span(-HALF, HALF), span(RELIEF_SPAN.lo - 5, 150), span(-HALF, HALF));
  cam.lookAt(span(-HALF, HALF), span(RELIEF_SPAN.lo - 5, 20), span(-HALF, HALF));
  aim();
}

const RADII = [ZOMBIE_VIEW.seen, UNIT_VIEW.seen, 0.5, 6];
/** Counts over random points for one pose: [kept by the sphere test, kept by inView, kept by inView only]. */
function compare(n: number, out: number[]): number {
  let missed = 0;
  for (let i = 0; i < n; i++) {
    const x = span(-HALF - 20, HALF + 20);
    const z = span(-HALF - 20, HALF + 20);
    const rad = RADII[i % RADII.length];
    const old = sphereInView(x, z, rad);
    const now = inView(x, z, rad);
    if (old && !now) missed++;
    out[0] += +old;
    out[1] += +now;
    out[2] += +(now && !old);
  }
  return missed;
}

test('the map has relief, so the height span is exercised', () => {
  expect(RELIEF_SPAN.hi).toBeGreaterThan(RELIEF_SPAN.lo);
});

test('superset: inView keeps everything the sphere test keeps, at game poses and any pose', () => {
  const game = [0, 0, 0];
  const any = [0, 0, 0];
  let missed = 0;
  for (let p = 0; p < 400; p++) {
    gamePose();
    missed += compare(2000, game);
    anyPose();
    missed += compare(500, any);
  }
  expect(missed).toBe(0);
  expect(game[0]).toBeGreaterThan(0);
  console.info(
    `inView false positives: game poses ${((100 * game[2]) / game[1]).toFixed(1)}% of ${game[1]} kept;`,
    `any pose ${((100 * any[2]) / any[1]).toFixed(1)}% of ${any[1]} kept`,
  );
});

function timeCalls(f: (x: number, z: number, rad: number) => boolean, xs: Float64Array, zs: Float64Array): number {
  const times: number[] = [];
  let kept = 0;
  for (let rep = 0; rep < 200; rep++) {
    const t0 = performance.now();
    for (let i = 0; i < xs.length; i++) kept += +f(xs[i], zs[i], ZOMBIE_VIEW.seen);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  expect(kept).toBeGreaterThan(0);
  return times[times.length >> 1];
}

test('3000 calls cost less than the sphere test', () => {
  gamePose();
  const xs = new Float64Array(3000);
  const zs = new Float64Array(3000);
  for (let i = 0; i < xs.length; i++) {
    xs[i] = span(-HALF, HALF);
    zs[i] = span(-HALF, HALF);
  }
  timeCalls(sphereInView, xs, zs);
  timeCalls(inView, xs, zs);
  const before = timeCalls(sphereInView, xs, zs);
  const after = timeCalls(inView, xs, zs);
  console.info(`3000 calls, median: sphere ${(before * 1000).toFixed(1)} µs, flat ${(after * 1000).toFixed(1)} µs`);
  expect(after).toBeLessThan(before);
});
