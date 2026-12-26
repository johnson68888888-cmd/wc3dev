// Draws and contacts use different positions. A status follows its source and stops at its actual expiry.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FOCUS, SWEEPS } from '../data/skill-sound.ts';
import { SKILL, SKILL_KEYS } from '../data/skills.ts';
import { CLEAVE_KIND, E } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { clearBattleSounds } from './battle.ts';
import { listen } from './feedback.ts';
import { clearHeroSounds, hearHeroSkills } from './hero-sound.ts';
import { Snd } from './sound.ts';
import { cueAt } from './sound-at.ts';
import { heroLine, heroRelease } from './weapons.ts';

const actor = vi.hoisted(() => ({ present: true, frozen: false, x: 2, z: 4 }));
vi.mock('../heroes/hero.ts', async (o) => ({
  ...(await o<typeof import('../heroes/hero.ts')>()),
  heroUnit: () => (actor.present ? actor : undefined),
}));
vi.mock('../sim/stasis.ts', () => ({ stasis: () => null, inStasis: () => actor.frozen }));
vi.mock('../render/camera.ts', () => ({ CAM: { tx: 0, tz: 0, yaw: 0 } }));
vi.mock('../world/vision.ts', async (o) => ({
  ...(await o<typeof import('../world/vision.ts')>()),
  inSight: (x: number) => x >= 0,
}));
vi.mock('./sound-at.ts', () => ({ cueAt: vi.fn() }));
vi.mock('./sound-block.ts', () => ({ soundReach: () => 1 }));

const heard = () => vi.mocked(cueAt).mock.calls.map((c) => c[2]);

beforeEach(() => {
  Snd.on = true;
  clearBattleSounds();
  vi.spyOn(Snd, 'sustain');
  vi.spyOn(Snd, 'stopSustains');
});
afterEach(() => {
  clearHeroSounds();
  Snd.on = false;
  G.hero.st.bladestorm = G.hero.stFull.bladestorm = G.hero.st.windwalk = G.hero.stFull.windwalk = 0;
  G.hero.zones.length = 0;
  Object.assign(actor, { present: true, frozen: false, x: 2, z: 4 });
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

test('every active skill has a separate draw at the caster and a release at the point of action', () => {
  const active = SKILL_KEYS.filter((k) => SKILL[k].use !== 'passive');
  expect(Object.keys(FOCUS).sort()).toEqual([...active].sort());
  for (const key of active) {
    heroLine(key, 2, 5);
    heroRelease(key, 8, 9);
    const shots = vi.mocked(cueAt).mock.calls.filter((c) => !c[2].startsWith('en-'));
    expect(shots.slice(-2).map((c) => c.slice(0, 3))).toEqual([
      [2, 5, FOCUS[key]],
      [8, 9, `cast-${key}`],
    ]);
  }
});
test('the whirlwind does not play a generic cleave, counter or shockwave', () => {
  const kinds = Object.values(CLEAVE_KIND);
  for (const k of kinds) listen(E.cleave, 4, 3, 2, k);
  expect(heard()).toEqual(kinds.map((k) => SWEEPS[k][0]));
  expect(new Set(heard()).size).toBe(kinds.length);
  expect(heard()[kinds.indexOf(CLEAVE_KIND.storm)]).toBe('blade-pass');
});

test('a long whirlwind follows its owner and the end of the actual status, including pause and stasis', () => {
  const { st, stFull } = G.hero;
  stFull.bladestorm = 8;
  st.bladestorm = 2.5;
  hearHeroSkills(true);
  expect(Snd.sustain).toHaveBeenCalledWith('cast-cyclone', expect.any(Object), 5.5);
  hearHeroSkills(false);
  expect(Snd.stopSustains).toHaveBeenCalledOnce();
  hearHeroSkills(true);
  actor.frozen = true;
  hearHeroSkills(true);
  expect(Snd.sustain).toHaveBeenLastCalledWith('cast-cyclone', null);
  expect(heard()).toEqual([]);
  actor.frozen = false;
  st.bladestorm = 0.05;
  hearHeroSkills(true);
  st.bladestorm = 0;
  hearHeroSkills(true);
  hearHeroSkills(true);
  expect(heard()).toEqual(['cast-wind-down']);
});

test('moving out of sight, dying, cancelling and muting never leave a loop or fake a hit', () => {
  const { st, stFull } = G.hero;
  st.bladestorm = stFull.bladestorm = 5;
  st.windwalk = stFull.windwalk = 3;
  hearHeroSkills(true);
  for (const x of [-1, 1000]) {
    actor.x = x;
    hearHeroSkills(true);
    expect(vi.mocked(Snd.sustain).mock.calls.slice(-2)).toEqual([
      ['cast-cyclone', null],
      ['cast-slipstream', null],
    ]);
  }
  actor.x = 1;
  actor.present = false;
  hearHeroSkills(true);
  expect(Snd.sustain).toHaveBeenLastCalledWith('cast-slipstream', null);
  actor.present = true;
  hearHeroSkills(true);
  st.bladestorm = 0;
  hearHeroSkills(true);
  expect(heard()).toEqual([]);
  Snd.on = false;
  hearHeroSkills(true);
  expect(Snd.stopSustains).toHaveBeenCalledOnce();
});

test('only one patch of rain plays, even if the nearest one is still behind fog', () => {
  const fire = { x: 6, z: 1, r: 3, dmg: 5, next: 0, left: SKILL.flare.dur - 1.25 };
  G.hero.zones.push({ ...fire, x: -1 }, { ...fire, x: 12, left: 1 }, fire);
  hearHeroSkills(true);
  expect(Snd.sustain).toHaveBeenCalledOnce();
  expect(Snd.sustain).toHaveBeenCalledWith('cast-fire-trail', expect.any(Object), 1.25);
  G.hero.zones.length = 0;
  hearHeroSkills(true);
  expect(Snd.sustain).toHaveBeenLastCalledWith('cast-fire-trail', null);
});
