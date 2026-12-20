// Skinned GLB clip choice (ranger, iron, blademaster, frost knight, ghoul): death, casts, attack, walk, flinch.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GLB_HEROES, type GlbHeroKey, RIG_JOINTS } from '../data/hero-glb.ts';
import { ANIM, HERO_ANIM } from '../sim/anim-mode.ts';
import { createHeroGlbAnim, type HeroGlbAnim, type HeroGlbIn } from './hero-glb-anim.ts';

const DURS: Record<GlbHeroKey, Record<string, number>> = {
  hero: { Idle: 5.13, Walk: 0.9, Attack: 1.73, Cast: 2.53, Hit: 1.3, Die: 2.6 },
  blademaster: { Idle: 2.03, Walk: 0.63, Attack: 1.83, Spin: 1.9, Cast: 2.6, Hit: 1.23, Die: 2.43 },
  lichking: { Idle: 4, Walk: 1, WalkFast: 1, Attack: 1, Hit: 1, Slam: 2, Die: 2, Snap: 2 },
  iron: { Idle: 2.5, Walk: 1.1, Attack: 1.67, Slam: 1.3, Cast: 2.37, Hit: 0.97, Die: 2.3 },
  ghoul: { Idle: 6.1, Walk: 0.8, Attack: 2.33, Hit: 2.0, Die: 2.97 },
};
let nextId = 100;

function fresh(over: Partial<HeroGlbIn> = {}): HeroGlbIn {
  return {
    id: nextId++,
    alive: true,
    mode: ANIM.idle,
    mt: 0,
    shotT: 9,
    cd: 0,
    rate: 1,
    hitT: -99,
    time: 10,
    speed: 0,
    cast: -1,
    castT: 0,
    ...over,
  };
}

function makeHarness(key: GlbHeroKey, over: Partial<HeroGlbIn> = {}) {
  const spec = GLB_HEROES[key];
  const a: HeroGlbAnim = createHeroGlbAnim(spec);
  a.init(spec.clips.map((c) => DURS[key][c]));
  const k = fresh(over);
  const run = (n: number, dt = 1 / 60): void => {
    for (let i = 0; i < n; i++) {
      k.time += dt;
      a.step(k, dt);
    }
  };
  run(1);
  return { spec, a, k, run, dur: DURS[key] };
}

const sum = (w: Float32Array): number => w.reduce((acc, v) => acc + v, 0);

it.each(['blademaster', 'lichking'] as const)('%s lands on the damage tick at modified attack speed', (key) => {
  const h = makeHarness(key, { mode: ANIM.attack, rate: 0.63, cd: 0.22 });
  const index = h.a.idx.Attack;
  expect(h.a.t[index]).toBeLessThan(h.spec.attack.hit);
  h.k.shotT = 0;
  h.k.cd = 0.63;
  h.run(1, 1 / 30);
  expect(h.a.t[index]).toBeCloseTo(h.spec.attack.hit, 5);
});

describe('frost knight clip choice', () => {
  it('shows the initial clip at once with weights summing to 1 on both layers', () => {
    const { spec, a } = makeHarness('lichking', { mode: ANIM.move, speed: GLB_HEROES.lichking.walk.natural });
    expect(a.cur).toBe(a.idx[spec.walk.clip]);
    expect(a.w[0][a.idx[spec.walk.clip]]).toBeCloseTo(1);
    for (const w of a.w) expect(sum(w)).toBeCloseTo(1);
  });

  it('dies into Die at the sim death time, held on its last frame', () => {
    const { a, k, run, dur } = makeHarness('lichking');
    k.alive = false;
    k.mode = ANIM.die;
    k.mt = 0.5;
    run(1);
    expect(a.cur).toBe(a.idx.Die);
    expect(a.t[a.idx.Die]).toBeCloseTo(0.5);
    k.mt = 99;
    run(30);
    expect(a.t[a.idx.Die]).toBeLessThan(dur.Die);
    expect(a.w[0][a.idx.Die]).toBeCloseTo(1);
  });

  it('casts play from table start at table speed over any other state', () => {
    const spec = GLB_HEROES.lichking;
    for (const mode of [HERO_ANIM.frostnova, HERO_ANIM.raiseghoul, HERO_ANIM.frostwyrm]) {
      const c = spec.casts[mode];
      const { a } = makeHarness('lichking', { mode: ANIM.attack, cast: mode, castT: 0.2 });
      expect(a.cur).toBe(a.idx[c.clip]);
      expect(a.t[a.idx[c.clip]]).toBeCloseTo(c.start + 0.2 * c.speed);
    }
  });
});

describe('frost knight motion', () => {
  it('lands the attack blow on the sim shot and clamps walk speed rate', () => {
    const h = makeHarness('lichking', { mode: ANIM.attack, shotT: 0, cd: 1 });
    for (let i = 0; i < 120; i++) {
      h.k.shotT = (h.k.shotT + 1 / 60) % h.k.rate;
      h.k.cd = h.k.rate - h.k.shotT;
      h.run(1);
    }
    const per = h.dur.Attack / h.k.rate;
    expect(h.a.t[h.a.idx.Attack]).toBeCloseTo((h.spec.attack.hit + h.k.shotT * per) % h.dur.Attack, 1);

    const w = makeHarness('lichking', { mode: ANIM.move, speed: h.spec.walk.natural * 10 });
    const wc = w.a.idx[w.spec.walk.clip];
    const t0 = w.a.t[wc];
    w.run(6, 0.05);
    expect(w.a.t[wc] - t0).toBeCloseTo(0.3 * w.spec.walk.max);
  });

  it('flinches once when struck while idle and plays upper-body casts over walking legs', () => {
    const h = makeHarness('lichking');
    h.k.hitT = h.k.time;
    h.run(1);
    expect(h.a.cur).toBe(h.a.idx.Hit);
    h.run(Math.ceil(h.spec.hit.hold * 60) + 2);
    expect(h.a.cur).toBe(h.a.idx.Idle);
    h.k.hitT = h.k.time;
    h.run(1);
    expect(h.a.cur).toBe(h.a.idx.Idle);

    const m = makeHarness('lichking', {
      mode: ANIM.move,
      speed: h.spec.walk.natural,
      cast: HERO_ANIM.raiseghoul,
      castT: 0.1,
    });
    m.run(30);
    expect(m.a.cur).toBe(m.a.idx.Snap);
    expect(m.a.legs).toBe(m.a.idx[m.spec.walk.clip]);
    m.k.speed = 0;
    m.run(30);
    expect(m.a.legs).toBe(m.a.idx.Snap);
  });
});

describe('iron guard clip choice', () => {
  it('maps stomp to Slam and bulwark / unbowed to Cast timed to HERO_VIEW release', () => {
    const spec = GLB_HEROES.iron;
    for (const mode of [HERO_ANIM.stomp, HERO_ANIM.bulwark, HERO_ANIM.unbowed]) {
      const c = spec.casts[mode];
      const { a } = makeHarness('iron', { mode: ANIM.attack, cast: mode, castT: 0.25 });
      expect(a.cur).toBe(a.idx[c.clip]);
      expect(a.t[a.idx[c.clip]]).toBeCloseTo(c.start + 0.25 * c.speed);
    }
  });

  it('keeps legs walking during Cast while moving, full-body Slam on stomp', () => {
    const c = makeHarness('iron', {
      mode: ANIM.move,
      speed: GLB_HEROES.iron.walk.natural,
      cast: HERO_ANIM.bulwark,
      castT: 0.1,
    });
    c.run(30);
    expect(c.a.cur).toBe(c.a.idx.Cast);
    expect(c.a.legs).toBe(c.a.idx.Walk);

    const s = makeHarness('iron', {
      mode: ANIM.move,
      speed: GLB_HEROES.iron.walk.natural,
      cast: HERO_ANIM.stomp,
      castT: 0.1,
    });
    s.run(30);
    expect(s.a.cur).toBe(s.a.idx.Slam);
    expect(s.a.legs).toBe(s.a.idx.Slam);
  });

  it('syncs hammer attack impact to the sim blow and dies into Die', () => {
    const h = makeHarness('iron', { mode: ANIM.attack, rate: 1.15, shotT: 0, cd: 1.15 });
    for (let i = 0; i < 120; i++) {
      h.k.shotT = (h.k.shotT + 1 / 60) % h.k.rate;
      h.k.cd = h.k.rate - h.k.shotT;
      h.run(1);
    }
    const per = h.dur.Attack / h.k.rate;
    expect(h.a.t[h.a.idx.Attack]).toBeCloseTo((h.spec.attack.hit + h.k.shotT * per) % h.dur.Attack, 1);

    h.k.alive = false;
    h.k.mode = ANIM.die;
    h.k.mt = 0.8;
    h.run(1);
    expect(h.a.cur).toBe(h.a.idx.Die);
    expect(h.a.t[h.a.idx.Die]).toBeCloseTo(0.8);
  });
});

describe('ghoul summon clip choice', () => {
  it('pools multiple instances, sprints with clamped walk rate, syncs claw slash and dies cleanly', () => {
    expect(GLB_HEROES.ghoul.pool).toBeGreaterThanOrEqual(6);
    const h = makeHarness('ghoul', { mode: ANIM.attack, rate: 0.85, shotT: 0, cd: 0.85 });
    for (let i = 0; i < 120; i++) {
      h.k.shotT = (h.k.shotT + 1 / 60) % h.k.rate;
      h.k.cd = h.k.rate - h.k.shotT;
      h.run(1);
    }
    const per = h.dur.Attack / h.k.rate;
    expect(h.a.t[h.a.idx.Attack]).toBeCloseTo((h.spec.attack.hit + h.k.shotT * per) % h.dur.Attack, 1);

    h.k.mode = ANIM.move;
    h.k.speed = 4.5;
    h.run(20);
    expect(h.a.cur).toBe(h.a.idx.Walk);

    h.k.alive = false;
    h.k.mode = ANIM.die;
    h.k.mt = 1.2;
    h.run(1);
    expect(h.a.cur).toBe(h.a.idx.Die);
    expect(h.a.t[h.a.idx.Die]).toBeCloseTo(1.2);
  });
});

describe('ranger hero clip choice', () => {
  it('maps pierce / flare / dawn to upper-body Cast over walking legs and syncs bow shots', () => {
    const spec = GLB_HEROES.hero;
    for (const mode of [HERO_ANIM.pierce, HERO_ANIM.flare, HERO_ANIM.dawn]) {
      const c = spec.casts[mode];
      const m = makeHarness('hero', { mode: ANIM.move, speed: spec.walk.natural, cast: mode, castT: 0.2 });
      m.run(20);
      expect(m.a.cur).toBe(m.a.idx[c.clip]);
      expect(m.a.legs).toBe(m.a.idx.Walk);
      expect(m.a.t[m.a.idx[c.clip]]).toBeCloseTo(c.start + 0.2 * c.speed);
    }

    const h = makeHarness('hero', { mode: ANIM.attack, rate: 0.78, shotT: 0, cd: 0.78 });
    for (let i = 0; i < 120; i++) {
      h.k.shotT = (h.k.shotT + 1 / 60) % h.k.rate;
      h.k.cd = h.k.rate - h.k.shotT;
      h.run(1);
    }
    const per = h.dur.Attack / h.k.rate;
    expect(h.a.t[h.a.idx.Attack]).toBeCloseTo((h.spec.attack.hit + h.k.shotT * per) % h.dur.Attack, 1);
  });
});

describe('blademaster hero clip choice', () => {
  it('maps windwalk to upper-body Cast, dash to the forward Cast, loops bladestorm Spin, and syncs sword slash', () => {
    const spec = GLB_HEROES.blademaster;
    const w = makeHarness('blademaster', {
      mode: ANIM.move,
      speed: spec.walk.natural,
      cast: HERO_ANIM.windwalk,
      castT: 0.14,
    });
    w.run(20);
    expect(w.a.cur).toBe(w.a.idx.Cast);
    expect(w.a.legs).toBe(w.a.idx.Walk);

    const charge = makeHarness('blademaster', { cast: HERO_ANIM.dash, castT: 0.08 });
    expect(charge.a.cur).toBe(charge.a.idx.Cast);
    expect(charge.a.t[charge.a.cur]).toBeCloseTo(1.34);
    const bs = spec.casts[HERO_ANIM.bladestorm];
    const spin = makeHarness('blademaster', { cast: HERO_ANIM.bladestorm, castT: 4.5 });
    expect(spin.a.cur).toBe(spin.a.idx.Spin);
    expect(spin.a.t[spin.a.idx.Spin]).toBeCloseTo((bs.start + 4.5 * bs.speed) % spin.dur.Spin);

    const h = makeHarness('blademaster', { mode: ANIM.attack, rate: 0.82, shotT: 0, cd: 0.82 });
    for (let i = 0; i < 120; i++) {
      h.k.shotT = (h.k.shotT + 1 / 60) % h.k.rate;
      h.k.cd = h.k.rate - h.k.shotT;
      h.run(1);
    }
    const per = h.dur.Attack / h.k.rate;
    expect(h.a.t[h.a.idx.Attack]).toBeCloseTo((h.spec.attack.hit + h.k.shotT * per) % h.dur.Attack, 1);
  });
});

it('RIG_JOINTS is the joint count of the largest shipped rig', () => {
  const models = ['ranger', 'iron-guard', 'blademaster', 'frost-knight', 'ghoul'].map((k) => `models/${k}`);
  const joints = [...models, 'canyon/caldera', 'canyon/magma-colossus'].map((name) => {
    const b = readFileSync(new URL(`../assets/${name}.glb`, import.meta.url));
    const gltf = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { skins: { joints: number[] }[] };
    return gltf.skins[0].joints.length;
  });
  expect(Math.max(...joints)).toBe(RIG_JOINTS);
});
