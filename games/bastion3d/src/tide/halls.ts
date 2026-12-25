// The court's five landmarks: Tripo bodies, water that falls from their real lips and basins, veins that carry light
// and the lock of the vault.
import { positionLocal, smoothstep, texture, uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { COURT_POSTS } from '../data/court-wild.ts';
import type { HallId } from '../data/tide-lab.ts';
import { GU } from '../render/uniforms.ts';
import { groundY } from '../world/heights.ts';
import { tideModel } from './files.ts';
import { plunge, tide, vent, world } from './hall-water.ts';
import { glide, sat } from './lane.ts';
import { LUME, type Spray } from './spray.ts';
import { fallSkin, poolSkin } from './water-ink.ts';

type P3 = readonly [number, number, number];
/** A sheet of water: it leaves the lip a-b at `out` (units/s, x and z) and lands at height `to`. Model units. */
interface Fall {
  a: P3;
  b: P3;
  out: readonly [number, number];
  to: number;
}
interface Pool {
  at: P3;
  rx: number;
  rz: number;
}
/** Points on a rim: `n` sheets side by side round (x, z), from -span to span about the front. */
function rim(x: number, y: number, z: number, r: number, span: number, n: number, out: number, to: number): Fall[] {
  return Array.from({ length: n }, (_, k) => {
    const [p, q] = [k, k + 1].map((i) => ((i / n) * 2 - 1) * span);
    const mid = (p + q) / 2;
    const on = (a: number): P3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    return { a: on(p), b: on(q), out: [Math.cos(mid) * out, Math.sin(mid) * out] as const, to };
  });
}
const both = <V>(f: (side: number) => V): V[] => [f(1), f(-1)];
const FALLS: Partial<Record<HallId, Fall[]>> = {
  // off the crests of the two stone waves, over the terrace, down beside the stairs
  B1: both((k): Fall[] => [
    { a: [-0.06, -0.055, 0.16 * k], b: [-0.055, -0.06, 0.25 * k], out: [0.09, 0], to: -0.236 },
    { a: [0.128, -0.236, 0.145 * k], b: [0.128, -0.238, 0.24 * k], out: [0.07, 0], to: -0.37 },
  ]).flat(),
  // from the pearl to the shell under it, to the great shell, to the basin; four dolphins spout besides
  B3: [
    ...rim(-0.365, 0.25, 0, 0.062, 1.5, 5, 0.05, 0.166),
    ...rim(-0.3, 0.194, 0, 0.112, 1.15, 7, 0.09, 0.02),
    ...rim(-0.145, 0.047, 0, 0.194, 1.2, 11, 0.12, -0.235),
    ...both(
      (k): Fall => ({ a: [-0.21, 0.128, 0.196 * k], b: [-0.21, 0.128, 0.212 * k], out: [0.2, -0.12 * k], to: 0.02 }),
    ),
    ...both(
      (k): Fall => ({
        a: [-0.05, -0.045, 0.332 * k],
        b: [-0.05, -0.045, 0.352 * k],
        out: [0.42, -0.24 * k],
        to: -0.235,
      }),
    ),
  ],
};
const POOLS: Partial<Record<HallId, Pool[]>> = {
  B1: both((k): Pool[] => [
    { at: [0.04, -0.234, 0.195 * k], rx: 0.09, rz: 0.055 },
    { at: [0.2, -0.366, 0.195 * k], rx: 0.07, rz: 0.075 },
  ]).flat(),
  B3: [
    { at: [-0.3, 0.166, 0], rx: 0.1, rz: 0.1 },
    { at: [-0.145, 0.02, 0], rx: 0.165, rz: 0.165 },
    { at: [-0.04, -0.235, 0], rx: 0.322, rz: 0.322 },
  ],
};
const G = 1;

function fallGeometry(list: readonly Fall[], s: number): T.BufferGeometry {
  const [across, down] = [8, 14];
  const pos: number[] = [];
  const run: number[] = [];
  const index: number[] = [];
  list.forEach(({ a, b, out, to }, k) => {
    const time = Math.sqrt((2 * Math.max(0.01, a[1] - to)) / G);
    const wide = Math.hypot(b[0] - a[0], b[2] - a[2]) * s;
    const long = (a[1] - to) * s;
    const base = pos.length / 3;
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= across; i++) {
        const [u, v] = [i / across, (j / down) * time];
        // a falling sheet draws together
        const e = 0.5 + (u - 0.5) * (1 - 0.18 * (j / down));
        const y = a[1] + (b[1] - a[1]) * e - (G * v * v) / 2;
        pos.push(a[0] + (b[0] - a[0]) * e + out[0] * v, y, a[2] + (b[2] - a[2]) * e + out[1] * v);
        run.push((a[1] - y) * s + 0.02, u * wide + k * 3, k * 5.3, long);
      }
    for (let j = 0; j < down; j++)
      for (let i = 0; i < across; i++) {
        const p = base + j * (across + 1) + i;
        index.push(p, p + 1, p + across + 1, p + 1, p + across + 2, p + across + 1);
      }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aRun', new T.Float32BufferAttribute(run, 4));
  return geo.setIndex(index);
}
function poolGeometry(list: readonly Pool[], s: number): T.BufferGeometry {
  const pos: number[] = [];
  const run: number[] = [];
  const index: number[] = [];
  list.forEach(({ at, rx, rz }, k) => {
    const base = pos.length / 3;
    pos.push(...at);
    run.push(0, 0, k * 4, 1);
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      pos.push(at[0] + Math.cos(a) * rx, at[1], at[2] + Math.sin(a) * rz);
      run.push(Math.cos(a) * rx * s, Math.sin(a) * rz * s, k * 4, 1);
      if (i < n) index.push(base, base + i + 2, base + i + 1);
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aRun', new T.Float32BufferAttribute(run, 4));
  return geo.setIndex(index);
}

const LOW = 0.49;
/** Sea-green parts of the painting carry light; `wake` 0..1 lets it climb from the foot, or -1: always lit, faint. */
function veins(src: T.MeshStandardMaterial, time: T.Node<'float'>, wake: ReturnType<typeof uniform<'float', number>>) {
  const m = new T.MeshStandardNodeMaterial();
  Object.assign(m, {
    map: src.map,
    normalMap: src.normalMap,
    roughnessMap: src.roughnessMap,
    metalnessMap: src.metalnessMap,
  });
  m.roughness = src.roughness;
  m.metalness = src.metalness;
  m.side = src.side;
  if (!src.map) return m;
  const ink = texture(src.map);
  const sea = smoothstep(0.05, 0.22, ink.g.add(ink.b).mul(0.5).sub(ink.r.mul(1.15)));
  const y = positionLocal.y;
  // asleep, not even the foot is lit
  const reach = smoothstep(0, 0.12, wake.mul(1.25).sub(y.add(LOW))).mul(smoothstep(0, 0.05, wake));
  const pulse = y.mul(17).sub(time.mul(2.6)).sin().mul(0.5).add(0.5).pow(2).mul(1.5).add(0.45);
  const idle = GU.uNight.mul(0.75).add(0.1);
  m.emissiveNode = ink.rgb.mul(sea).mul(idle.add(reach.mul(pulse).mul(2.4)));
  return m;
}

/** One landmark. `opened`, `stirred`: seconds since its lock turned or its veins woke, -1: not yet. */
export class Hall {
  readonly group = new T.Group();
  readonly id: HallId;
  readonly s: number;
  x = 0;
  z = 0;
  top = 0;
  opened = -1;
  stirred = -1;
  private readonly wake: ReturnType<typeof uniform<'float', number>>;
  private readonly foot: number;
  private readonly lock: T.Object3D | undefined;

  constructor(id: HallId, s: number, time: T.Node<'float'>, falls: T.Material, pools: T.Material) {
    this.id = id;
    this.s = s;
    this.wake = uniform(id === 'B5' ? 0 : -1);
    const { group, wake } = this;
    const model = tideModel(id).scene.clone();
    model.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
        o.material = veins(o.material, time, wake);
    });
    group.add(model);
    this.foot = new T.Box3().setFromObject(model).min.y;
    group.scale.setScalar(s);
    const add = (geo: T.BufferGeometry, mat: T.Material, order: number) => {
      const mesh = new T.Mesh(geo, mat);
      mesh.renderOrder = order;
      group.add(mesh);
    };
    const [f, p] = [FALLS[id], POOLS[id]];
    if (p) add(poolGeometry(p, s), pools, 2);
    if (f) add(fallGeometry(f, s), falls, 3);
    if (id === 'B4') this.lock = pivot(group, model);
  }
  /** `top`: height its name hangs at. */
  place(x: number, z: number, top: number, yaw = 0): void {
    this.group.rotation.y = yaw - Math.PI / 2;
    Object.assign(this, { x, z, top });
    this.group.position.set(x, groundY(x, z) - this.foot * this.s - 0.06, z);
  }
  frame(dt: number, spray: Spray): void {
    if (this.opened >= 0) this.opened += dt;
    if (this.stirred >= 0) this.stirred += dt;
    this.alive[this.id](spray, dt);
  }
  /** What moves at it. */
  private readonly alive: Record<HallId, (spray: Spray, dt: number) => void> = {
    B1: (spray) => {
      for (const k of [-1, 1]) plunge(this, spray, [0.2, -0.36, 0.195 * k], 0.05, 3);
    },
    B2: (spray) => tide(this, spray),
    B3: (spray) => plunge(this, spray, [-0.04, -0.235, 0], 0.2, 7),
    B4: (spray) => this.unlock(spray),
    B5: (spray, dt) => {
      const awake = this.stirred < 0 ? 0 : sat(this.stirred / 2.4);
      this.wake.value += (awake - this.wake.value) * Math.min(1, dt * 6);
      if (this.stirred > 0) this.crest(spray);
    },
  };
  private unlock(spray: Spray): void {
    const t = this.opened;
    if (!this.lock) return;
    // a quarter back, a click, half a turn on, a click, then it runs free and comes to rest
    const turn = t < 0 ? 0 : -1.57 * glide(t / 0.55) + 3.93 * glide((t - 0.85) / 0.75) + 9.42 * glide((t - 1.9) / 1.2);
    this.lock.rotation.x = turn;
    if (t < 0) return;
    const [x, y, z] = world(this, [0.36, -0.142, 0]);
    // a click, a click, and the last one that lets it stand open
    for (const [at, size, fade] of [
      [0.55, 4, 7],
      [1.6, 4, 7],
      [3.1, 9, 2],
    ]) {
      const a = t - at;
      if (a <= 0 || a >= 1.2) continue;
      spray.halo(x, y, z, size, Math.exp(-a * fade), LUME);
      vent(spray, x, y, z, a, at);
    }
    if (t > 3.1) spray.halo(x, y, z, 5.2, 0.32 + 0.08 * Math.sin(t * 2.2), LUME);
  }
  private crest(spray: Spray): void {
    const a = this.stirred - 2.1;
    const [x, y, z] = world(this, [0, 0.47, 0]);
    if (a <= 0) return;
    spray.halo(x, y, z, 5, 0.35 + 0.65 * Math.exp(-a * 3), LUME);
    for (let i = 0; i < 12; i++) {
      const u = (a * 0.4 + i / 12) % 1;
      const turn = i * 2.4 + u * 5;
      const r = 1.9 * (1 - u * 0.8);
      spray.melt.gob(
        x + Math.cos(turn) * r,
        y - 8 + u * 8,
        z + Math.sin(turn) * r,
        0,
        3,
        0,
        0.17 * Math.sin(u * 3.14),
        0.7,
      );
    }
  }
}
/** Each landmark once, made on first request; the sheets and pools share their water. */
export class HallKit {
  private readonly made = new Map<HallId, Hall>();
  private readonly time: T.Node<'float'>;
  private readonly falls: T.Material;
  private readonly pools: T.Material;
  constructor(time: T.Node<'float'>) {
    this.time = time;
    this.falls = fallSkin(time);
    this.pools = poolSkin(time);
  }
  hall(id: HallId): Hall {
    let h = this.made.get(id);
    if (!h) {
      const s = SCALE.get(id) ?? 1;
      h = new Hall(id, s, this.time, this.falls, this.pools);
      this.made.set(id, h);
    }
    return h;
  }
}
const SCALE = new Map<HallId, number>(Object.values(COURT_POSTS).map((p) => [p.model, p.s]));
/** Puts the lock on a pivot of its own: compression may have moved its origin. */
function pivot(group: T.Group, model: T.Object3D): T.Object3D | undefined {
  const lock = model.getObjectByName('lock');
  if (!lock) return;
  const hub = new T.Group();
  hub.position.set(0, -0.142, 0);
  group.add(hub);
  group.updateMatrixWorld(true);
  hub.attach(lock);
  return hub;
}
