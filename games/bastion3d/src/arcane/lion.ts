// The witch and a soldier who has earned her summon share one seal, leap, impact and claw sequence.
import { STARSEAL } from '../data/arcane-lord.ts';
import type { By } from '../sky/war.ts';
import { groundY } from '../world/heights.ts';
import { fallsDue, sign } from './realm.ts';

export function callLion(by: By, cast: number, x: number, z: number, yaw: number, distance: number, dmg: number): void {
  const far = Math.min(STARSEAL.farthest, Math.max(STARSEAL.nearest, distance));
  const to = [x + Math.sin(yaw) * far, z + Math.cos(yaw) * far];
  sign('seal', x, groundY(x, z), z, yaw, STARSEAL.r, [to[0], groundY(to[0], to[1]), to[1], by.who]);
  fallsDue(STARSEAL.bursts, 'unseal', by, cast, x, z, { yaw, size: STARSEAL.r, dmg, keys: to });
}
