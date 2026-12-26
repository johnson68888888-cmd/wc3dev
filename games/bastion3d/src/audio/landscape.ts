// Sample the surroundings of the camera at the existing music mood tick, without an extra horde scan.
import type { SFX_LANDSCAPE } from '../assets/sfx/sfx-landscape.ts';
import { BLD } from '../buildings/buildings.ts';
import { SOUNDSCAPE as MIX } from '../data/soundscape.ts';
import { fireLevel } from '../fire/fire-sound.ts';
import { CAM } from '../render/camera.ts';
import { CELL, gBlock, HALF, MAP, N } from '../world/grid.ts';
import { Snd } from './sound.ts';

function level(key: keyof typeof SFX_LANDSCAPE, value: number): void {
  Snd.layers.set(key, Math.round(value * MIX.resolution) / MIX.resolution);
}

function shore(x: number, z: number): number {
  const cx = Math.floor(x + HALF);
  const cz = Math.floor(z + HALF);
  let nearest = MIX.shore ** 2;
  for (let dz = -MIX.shore; dz <= MIX.shore; dz += MIX.stride) {
    if (cz + dz < 0 || cz + dz >= N) continue;
    for (let dx = -MIX.shore; dx <= MIX.shore; dx += MIX.stride) {
      if (cx + dx < 0 || cx + dx >= N || gBlock[(cz + dz) * N + cx + dx] !== CELL.water) continue;
      nearest = Math.min(nearest, dx * dx + dz * dz);
    }
  }
  return 1 - Math.sqrt(nearest) / MIX.shore;
}

const brood = new Set(['pool', 'hive', 'nest']);
const market = new Set(['cc', 'house', 'saw', 'barracks']);

/** Blend explored settlements and natural sounds by distance from the camera. */
function nearby(x: number, z: number, playing: boolean): void {
  if (!playing) {
    level('air-town', 0);
    level('air-water', 0);
    level('air-pool', 0);
    level('air-fire', 0);
    return;
  }
  let town = 0;
  let pool = 0;
  let water = shore(x, z);
  for (const b of BLD) {
    if (!b.alive || !b.seen || !b.done || b.def.wall) continue;
    const d2 = (b.x - x) ** 2 + (b.z - z) ** 2;
    if (d2 >= MIX.townReach ** 2) continue;
    const gain = 1 - Math.sqrt(d2) / MIX.townReach;
    const key = b.def.key;
    if (brood.has(key)) pool = Math.max(pool, gain);
    else if (key === 'dock') water = Math.max(water, gain);
    else if (market.has(key)) town += gain;
  }
  level('air-town', MIX.town * Math.min(1, town / MIX.townSize));
  level('air-water', MIX.water * water);
  level('air-pool', MIX.pool * pool);
  level('air-fire', MIX.fire * fireLevel(x, z));
}

export function landscape(playing: boolean, night: boolean, near: number, wave: boolean): void {
  if (!Snd.on) return;
  const rain = playing && MAP.weather === 'rain';
  const snow = playing && MAP.weather === 'snow';
  const birds = rain || snow ? MIX.stormBirds : 1;
  level('air-day', playing && !night ? MIX.day * birds : 0);
  level('air-night', playing && night ? MIX.night * birds : 0);
  level('air-rain', rain ? MIX.rain : 0);
  level('air-snow', snow ? MIX.snow : 0);
  level('air-horde', playing ? MIX.horde * Math.min(1, near / MIX.swarm + (wave ? MIX.warn : 0)) : 0);
  nearby(CAM.tx, CAM.tz, playing);
}
