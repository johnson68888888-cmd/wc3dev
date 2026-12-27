// Natural beds follow the local camera. Music still follows the strategic state of the whole match.
import { SFX_LANDSCAPE } from '../assets/sfx/sfx-landscape.ts';
import { BLD } from '../buildings/buildings.ts';
import { SOUNDSCAPE as MIX } from '../data/soundscape.ts';
import { fireLevel } from '../fire/fire-sound.ts';
import { CAM } from '../render/camera.ts';
import { WX } from '../scenario/scn-state.ts';
import { FLOW_F, HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { wind } from '../weather/wind-state.ts';
import { inSight } from '../world/vision.ts';
import { Z } from '../zombies/zombies.ts';
import { Snd } from './sound.ts';
import { fightingNearby, sky, snowCover, terrain } from './surroundings.ts';

type Layer = keyof typeof SFX_LANDSCAPE;
const all = Object.keys(SFX_LANDSCAPE) as Layer[];
const brood = new Set(['pool', 'hive', 'nest']);
const market = new Set(['cc', 'house', 'saw', 'barracks']);
const local = { crowd: 0, town: 0, pool: 0, dock: 0, alarm: false };

function level(key: Layer, value: number): void {
  Snd.layers.set(key, Math.round(value * MIX.resolution) / MIX.resolution);
}

/** Called once for each active row in the existing mood scan. A wave across the map has its own warning. */
export function hearCrowd(i: number): void {
  if (local.crowd >= MIX.swarm || Z.f[i] !== FLOW_F) return;
  const d2 = (Z.x[i] - CAM.tx) ** 2 + (Z.z[i] - CAM.tz) ** 2;
  if (d2 >= MIX.hordeReach ** 2 || !inSight(Z.x[i], Z.z[i])) return;
  local.crowd += (1 - d2 / MIX.hordeReach ** 2) ** 2;
}

function activity(key: string, gain: number): void {
  if (brood.has(key)) local.pool = Math.max(local.pool, gain);
  else if (key === 'dock') local.dock = Math.max(local.dock, gain);
  else if (market.has(key)) local.town += gain;
}

function buildings(x: number, z: number): void {
  local.town = local.pool = local.dock = 0;
  local.alarm = local.crowd >= MIX.alarm || fightingNearby(x, z);
  for (const b of BLD) {
    if (!b.alive || !b.seen || !b.done) continue;
    const d2 = (b.x - x) ** 2 + (b.z - z) ** 2;
    if (d2 >= MIX.townReach ** 2) continue;
    const ally = isAlly(HUMAN, b.f);
    if (!ally && !inSight(b.x, b.z)) continue;
    if (ally && G.time >= b.hitT && G.time - b.hitT < MIX.clash) local.alarm = true;
    if (!b.def.wall) activity(b.def.key, 1 - Math.sqrt(d2) / MIX.townReach);
  }
}

function outdoors(night: boolean, trees: number, fire: number): void {
  const weather = sky();
  const snow = weather === 'snow';
  const rain = weather === 'rain';
  const hushed = snow || rain || snowCover() || G.scn.surge > 0 || local.alarm;
  const quiet = Math.min(1, Math.max(local.pool, fire / MIX.fireHush));
  const birds = (1 - quiet) * (hushed ? 0 : weather === 'fog' ? MIX.fog : 1);
  const breeze = MIX.breeze + (1 - MIX.breeze) * wind.amp;
  const wintry = G.scn.wx === WX.blizzard;
  level('air-day', night ? 0 : MIX.day * birds);
  level('air-night', night ? MIX.night * birds : 0);
  level('air-rain', rain ? MIX.rain : 0);
  level('air-snow', snow ? (wintry ? MIX.blizzard : MIX.snow) : 0);
  level('air-wood', MIX.forest * trees * breeze);
  level('air-wind', weather === 'fog' || (hushed && !snow && !rain) ? MIX.wind * breeze : 0);
}

function settlement(night: boolean): void {
  const storm = sky() === 'rain' || sky() === 'snow';
  const town = Math.min(1, local.town / MIX.townSize);
  const peace = local.alarm ? 0 : town * (storm ? MIX.stormTown : 1);
  level('air-town', night ? 0 : MIX.town * peace);
  level('air-watch', night ? MIX.watch * peace : 0);
  level('air-siege', local.alarm ? MIX.siege * town : 0);
  level('air-pool', MIX.pool * local.pool);
}

/** Finish the current scan and clear its accumulator before the next one, including transitions to the menu. */
export function landscape(playing: boolean, night: boolean): void {
  if (playing && Snd.on) {
    const x = CAM.tx;
    const z = CAM.tz;
    const region = terrain(x, z, MIX.shore);
    buildings(x, z);
    const fire = fireLevel(x, z, inSight);
    outdoors(night, region.trees, fire);
    settlement(night);
    level('air-water', MIX.water * Math.max(region.water, local.dock));
    level('air-fire', MIX.fire * fire);
    level('air-horde', MIX.horde * Math.min(1, local.crowd / MIX.swarm));
  } else {
    for (const key of all) level(key, 0);
  }
  local.crowd = 0;
}
