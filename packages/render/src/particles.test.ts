// Particle pools: pointPools table, emit ring wrap, burst ranges, jet direction, gravity / drag / floor bounce, fade in
// and out, dead rows replaced by the last, live count drawn and uploaded, hidden and idle when empty.
import { AdditiveBlending, Color } from 'three/webgpu';
import { describe, expect, it, test } from 'vitest';
import { burst, emit, jet, makePoints, motion, stepPoints } from './particles.ts';
import { pointPools } from './pools.ts';

const pool = (n = 4) => makePoints(n, new Color(1, 1, 1), AdditiveBlending);
const y = (ps: ReturnType<typeof pool>, i: number): number => ps.xyzs[i * 4 + 1];
const size = (ps: ReturnType<typeof pool>, i: number): number => ps.xyzs[i * 4 + 3];

describe('particles', () => {
  it('fills free rows, then overwrites the oldest in a ring', () => {
    const ps = pool(2);
    for (const x of [1, 2, 3]) emit(ps, x, 0, 0, 0, 0, 0, 1, 1);
    expect([ps.xyzs[0], ps.xyzs[4]]).toEqual([3, 2]);
    expect(ps.cur).toBe(1);
  });

  it('falls under gravity and bounces off the floor', () => {
    const ps = pool();
    emit(ps, 0, 1, 0, 0, 0, 0, 5, 1);
    const m = motion({ grav: 10, floor: 0 });
    stepPoints(ps, 0.1, m, 0);
    expect(y(ps, 0)).toBeLessThan(1);
    for (let k = 0; k < 10; k++) stepPoints(ps, 0.1, m, 0);
    expect(y(ps, 0)).toBe(0);
    expect(ps.vel[1]).toBeGreaterThan(0);
  });

  it('drag slows particles down', () => {
    const ps = pool();
    emit(ps, 0, 0, 0, 10, 0, 0, 5, 1);
    stepPoints(ps, 0.5, motion({ drag: 2 }), 0);
    expect(ps.vel[0]).toBeCloseTo(10 * Math.exp(-1));
  });

  it('accelerates only pools with motion.wind, along the wind', () => {
    const windy = pool();
    const still = pool();
    emit(windy, 0, 0, 0, 0, 0, 0, 5, 1);
    emit(still, 0, 0, 0, 0, 0, 0, 5, 1);
    const wind = { x: 2, z: -4 };
    stepPoints(windy, 0.5, motion({ wind: 1 }), 0, undefined, wind);
    stepPoints(still, 0.5, motion({}), 0, undefined, wind);
    expect([windy.vel[0], windy.vel[2]]).toEqual([1, -2]);
    expect([still.vel[0], still.vel[2]]).toEqual([0, 0]);
  });
});

describe('particle lifetime', () => {
  it('fades in, grows, then hides when its life is over', () => {
    const ps = pool();
    emit(ps, 0, 0, 0, 0, 0, 0, 1, 2);
    const m = motion({ fadeIn: 0.5, grow: 1 });
    stepPoints(ps, 0.1, m, 0);
    const a1 = ps.alpha[0];
    stepPoints(ps, 0.2, m, 0);
    expect(ps.alpha[0]).toBeGreaterThan(a1);
    expect(size(ps, 0)).toBeGreaterThan(2);
    stepPoints(ps, 1, m, 0);
    expect([ps.alpha[0], size(ps, 0), ps.live]).toEqual([0, 0, 1]);
    stepPoints(ps, 0.1, m, 0);
    expect(ps.live).toBe(0);
    expect(ps.sprite.visible).toBe(false);
  });

  it('replaces a dead row by the last live one and draws and uploads only the live rows', () => {
    const ps = pool(8);
    for (const [x, life] of [
      [1, 0.05],
      [2, 1],
      [3, 1],
    ])
      emit(ps, x, 0, 0, 0, 0, 0, life, 1);
    const m = motion({});
    stepPoints(ps, 0.1, m, 0);
    stepPoints(ps, 0.1, m, 0);
    expect(ps.live).toBe(2);
    expect([ps.xyzs[0], ps.xyzs[4]]).toEqual([3, 2]);
    expect(ps.sprite.count).toBe(2);
    expect(ps.attrs[0].updateRanges).toEqual([{ start: 0, count: 8 }]);
    expect(ps.attrs[1].updateRanges).toEqual([{ start: 0, count: 2 }]);
  });

  it('stays hidden and does nothing while no particle lives', () => {
    const ps = pool();
    expect(ps.sprite.visible).toBe(false);
    const v = ps.attrs[0].version;
    stepPoints(ps, 0.1, motion({}), 0);
    expect(ps.attrs[0].version).toBe(v);
  });
});

describe('pointPools', () => {
  it('builds one sprite per table row and steps each with its own motion', () => {
    const fx = pointPools({
      up: { n: 2, color: [1, 1, 1], blending: AdditiveBlending, motion: { grav: -10 } },
      down: { n: 3, color: [1, 0, 0], blending: AdditiveBlending, motion: { grav: 10 } },
    });
    expect(fx.group.children).toHaveLength(2);
    expect(fx.pools.down.n).toBe(3);
    emit(fx.pools.up, 0, 1, 0, 0, 0, 0, 1, 1);
    emit(fx.pools.down, 0, 1, 0, 0, 0, 0, 1, 1);
    fx.step(0.1, 0);
    expect(y(fx.pools.up, 0)).toBeGreaterThan(1);
    expect(y(fx.pools.down, 0)).toBeLessThan(1);
  });
});

describe('burst', () => {
  it('burst emits n particles inside the scaled shape ranges', () => {
    const ps = pool(50);
    const shape = { speed: [1, 2], up: [3, 4], life: [5, 6], size: [0.1, 0.2], spread: 0.5, rise: 0.3 } as const;
    burst(ps, 10, 1, 20, 40, shape, 2, 3, 4);
    expect(ps.live).toBe(40);
    for (let i = 0; i < 40; i++) {
      const h = Math.hypot(ps.vel[i * 3], ps.vel[i * 3 + 2]);
      expect(h).toBeGreaterThanOrEqual(2 - 1e-6);
      expect(h).toBeLessThanOrEqual(4 + 1e-6);
      expect(ps.vel[i * 3 + 1]).toBeGreaterThanOrEqual(6);
      expect(ps.life[i]).toBeGreaterThanOrEqual(20);
      expect(ps.xyzs[i * 4 + 3]).toBeLessThanOrEqual(0.6 + 1e-6);
      expect(Math.hypot(ps.xyzs[i * 4] - 10, ps.xyzs[i * 4 + 2] - 20)).toBeLessThanOrEqual(0.5 + 1e-6);
      expect(y(ps, i)).toBeLessThanOrEqual(1.3 + 1e-6);
    }
  });
});

test('a jet flies along its direction within its speed, jitter and up ranges', () => {
  const ps = pool(50);
  const shape = { speed: [4, 6], jitter: 1, up: [-0.5, 0], life: [1, 2], size: [0.2, 0.3] } as const;
  jet(ps, 1, 2, 3, 0, 0, 1, 50, shape);
  for (let i = 0; i < 50; i++) {
    const [vx, vy, vz] = ps.vel.slice(i * 3, i * 3 + 3);
    // speed 4..6 along z, plus ± 0.5 jitter
    expect(vz).toBeGreaterThanOrEqual(3.5);
    expect(vz).toBeLessThanOrEqual(6.5);
    expect(Math.abs(vx)).toBeLessThanOrEqual(0.5);
    expect(vy).toBeGreaterThanOrEqual(-0.5);
    expect(vy).toBeLessThanOrEqual(0);
    expect([ps.xyzs[i * 4], ps.xyzs[i * 4 + 1], ps.xyzs[i * 4 + 2]]).toEqual([1, 2, 3]);
  }
});

// Frozen copy of the integrator before drag / ground were hoisted out of the per-particle step (reference only).
type Pool = ReturnType<typeof pool>;
type Ground = (x: number, z: number) => number;
function oldStepOne(ps: Pool, i: number, dt: number, o: ReturnType<typeof motion>, t: number, ground: Ground): void {
  ps.life[i] -= dt;
  const k = i * 3;
  const q = i * 4;
  const v = ps.vel;
  const p = ps.xyzs;
  if (o.swirl) {
    const ph = ps.max[i] * 13;
    v[k] += Math.sin(t * 2 + ph) * dt * o.swirl;
    v[k + 2] += Math.cos(t * 1.7 + ph) * dt * o.swirl;
  }
  v[k + 1] -= o.grav * dt;
  const dr = Math.exp(-o.drag * dt);
  for (let c = 0; c < 3; c++) {
    v[k + c] *= dr;
    p[q + c] += v[k + c] * dt;
  }
  const floor = o.floor + ground(p[q], p[q + 2]);
  if (p[q + 1] < floor) {
    p[q + 1] = floor;
    v[k + 1] *= -0.25;
    v[k] *= 0.6;
    v[k + 2] *= 0.6;
  }
  const u = 1 - ps.life[i] / ps.max[i];
  ps.alpha[i] = Math.max(0, o.peak * Math.min(1, u / o.fadeIn) * (1 - u));
  p[q + 3] = ps.alpha[i] > 0 ? ps.s0[i] * (1 + o.grow * u) : 0;
}
function oldStep(ps: Pool, dt: number, o: ReturnType<typeof motion>, t: number, ground: Ground): void {
  let i = 0;
  while (i < ps.live) {
    if (ps.life[i] > 0) oldStepOne(ps, i++, dt, o, t, ground);
    else {
      const j = --ps.live;
      ps.xyzs.copyWithin(i * 4, j * 4, j * 4 + 4);
      ps.vel.copyWithin(i * 3, j * 3, j * 3 + 3);
      for (const a of [ps.alpha, ps.life, ps.max, ps.s0]) a[i] = a[j];
    }
  }
}

// Rolling hills, -2..4 m, standing in for a game's bilinear ground lookup.
const HILLS = {
  at: (x: number, z: number) => 1 + Math.sin(x * 0.3) + Math.cos(z * 0.2) + Math.sin(x + z),
  span: { lo: -2, hi: 4 },
};
const N = 20_000;
/** A pool of N particles from a fixed seed: spread over 100 m, 0..20 m up, `life` s (± half). */
function seeded(life: number): Pool {
  const ps = pool(N);
  let s = 12345;
  const r = (): number => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = 0; i < N; i++)
    emit(ps, r() * 100, r() * 20, r() * 100, r() * 4 - 2, r() * 6 - 1, r() * 4 - 2, life * (0.5 + r()), 0.2 + r());
  return ps;
}
const MOTIONS = {
  dust: motion({ grav: 0.5, drag: 1.6, grow: 2.5, floor: 0.05, fadeIn: 0.08, peak: 0.55 }),
  sparks: motion({ grav: 12, drag: 0.5, floor: 0.03, fadeIn: 0.02, peak: 0.9 }),
  embers: motion({ grav: -1.5, drag: 0.8, swirl: 2, fadeIn: 0.2 }),
};

describe('stepPoints against the old integrator', () => {
  it.each(Object.entries(MOTIONS))('%s: same rows after 100 steps of 20k particles', (_, m) => {
    const [a, b] = [seeded(1.2), seeded(1.2)];
    for (let s = 0; s < 100; s++) {
      oldStep(a, 1 / 60, m, s / 60, HILLS.at);
      stepPoints(b, 1 / 60, m, s / 60, HILLS);
    }
    expect(b.live).toBe(a.live);
    expect(b.live).toBeGreaterThan(0);
    expect(b.live).toBeLessThan(N);
    for (const k of ['xyzs', 'vel', 'alpha', 'life', 'max', 's0'] as const) expect(b[k]).toEqual(a[k]);
  });

  it.each(Object.entries(MOTIONS))('%s: step time of 20k live particles, old vs new (logged)', (name, m) => {
    const time = (f: (ps: Pool, s: number) => void): number => {
      const ps = seeded(1000);
      const ms: number[] = [];
      for (let s = 0; s < 60; s++) {
        const t0 = performance.now();
        f(ps, s);
        ms.push(performance.now() - t0);
      }
      return ms.sort((x, y) => x - y)[30];
    };
    const old = time((ps, s) => oldStep(ps, 1 / 60, m, s / 60, HILLS.at));
    const now = time((ps, s) => stepPoints(ps, 1 / 60, m, s / 60, HILLS));
    console.log(`PARTICLE_STEP_20K ${name} old=${old.toFixed(3)}ms new=${now.toFixed(3)}ms`);
    expect(now).toBeGreaterThan(0);
  });
});
