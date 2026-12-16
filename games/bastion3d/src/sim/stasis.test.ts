// An active Knell arrests nearby hostile soldiers and crossing shots until the real contact step.
import { expect, test } from 'vitest';
import { KNELL, TIME_BREAK } from '../data/father.ts';
import { SOLDIER } from '../data/units.ts';
import { freshGame, openGround } from '../dev/test-fixtures.ts';
import { heroSpawned } from '../heroes/hero.ts';
import { castCheck } from '../heroes/hero-skills.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { fireProj, P, stepProjs } from '../units/projectiles.ts';
import { uUpdate } from '../units/unit-step.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { spawnFather } from '../zombies/father.ts';
import { Z, ZSTATE, zWake } from '../zombies/zombies.ts';
import { ANIM } from './anim-mode.ts';
import { EV } from './events.ts';
import { FLOW_F } from './faction.ts';
import { G } from './game-state.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { inStasis, stasis } from './stasis.ts';

const dt = 1 / SIM_HZ;
const r = KNELL.skill.radius;
function field() {
  freshGame(true);
  openGround(30, 24, 15);
  const i = spawnFather(30, 20);
  zWake(i, false);
  const target = uSpawn('ranger', 30, 28);
  target.hp = 10000;
  target.cd = 2;
  target.shotT = 0.18;
  Z.tgt[i] = target.slot;
  Z.mode[i] = ANIM.attack;
  Z.mt[i] = KNELL.hit - TIME_BREAK.lock + dt / 4;
  return { i, target };
}

test('only the hostiles in reach stop until the bell, while the clock and the flanks advance', () => {
  const { i, target } = field();
  const edge = uSpawn('sniper', target.x + r, target.z);
  const out = uSpawn('sniper', target.x - r - 0.2, target.z);
  const friend = uSpawn('sniper', target.x, target.z + 1);
  friend.f = FLOW_F;
  expect(inStasis(stasis(), friend)).toBe(false);
  expect(inStasis(stasis(), edge)).toBe(true);
  edge.cd = out.cd = 2;
  const old = G.time;
  const ticks = Math.round(TIME_BREAK.lock / dt);
  for (let j = 0; j < ticks; j++) {
    expect(stasis()).toBe(target);
    simStep(dt);
    EV.clear();
    expect(target.cd).toBe(2);
    expect(target.shotT).toBe(0.18);
    expect(edge.cd).toBe(2);
    expect(out.cd).toBeCloseTo(2 - (j + 1) * dt);
    if (j < ticks - 1) expect(target.hp).toBe(10000);
  }
  expect(G.time - old).toBeCloseTo(ticks * dt);
  expect(Z.mt[i]).toBeGreaterThanOrEqual(KNELL.hit);
  expect(target.hp).toBeLessThan(10000);
  expect(stasis()).toBeNull();
  simStep(dt);
  expect(target.cd).toBeCloseTo(2 - dt);
  EV.clear();
});

test('a shot crossing both edges in a single step waits at the first edge, then resumes exactly once', () => {
  const { i, target } = field();
  const hp = Z.hp[i];
  const fast = { spd: SOLDIER.sniperShot.spd, sound: false };
  fireProj(30, 1, target.z + r + 1, i, 10, 'pierce', fast);
  fireProj(30, 1, target.z, i, 10, 'pierce', fast);
  fireProj(30, 1, 21, i, 10, 'pierce', fast);
  stepProjs(dt);
  expect(P.n).toBe(2);
  expect(Z.hp[i]).toBeLessThan(hp);
  const after = Z.hp[i];
  expect(P.z[0]).toBeCloseTo(target.z + r);
  expect(P.z[1]).toBeCloseTo(target.z);
  const t = P.t[0];
  stepProjs(dt);
  expect(P.t[0]).toBe(t);
  expect(Z.hp[i]).toBe(after);
  Z.stun[i] = 1;
  stepProjs(dt);
  expect(P.n).toBe(0);
  expect(Z.hp[i]).toBeLessThan(after);
  const done = Z.hp[i];
  stepProjs(dt);
  expect(Z.hp[i]).toBe(done);
});

test('a shot ending exactly on the rim waits there and lands after the toll', () => {
  const { i, target } = field();
  const hp = Z.hp[i];
  fireProj(30, 1, 18, i, 10, 'pierce', { spd: SOLDIER.sniperShot.spd, sound: false });
  const j = P.n - 1;
  P.zi[j] = -1;
  P.tz[j] = target.z - r;
  stepProjs(dt);
  expect(P.n).toBe(1);
  expect(P.z[j]).toBeCloseTo(target.z - r);
  expect(Z.hp[i]).toBe(hp);
  Z.mt[i] = KNELL.hit + dt / 2;
  stepProjs(dt);
  expect(P.n).toBe(0);
});

test('breaking the cast or losing the target frees the field immediately, including after a reload', () => {
  const { i, target } = field();
  const slot = target.slot;
  const saved = saveGame();
  Z.mt[i] -= dt;
  expect(stasis()).toBeNull();
  loadGame(saved);
  expect(stasis()).toBe(SOL[slot]);
  Z.state[i] = ZSTATE.dying;
  expect(stasis()).toBeNull();
  Z.state[i] = ZSTATE.active;
  Z.mode[i] = ANIM.idle;
  expect(stasis()).toBeNull();
  Z.mode[i] = ANIM.attack;
  SOL[slot].alive = false;
  expect(stasis()).toBeNull();
  freshGame();
  expect(stasis()).toBeNull();
});

test('the death of the locked target cannot transfer the toll to a new unit', () => {
  const { i, target } = field();
  const other = uSpawn('sniper', 30, 27);
  const hp = other.hp;
  target.alive = false;
  Z.mt[i] = KNELL.hit - dt / 2;
  simStep(dt);
  expect(stasis()).toBeNull();
  expect(other.hp).toBe(hp);
  expect(Z.mt[i]).toBeLessThan(KNELL.start);
  EV.clear();
});

test('a frozen hero cannot cast or tick down a personal skill, and recovers on interruption', () => {
  const { i } = field();
  const hero = uSpawn('hero', 31, 28);
  heroSpawned(hero);
  G.hero.skills.flare = 1;
  G.hero.mp = 300;
  G.hero.cd.flare = 0;
  expect(castCheck('flare', hero.x, hero.z)).toBe('timeStopped');
  G.hero.cd.flare = 1;
  uUpdate(dt);
  expect(G.hero.cd.flare).toBe(1);
  Z.stun[i] = 1;
  uUpdate(dt);
  expect(G.hero.cd.flare).toBeCloseTo(1 - dt);
});
