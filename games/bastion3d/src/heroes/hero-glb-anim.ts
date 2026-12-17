// Skinned GLB hero clip choice (view only, no three): picks mocap clips, times and cross-fade weights per hero.

import type { GlbHeroSpec } from '../data/hero-glb.ts';
import { ANIM } from '../sim/anim-mode.ts';

/** What a GLB hero's soldier is doing this frame. */
export interface HeroGlbIn {
  id: number;
  alive: boolean;
  /** Soldier.mode (anim-mode.ts ANIM) and its time s */
  mode: number;
  mt: number;
  /** s since the last blow, the attack cooldown left and the attack period (s) */
  shotT: number;
  cd: number;
  rate: number;
  /** game time of the last hit taken, and now */
  hitT: number;
  time: number;
  /** drawn ground speed, m/s */
  speed: number;
  /** playing crowd cast mode (hero-view.ts heroCastMode, -1 none) and s into it */
  cast: number;
  castT: number;
}

/** Per-hero clip state read by hero-glb-view.ts (zero per-frame heap allocations). */
export interface HeroGlbAnim {
  readonly t: Float32Array;
  readonly w: readonly [Float32Array, Float32Array];
  readonly dur: Float32Array;
  readonly idx: Readonly<Record<string, number>>;
  cur: number;
  legs: number;
  init(durs: ArrayLike<number>): void;
  step(k: HeroGlbIn, dt: number): void;
}

interface Ctx {
  spec: GlbHeroSpec;
  n: number;
  idx: Record<string, number>;
  cIdle: number;
  cWalk: number;
  cAtk: number;
  cHit: number;
  cDie: number;
  upperSet: Set<number>;
  strikeSet: Set<number>;
  castSet: Set<number>;
  raw: [Float32Array, Float32Array];
  id: number;
  lastHit: number;
  hitUntil: number;
  state: HeroGlbAnim;
}

function pick(c: Ctx, k: HeroGlbIn): number {
  if (!k.alive) return c.cDie;
  const cast = c.spec.casts[k.cast];
  if (cast) return c.idx[cast.clip];
  if (k.mode === ANIM.attack) return c.cAtk;
  if (k.mode === ANIM.move) return c.cWalk;
  const H = c.spec.hit;
  if (k.hitT !== c.lastHit && k.time - k.hitT < H.window && k.time > c.hitUntil + H.gap) c.hitUntil = k.time + H.hold;
  c.lastHit = k.hitT;
  return k.time < c.hitUntil ? c.cHit : c.cIdle;
}

function attackTime(c: Ctx, k: HeroGlbIn, dt: number): number {
  const A = c.spec.attack;
  const d = c.state.dur[c.cAtk];
  const rate = Math.max(A.minRate, k.rate);
  if (c.spec.name === 'ranger' && k.shotT === 0) return A.hit;
  const per = d / rate;
  if (
    c.spec.name === 'iron-guard' ||
    c.spec.name === 'ranger' ||
    c.spec.name === 'blademaster' ||
    c.spec.name === 'frost-knight'
  ) {
    const age = k.shotT < rate * 0.5 ? k.shotT : -Math.max(0, k.cd);
    const clock = A.hit + age * per;
    return k.shotT >= rate ? Math.max(0, clock) : (clock + d) % d;
  }
  const want = k.shotT < rate ? A.hit + k.shotT * per : A.hit - Math.max(0, k.cd) * per;
  const cur = c.state.t[c.cAtk];
  let err = (want - cur) % d;
  if (err > d / 2) err -= d;
  if (err < -d / 2) err += d;
  return (cur + dt * per + err * Math.min(1, dt * A.catchUp) + d) % d;
}

function advance(c: Ctx, clip: number, k: HeroGlbIn, dt: number): void {
  const t = c.state.t;
  const d = c.state.dur[clip];
  const end = d - 1e-3;
  const cast = c.spec.casts[k.cast];
  if (cast && clip === c.idx[cast.clip]) {
    const raw = cast.start + k.castT * cast.speed;
    t[clip] = cast.loop ? raw % d : Math.min(end, raw);
  } else if (clip === c.cDie) t[clip] = Math.min(end, k.mt);
  else if (clip === c.cHit) t[clip] = Math.min(end, t[clip] + dt);
  else if (clip === c.cAtk) t[clip] = attackTime(c, k, dt);
  else if (clip === c.cWalk) {
    const W = c.spec.walk;
    t[clip] = (t[clip] + dt * Math.min(W.max, Math.max(W.min, k.speed / W.natural))) % d;
  } else t[clip] = (t[clip] + dt) % d;
}

function blend(c: Ctx, layer: number, want: number, dt: number): void {
  const F = c.spec.fade;
  const fade = c.strikeSet.has(want) ? F.strike : c.castSet.has(want) ? F.cast : F.other;
  const rl = c.raw[layer];
  const out = c.state.w[layer];
  const step = dt / fade;
  let sum = 0;
  for (let i = 0; i < c.n; i++) {
    const to = i === want ? 1 : 0;
    rl[i] += Math.sign(to - rl[i]) * Math.min(Math.abs(to - rl[i]), step);
    sum += rl[i];
  }
  for (let i = 0; i < c.n; i++) out[i] = rl[i] / sum;
}

function restart(c: Ctx, k: HeroGlbIn, clip: number): void {
  c.id = k.id;
  c.lastHit = k.hitT;
  c.hitUntil = -99;
  c.state.t.fill(0);
  for (const rl of c.raw) {
    rl.fill(0);
    rl[clip] = 1;
  }
  c.state.cur = clip;
}

function stepCtx(c: Ctx, k: HeroGlbIn, dt: number): void {
  const clip = pick(c, k);
  if (k.id !== c.id) restart(c, k, clip);
  if (clip !== c.state.cur) {
    const A = c.spec.attack;
    if (clip === c.cHit) c.state.t[clip] = 0;
    if (clip === c.cAtk && c.raw[0][clip] < 0.01) c.state.t[clip] = k.shotT < k.rate ? A.hit - A.lead : A.fresh;
    c.state.cur = clip;
  }
  advance(c, clip, k, dt);
  c.state.legs = c.upperSet.has(clip) && k.speed > c.spec.moving ? c.cWalk : clip;
  if (c.state.legs !== clip) advance(c, c.state.legs, k, dt);
  blend(c, 0, c.state.legs, dt);
  blend(c, 1, clip, dt);
}

/** Builds a self-contained two-layer clip state machine for one GLB hero spec. */
export function createHeroGlbAnim(spec: GlbHeroSpec): HeroGlbAnim {
  const n = spec.clips.length;
  const idx = Object.fromEntries(spec.clips.map((c, i) => [c, i])) as Record<string, number>;
  const cIdle = idx.Idle;
  const t = new Float32Array(n);
  const w: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)];
  const dur = new Float32Array(n).fill(1);
  const state: HeroGlbAnim = {
    t,
    w,
    dur,
    idx,
    cur: cIdle,
    legs: cIdle,
    init(durs: ArrayLike<number>): void {
      for (let i = 0; i < n; i++) dur[i] = durs[i];
    },
    step(k: HeroGlbIn, dt: number): void {
      stepCtx(ctx, k, dt);
    },
  };
  const ctx: Ctx = {
    spec,
    n,
    idx,
    cIdle,
    cWalk: idx[spec.walk.clip],
    cAtk: idx.Attack,
    cHit: idx.Hit,
    cDie: idx.Die,
    upperSet: new Set(spec.upperOnly.map((c) => idx[c])),
    strikeSet: new Set([idx.Attack, idx.Slam].filter((x) => x !== undefined)),
    castSet: new Set([idx.Die, ...Object.values(spec.casts).map((c) => idx[c.clip])].filter((x) => x !== undefined)),
    raw: [new Float32Array(n), new Float32Array(n)],
    id: -1,
    lastHit: -99,
    hitUntil: -99,
    state,
  };
  return state;
}
