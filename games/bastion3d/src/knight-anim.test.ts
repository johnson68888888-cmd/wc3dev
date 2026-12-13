// frost knight clip choice: death, casts, the attack synced to the sim's blow, walk rate, flinch, casts on the move.
import { beforeEach, describe, expect, it } from 'vitest';
import { ANIM, HERO_ANIM } from './anim-mode.ts';
import { KNIGHT, KNIGHT_CASTS, KNIGHT_CLIPS } from './data/knight.ts';
import { KA, KCLIP, type KnightIn, knightAnimInit, knightAnimStep } from './knight-anim.ts';

const DUR = { Idle: 4, Walk: 1, WalkFast: 1, Attack: 1, Hit: 1, Slam: 2, Die: 2, Snap: 2 } as const;
let nextId = 100;
let k: KnightIn;

function fresh(over: Partial<KnightIn> = {}): KnightIn {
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
/** Runs `n` frames of `dt` s, advancing game time. */
function run(n: number, dt = 1 / 60): void {
  for (let i = 0; i < n; i++) {
    k.time += dt;
    knightAnimStep(k, dt);
  }
}
const sum = (w: Float32Array): number => w.reduce((a, b) => a + b, 0);

beforeEach(() => {
  knightAnimInit(KNIGHT_CLIPS.map((c) => DUR[c]));
  k = fresh();
  run(1);
});

describe('frost knight clip choice', () => {
  it('a new knight shows its clip at once, weights summing to 1 on both layers', () => {
    k = fresh({ mode: ANIM.move, speed: KNIGHT.walk.natural });
    run(1);
    expect(KA.cur).toBe(KCLIP[KNIGHT.walk.clip]);
    expect(KA.w[0][KCLIP[KNIGHT.walk.clip]]).toBeCloseTo(1);
    for (const w of KA.w) expect(sum(w)).toBeCloseTo(1);
  });

  it('dies into Die at the sim death time, held on its last frame', () => {
    k.alive = false;
    k.mode = ANIM.die;
    k.mt = 0.5;
    run(1);
    expect(KA.cur).toBe(KCLIP.Die);
    expect(KA.t[KCLIP.Die]).toBeCloseTo(0.5);
    k.mt = 99;
    run(30);
    expect(KA.t[KCLIP.Die]).toBeLessThan(DUR.Die);
    expect(KA.w[0][KCLIP.Die]).toBeCloseTo(1);
  });

  it('casts play their clip from the table start at the table speed, over any other state', () => {
    for (const mode of [HERO_ANIM.frostnova, HERO_ANIM.raiseghoul, HERO_ANIM.frostwyrm]) {
      const c = KNIGHT_CASTS[mode];
      k = fresh({ mode: ANIM.attack, cast: mode, castT: 0.2 });
      run(1);
      expect(KA.cur).toBe(KCLIP[c.clip]);
      expect(KA.t[KCLIP[c.clip]]).toBeCloseTo(c.start + 0.2 * c.speed);
    }
  });
});

describe('frost knight motion', () => {
  it('the attack clip lands its blow on the sim shot', () => {
    k = fresh({ mode: ANIM.attack, shotT: 0, cd: k.rate });
    run(1);
    expect(KA.cur).toBe(KCLIP.Attack);
    for (let i = 0; i < 120; i++) {
      k.shotT = (k.shotT + 1 / 60) % k.rate;
      k.cd = k.rate - k.shotT;
      run(1);
    }
    const per = DUR.Attack / k.rate;
    expect(KA.t[KCLIP.Attack]).toBeCloseTo((KNIGHT.attack.hit + k.shotT * per) % DUR.Attack, 1);
  });

  it('walks at a rate set by ground speed, clamped to the table range', () => {
    const c = KCLIP[KNIGHT.walk.clip];
    k = fresh({ mode: ANIM.move, speed: KNIGHT.walk.natural * 10 });
    run(1);
    const t0 = KA.t[c];
    run(6, 0.05);
    expect(KA.t[c] - t0).toBeCloseTo(0.3 * KNIGHT.walk.max);
  });

  it('flinches once when struck while idle, not again within the gap', () => {
    k.hitT = k.time;
    run(1);
    expect(KA.cur).toBe(KCLIP.Hit);
    run(Math.ceil(KNIGHT.hit.hold * 60) + 2);
    expect(KA.cur).toBe(KCLIP.Idle);
    k.hitT = k.time;
    run(1);
    expect(KA.cur).toBe(KCLIP.Idle);
  });

  it('an upper-body cast keeps the legs walking while the knight moves', () => {
    k = fresh({ mode: ANIM.move, speed: KNIGHT.walk.natural, cast: HERO_ANIM.raiseghoul, castT: 0.1 });
    run(30);
    expect(KA.cur).toBe(KCLIP.Snap);
    expect(KA.legs).toBe(KCLIP[KNIGHT.walk.clip]);
    expect(KA.w[1][KCLIP.Snap]).toBeCloseTo(1);
    expect(KA.w[0][KCLIP[KNIGHT.walk.clip]]).toBeCloseTo(1);
    k.speed = 0;
    run(30);
    expect(KA.legs).toBe(KCLIP.Snap);
  });
});
