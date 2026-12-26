// Run the weapon rules against actual equipped heroes and packed targets, including a save in mid-swing.
import { expect, test } from 'vitest';
import { AWAKENING, SUN_ARROW, WAVE } from '../data/awakening.ts';
import { UPGRADE } from '../data/forge.ts';
import { HEROES, type HeroKind } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { PERK_VAL } from '../data/skills.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, openGround, runSim, withHero } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { gearTip } from '../hud/gear-text.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { command } from '../sim/commands.ts';
import { E, EV, hitId, hitTarget, hitType, sideHit } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { gearPower } from '../units/power.ts';
import { P } from '../units/proj-store.ts';
import { SOL } from '../units/units.ts';
import { Z, zId, zRemove, zRowOf } from '../zombies/zombies.ts';
import { multiShot, waveStep, weaponReady, weaponWave } from './awakening.ts';
import { heroRefresh } from './hero.ts';
import { cleave } from './iron-skills.ts';

const bases = { watcher: 'bow', iron: 'hammer', blademaster: 'longsword', lichking: 'greatsword' } as const;
function ready(kind: HeroKind) {
  const { hero } = withHero(HEROES[kind].unit);
  openGround(hero.x, hero.z, 10);
  G.hero.upgrades[kind][0] = UPGRADE.max;
  const g: Gear = { q: Q.purple, base: bases[kind], lv: 8, aff: [] };
  G.hero.items[0] = g;
  heroRefresh();
  hero.yaw = 0;
  return { hero, g };
}
function target(x: number, z: number): number {
  const i = dummy(x, z, ZTYPE.walker);
  Z.stun[i] = 4;
  Z.hp[i] = Z.mhp[i] = 5000;
  return i;
}
const loss = (j: number): number => Z.mhp[j] - Z.hp[j];

test('awakening requires a worn weapon that can reach the final rank', () => {
  const { g } = ready('iron');
  expect(weaponReady()).toBe(true);
  expect(JSON.stringify(gearTip(g, '', true))).toContain(AWAKENING.iron.name);
  g.q = Q.blue;
  expect(weaponReady()).toBe(false);
  g.q = Q.orange;
  G.hero.upgrades.iron[0]--;
  expect(weaponReady()).toBe(false);
  G.hero.upgrades.iron[0]++;
  G.hero.items[0] = null;
  expect(weaponReady()).toBe(false);
});

test.each([true, false])('live volley reserves the independent talent first (talent %s)', (talent) => {
  const { hero } = ready('watcher');
  const { x, z } = hero;
  if (talent) G.hero.talents[0] = 1;
  for (const a of SOL) if (a !== hero) a.cd = 4;
  for (let j = 0; j < 6; j++) target(x + j * 0.96, z + 5);
  expect(command({ t: 'halt', kind: 'hold', ids: [hero.id] })).toBe('');
  expect(runSim(2, () => hero.shotT === 0)).toBe(true);
  const roles = Array.from(P.sun.slice(0, P.n)).filter(Boolean);
  expect(roles.filter((v) => v === SUN_ARROW.main)).toHaveLength(1);
  expect(roles.filter((v) => v === SUN_ARROW.twin)).toHaveLength(WAVE.targets);
  expect(roles.filter((v) => v === SUN_ARROW.talent)).toHaveLength(talent ? PERK_VAL.multishot.n : 0);
  const ids = new Set<number>();
  for (let i = 0; i < P.n; i++) if (P.sun[i]) ids.add(P.zid[i]);
  expect(ids.size).toBe(roles.length);
  const snap = saveGame();
  loadGame(snap);
  expect(Array.from(P.sun.slice(0, P.n)).filter(Boolean)).toEqual(roles);
});

test('no extra projectile against an isolated enemy', () => {
  const { hero: s } = ready('watcher');
  const i = target(s.x, s.z + 5);
  const n = P.n;
  EV.clear();
  multiShot(s, s.x, 1, s.z, i, s.def.dmg, true);
  expect(Array.from(EV.kind.slice(0, EV.n))).toEqual([E.forgeWave]);
  expect(EV.x[0]).toBeCloseTo(s.x);
  expect(EV.z[0]).toBeCloseTo(s.z);
  expect(P.n).toBe(n);
});

test.each(['iron', 'lichking', 'blademaster'] as const)(
  '%s wave hits at the advancing front once and survives save/load',
  (kind) => {
    const { hero: s } = ready(kind);
    const a = AWAKENING[kind];
    const blade = kind === 'blademaster';
    const x = s.x;
    const z = s.z + (blade ? 0 : 1);
    const primary = target(x, s.z + 1);
    const side = target(x, z + a.r - 0.1);
    const dist = Z.z[side] - z;
    const delay = (dist - (blade ? 1 : WAVE.core)) / a.speed;
    const dmg = s.def.dmg;
    weaponWave(s, primary, dmg, false);
    const save = saveGame();
    loadGame(save);
    G.time += delay - 1 / SIM_HZ;
    waveStep();
    expect(loss(side)).toBe(0);
    G.time += 1 / SIM_HZ + 0.001;
    waveStep();
    expect(loss(side)).toBeCloseTo(dmg * a.pct, 2);
    expect(loss(primary)).toBe(0);
    expect(EV.kind.slice(0, EV.n)).toContain(E.forgeContact);
    waveStep();
    expect(loss(side)).toBeCloseTo(dmg * a.pct, 2);
  },
);

test('blade skips the rear, the third target and a victim that escaped before contact', () => {
  const { hero: s } = ready('blademaster');
  const x = s.x;
  const z = s.z;
  const primary = target(x, z + 1);
  const rear = target(x, z - 0.5);
  const first = target(x, z + 2);
  const second = target(x, z + 3);
  const third = target(x, z + 4);
  weaponWave(s, primary, s.def.dmg, false);
  Z.z[second] += AWAKENING.blademaster.r;
  G.time += AWAKENING.blademaster.life;
  waveStep();
  expect(loss(first)).toBeGreaterThan(0);
  for (const i of [rear, second, third, primary]) expect(loss(i)).toBe(0);
});

test('packed row reuse cannot redirect a delayed blow', () => {
  const { hero: s } = ready('iron');
  const primary = target(s.x, s.z + 1);
  const dead = target(s.x + 1, s.z + 1);
  const keep = zId(target(s.x + 2, s.z + 1));
  weaponWave(s, primary, s.def.dmg, false);
  zRemove(dead);
  const fresh = target(s.x + 0.2, s.z + 1);
  G.time += AWAKENING.iron.life;
  waveStep();
  expect(loss(zRowOf(keep, -1))).toBeCloseTo(s.def.dmg * AWAKENING.iron.pct, 2);
  expect(loss(fresh)).toBe(0);
});

test('effective tier one splash replaces flat damage and follows the rolled main hit', () => {
  const { hero: s, g } = ready('blademaster');
  g.aff.push({ k: 'splash', t: 2, v: 12 });
  heroRefresh();
  const primary = target(s.x, s.z + 1);
  const other = target(s.x + 1, s.z + 1);
  const dmg = s.def.dmg * 2;
  cleave(primary, dmg);
  expect(loss(other)).toBeCloseTo(WAVE.splash * dmg, 2);
  expect(gearPower(g)).toBeGreaterThan(0);
  expect(JSON.stringify(gearTip(g))).toContain(`${WAVE.splash * 100}%`);
});
test('secondary hit labels retain their target and type', () => {
  const id = hitId(190, ZTYPE.fat, true);
  expect(hitTarget(id)).toBe(190);
  expect(hitType(id)).toBe(ZTYPE.fat);
  expect(sideHit(id)).toBe(true);
  expect(sideHit(hitId(190, ZTYPE.fat))).toBe(false);
});
