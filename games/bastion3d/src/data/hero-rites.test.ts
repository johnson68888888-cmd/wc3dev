// The heroes' casts: the picture's blow falls with the pose that swings it, bursts are over in a blink, and shake and
// picture hold stay in proportion.
import { expect, test } from 'vitest';
import {
  FROST_RITE,
  PIERCE_RITE,
  RIFT_RITE,
  RITE_BLOW,
  type RiteKind,
  riteLife,
  STOMP_RITE,
  WALL_RITE,
} from './hero-rites.ts';
import { HERO_VIEW } from './view-units.ts';

test('the blow falls when the pose releases', () => {
  for (const [rite, pose] of [
    ['stomp', 'stomp'],
    ['wall', 'bulwark'],
    ['bastion', 'unbowed'],
    ['awakenSun', 'awaken'],
    ['awakenForge', 'awaken'],
    ['awakenMoon', 'awaken'],
    ['awakenFrost', 'awaken'],
  ] as const)
    expect(RITE_BLOW[rite].at).toBeCloseTo(HERO_VIEW.cast[pose].release);
});

test('every burst reaches its rim in under 0.4 s and ends within the time it is drawn', () => {
  for (const spread of [STOMP_RITE.spread, PIERCE_RITE.flight, FROST_RITE.spread]) expect(spread).toBeLessThan(0.4);
  for (const { n } of [WALL_RITE.bulwark, WALL_RITE.unbowed])
    expect(WALL_RITE.fall + (n - 1) * WALL_RITE.gap).toBeLessThan(0.4);
  expect(STOMP_RITE.sink + STOMP_RITE.fall).toBeLessThan(riteLife('stomp'));
  expect(RIFT_RITE.sink + RIFT_RITE.fall).toBeLessThan(riteLife('rift'));
  expect(FROST_RITE.shatter).toBeLessThan(riteLife('frost'));
});

test('ultimates hit harder than the skills beside them, and no hold is long enough to look stuck', () => {
  expect(RITE_BLOW.bastion.shake).toBeGreaterThan(RITE_BLOW.wall.shake);
  expect(RITE_BLOW.stormEnd.shake).toBeGreaterThan(RITE_BLOW.dash.shake);
  for (const k of Object.keys(RITE_BLOW) as RiteKind[]) {
    expect(RITE_BLOW[k].hold).toBeLessThanOrEqual(0.06);
    expect(RITE_BLOW[k].shake).toBeLessThanOrEqual(0.45);
  }
});
