// Selection, training and commands must never claim to see another sky, terrain, target or order.
import { afterEach, beforeEach, expect, test } from 'vitest';
import { SFX_BODIES } from '../assets/sfx/sfx-bodies.ts';
import { SFX_VOICES_EN } from '../assets/sfx/sfx-voices-en.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { REPLY, SOUNDSCAPE } from '../data/soundscape.ts';
import { UDEF, type UnitKey } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { WX } from '../scenario/scn-state.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { uClear, uSpawn } from '../units/units.ts';
import { wind } from '../weather/wind-state.ts';
import { allocGrid, CELL, cellIdx, gBlock, gLevel, MAP } from '../world/grid.ts';
import { Z, ZSTATE, zClear, zId, zSpawn } from '../zombies/zombies.ts';
import { orderSample, replySample } from './replies.ts';
import { forgetCombat, noteCombat, windTurned } from './surroundings.ts';

beforeEach(() => {
  allocGrid({ ...DEFAULT_MAP, fog: 'off' });
  uClear();
  zClear();
  G.night = false;
  G.time = G.scn.surge = G.wet = G.snow = 0;
  G.scn.wx = WX.none;
  wind.amp = 0;
});
afterEach(forgetCombat);

test('the visible sky controls stars, weather, dry powder and the wick', () => {
  expect(replySample('star-archer', 'select')).toBe('en-star-archer-5');
  G.night = true;
  expect(replySample('star-archer', 'select')).toBe('en:star-archer:select');
  expect(replySample('thunder-arbiter', 'select')).toBe('en-thunder-arbiter-2');
  expect(replySample('dwarf-gunner', 'select')).toBe('en-dwarf-gunner-2');
  for (const weather of ['rain', 'snow', 'fog'] as const) {
    MAP.weather = weather;
    expect(replySample('star-archer', 'select')).toBe('en-star-archer-5');
    expect(replySample('thunder-arbiter', 'select')).toBe('en:thunder-arbiter:select');
    expect(replySample('dwarf-gunner', 'select')).toBe('en:dwarf-gunner:select');
  }
  MAP.weather = 'clear';
  G.night = false;
  expect(replySample('firebearer', 'select')).toBe('en-firebearer-1');
  G.wet = 1;
  expect(replySample('firebearer', 'select')).toBe('en:firebearer:select');
  G.scn.wx = WX.blizzard;
  expect(replySample('frost-adept', 'select')).toBe('en-frost-adept-1');
  expect(replySample('thunder-arbiter', 'select')).toBe('en:thunder-arbiter:select');
});

test('only a current, visible target permits a sighting', () => {
  const s = uSpawn('ranger', 0, 0);
  const i = zSpawn(ZTYPE.walker, 3, 0, true);
  s.tid = zId(i);
  s.tzi = i;
  expect(replySample('ranger', 'select', s)).toBe('en-ranger-6');
  s.mode = ANIM.attack;
  expect(replySample('ranger', 'select', s)).toBe('en-ranger-2');
  expect(replySample('star-archer', 'select', s)).toBe('en-star-archer-2');
  expect(replySample('sniper', 'select', s)).toBe('en-sniper-1');
  Z.state[i] = ZSTATE.dying;
  expect(replySample('star-archer', 'select', s)).toBe('en-star-archer-5');
  zClear();
  expect(replySample('sniper', 'select', s)).toBe('en:sniper:select');
});

test('notice a real turn in the wind, never a routine arrow release', () => {
  const s = uSpawn('ranger', 0, 0);
  expect(windTurned()).toBe(false);
  for (G.time = REPLY.windSeconds; G.time < 500 && !windTurned(); G.time++) {}
  expect(replySample('ranger', 'select', s)).toBe('en-ranger-5');
});

test('a priest needs a patient, a grove needs trees and an electrical greeting follows a storm', () => {
  const p = uSpawn('priest', 0, 0);
  const patient = uSpawn('guardsman', 0, 2);
  expect(replySample('priest', 'select', p)).toBe('en:priest:select');
  patient.hp--;
  expect(replySample('priest', 'select', p)).toBe('en-priest-1');
  patient.z = 100;
  expect(replySample('priest', 'select', p)).toBe('en:priest:select');
  const ivory = uSpawn('ivory-priestess', 0, 0);
  expect(replySample('ivory-priestess', 'select', ivory)).toBe('en:ivory-priestess:select');
  gBlock[cellIdx(2, 3)] = CELL.tree;
  expect(replySample('ivory-priestess', 'select', ivory)).toBe('en-ivory-priestess-1');
  expect(replySample('storm-adept', 'select')).toBe('en:storm-adept:select');
  G.scn.wx = WX.storm;
  expect(replySample('storm-adept', 'select')).toBe('en-storm-adept-6');
});

test('a calm comment is suppressed during combat, storms and incoming waves', () => {
  const s = uSpawn('frost-saint', 0, 0);
  const pick = () => replySample(s.def.key, 'select', s);
  expect(pick()).toBe('en-frost-saint-2');
  noteCombat(1, 1);
  expect(pick()).toBe('en:frost-saint:select');
  G.time += SOUNDSCAPE.clash;
  expect(pick()).toBe('en-frost-saint-2');
  G.scn.wx = WX.storm;
  expect(pick()).toBe('en:frost-saint:select');
  G.scn.wx = WX.none;
  s.hitT = G.time;
  expect(pick()).toBe('en:frost-saint:select');
});

test('movement, target, halt and direction produce different replies', () => {
  const scout = uSpawn('hero', 0, 0);
  expect(orderSample(scout, 'target')).toBe('en-hero-4');
  expect(orderSample(scout, 'attack')).toBe('unit-hero-order');
  for (const key of ['sniper', 'mortar', 'ranger'] as const) {
    const s = uSpawn(key, 0, 0);
    expect(orderSample(s, 'move')).toBe(`en:${key}:order`);
    expect(orderSample(s, 'attack')).toBe(`en-${key}-4`);
    expect(orderSample(s, 'stop')).toBe(`unit-${key}-order`);
  }
  expect(orderSample(uSpawn('ranger', 0, 0), 'hold')).toBe('en-ranger-7');
  expect(orderSample(uSpawn('star-archer', 0, 0), 'hold')).toBe('en-star-archer-6');
  const dawn = uSpawn('dawn-sister', 0, 0);
  expect(orderSample(dawn, 'move', 9, 0)).toBe('en-dawn-sister-4');
  expect(orderSample(dawn, 'move', -9, 0)).toBe('en:dawn-sister:order');
  const pike = uSpawn('woodland-pikeman', 0, 0);
  expect(orderSample(pike, 'patrol', 5, 5)).toBe('unit-woodland-pikeman-order');
  gBlock[cellIdx(5, 6)] = CELL.tree;
  expect(orderSample(pike, 'patrol', 5, 5)).toBe('en:woodland-pikeman:order');
  const dwarf = uSpawn('dwarf-gunner', 0, 0);
  expect(orderSample(dwarf, 'move', 5, 5)).toBe('unit-dwarf-gunner-order');
  gLevel[cellIdx(5, 5)] = 1;
  expect(orderSample(dwarf, 'move', 5, 5)).toBe('en:dwarf-gunner:order');
});

test('each accepted command for each recruit resolves to a live sample', () => {
  for (const key of Object.keys(UDEF) as UnitKey[]) {
    const s = uSpawn(key, 0, 0);
    for (const intent of ['move', 'attack', 'target', 'patrol', 'stop', 'hold', 'garrison'] as const) {
      const sample = orderSample(s, intent);
      expect(Object.hasOwn(SFX_VOICES_EN, sample) || Object.hasOwn(SFX_BODIES, sample), sample).toBe(true);
    }
  }
});
