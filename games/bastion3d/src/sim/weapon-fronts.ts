// Plain saved slots, allocated only once per game. Zero target denotes a free slot.
import { WAVE } from '../data/awakening.ts';
import type { HeroKind } from '../data/hero.ts';
import type { ZombieId } from './ids.ts';

interface Front {
  target: ZombieId;
  row: number;
  kind: HeroKind;
  x: number;
  z: number;
  yaw: number;
  start: number;
  born: number;
  dmg: number;
  f: number;
}
export const freshFronts = (kind: HeroKind): Front[] =>
  Array.from({ length: WAVE.capacity }, () => ({
    target: 0 as ZombieId,
    row: -1,
    kind,
    x: 0,
    z: 0,
    yaw: 0,
    start: 0,
    born: 0,
    dmg: 0,
    f: 0,
  }));
