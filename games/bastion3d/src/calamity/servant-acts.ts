// What the widow's servants do to their victims: a plain blow each, and the one skill each of them is feared for.
import type { ServantId } from '../data/calamity.ts';
import { BLOOD_STAR, HARVEST, MOONS, MOWS, SERVITORS, STAB } from '../data/calamity-retinue.ts';
import { WIDOW } from '../data/calamity-widow.ts';
import { after, deed, omen } from './arena.ts';
import { floorY } from './lens.ts';
import { alivePrey, holdPrey, mangle, type Prey, preyNear, preyOf, tossPrey } from './prey.ts';
import type { Servant } from './servant.ts';
import { inStrip } from './strip.ts';
import { drivePrey } from './widow-kit.ts';

const { sin, cos, abs, atan2 } = Math;
const hurt = (p: Prey, share: number): void => {
  if (alivePrey(p)) mangle(p, WIDOW.dmg * share);
};
function stab({ x, z, yaw }: Servant): void {
  const { reach, share } = SERVITORS.R21;
  omen('lunge', x, floorY(x, z), z, yaw, reach);
  for (const p of preyNear(x, z, reach + 1)) if (inStrip(p, x, z, yaw, 0, reach, STAB)) hurt(p, share);
}
function bolt(s: Servant): void {
  const { x, z, yaw, mark } = s;
  if (!mark || !alivePrey(mark)) return;
  omen('bolt', x + sin(yaw) * 2, floorY(x, z) + 4.6, z + cos(yaw) * 2, yaw, 0.4, [mark.x, mark.z]);
  after(s, 0.4, boltLands, mark.key);
}
const boltLands = deed('bolt-lands', (_s: Servant, key: number) => {
  const p = preyOf(key);
  if (p) hurt(p, SERVITORS.R22.share);
});
function mow({ x, z, yaw }: Servant): void {
  const { reach, share } = SERVITORS.R25;
  omen('mow', x, floorY(x, z), z, yaw, reach);
  for (const p of preyNear(x, z, reach)) {
    const off = atan2(p.x - x, p.z - z) - yaw;
    if (abs(atan2(sin(off), cos(off))) < MOWS) hurt(p, share);
  }
}
/** One of the three crescents; it goes on after he has stopped. */
function moon(s: Servant, k: number): void {
  const { x, z, yaw } = s;
  omen('moon', x, floorY(x, z), z, yaw, MOONS.runs, [k]);
  after(s, MOONS.over * 0.5, moonCuts, x, z, yaw, k);
}
const moonCuts = deed('moon-cuts', (_s: Servant, x: number, z: number, yaw: number, k: number) => {
  for (const p of preyNear(x, z, MOONS.runs + 2))
    if (inStrip(p, x, z, yaw, 0, MOONS.runs, MOONS.half)) {
      drivePrey(p, x, z, k === 2 ? 2 : 0.6);
      hurt(p, MOONS.share);
    }
});
function star(s: Servant): void {
  const { x, z, aim } = s;
  omen('starfall', aim.x, floorY(aim.x, aim.z), aim.z, s.yaw, BLOOD_STAR.r, [x, floorY(x, z) + 10.5, z]);
  after(s, BLOOD_STAR.falls + BLOOD_STAR.lasts * 0.5, starStrikes, aim.x, aim.z, BLOOD_STAR.share, 0);
  after(s, BLOOD_STAR.bursts, starStrikes, aim.x, aim.z, BLOOD_STAR.burst, 1.6);
}
const starStrikes = deed('star-strikes', (_s: Servant, x: number, z: number, share: number, high: number) => {
  for (const p of preyNear(x, z, BLOOD_STAR.r)) {
    if (high) tossPrey(p, high);
    else holdPrey(p, 0.6);
    hurt(p, share);
  }
});
function harvest(s: Servant): void {
  const { x, z, yaw } = s;
  omen('harvest', x, floorY(x, z), z, yaw, HARVEST.r);
  for (const p of preyNear(x, z, HARVEST.r)) {
    holdPrey(p, 0.4);
    hurt(p, HARVEST.share);
  }
  after(s, HARVEST.draws, hooks, x, z);
  after(s, HARVEST.bursts + 0.16, hookedBurst, x, z);
}
/** Hooked and drawn in. */
const hooks = deed('harvest-hooks', (_s: Servant, x: number, z: number) => {
  for (const p of preyNear(x, z, HARVEST.r)) drivePrey(p, 2 * p.x - x, 2 * p.z - z, 2);
});
const hookedBurst = deed('harvest-bursts', (_s: Servant, x: number, z: number) => {
  for (const p of preyNear(x, z, HARVEST.r)) {
    tossPrey(p, 2);
    hurt(p, HARVEST.burst);
  }
});
const BLOWS: Readonly<Record<ServantId, (s: Servant) => void>> = { R21: stab, R22: bolt, R25: mow };
const SKILLS: Readonly<Record<ServantId, (s: Servant, k: number) => void>> = { R21: moon, R22: star, R25: harvest };
export function landServant(s: Servant, k: number): void {
  if (s.clip === 'Feat') SKILLS[s.id](s, k);
  else if (s.clip === 'Strike') BLOWS[s.id](s);
}
