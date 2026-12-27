// The actor responds to what was selected or ordered. Room and equipment sounds cover silent actions.
import type { HaltOrder, PointOrder } from '@wc3dev/rts/sim';
import type { AckKind } from '@wc3dev/sfx';
import { SFX_VOICES_EN } from '../assets/sfx/sfx-voices-en.ts';
import type { SpokenLine } from '../data/battle-sound.ts';
import { MINISTRY } from '../data/priest.ts';
import { REPLY, SOUNDSCAPE } from '../data/soundscape.ts';
import type { UnitKey } from '../data/units.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { wind } from '../weather/wind-state.ts';
import { cellIdx, gLevel } from '../world/grid.ts';
import { explored, inSight } from '../world/vision.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { fightingNearby, sky, snowCover, terrain, windTurned } from './surroundings.ts';

export type Intent = PointOrder | HaltOrder | 'target' | 'garrison';
const attacks: Partial<Record<UnitKey, SpokenLine>> = {
  ranger: 'en-ranger-4',
  sniper: 'en-sniper-4',
  mortar: 'en-mortar-4',
  firebearer: 'en-firebearer-3',
  'ivory-priestess': 'en-ivory-priestess-4',
  'pyre-magister': 'en-pyre-magister-4',
  'frost-saint': 'en-frost-saint-4',
  'thunder-arbiter': 'en-thunder-arbiter-3',
};
const combatOnly = new Set(['star-archer', 'storm-adept', 'dwarf-mortar', 'net-hunter', 'time-weaver']);

function target(s: Soldier): boolean {
  if (s.mode !== ANIM.attack && s.shotT > REPLY.shot) return false;
  const i = zRowOf(s.tid, s.tzi);
  return i >= 0 && Z.state[i] !== ZSTATE.dying && inSight(Z.x[i], Z.z[i]);
}

function peaceful(s?: Soldier): boolean {
  if (sky() !== 'clear' || G.spawnQ.length || G.scn.surge || wind.amp > REPLY.still) return false;
  if (!s || fightingNearby(s.x, s.z)) return false;
  return s.shotT > REPLY.quiet && G.time - s.hitT > REPLY.quiet && s.mode !== ANIM.attack && s.tid < 0;
}

function weatherLine(key: string, line: string): string {
  const clear = sky() === 'clear' && !G.scn.surge;
  if (key === 'star-archer') return clear && G.night ? line : 'en-star-archer-5';
  if (key === 'thunder-arbiter' && clear) return 'en-thunder-arbiter-2';
  if (key === 'frost-adept' && (snowCover() || sky() === 'snow')) return 'en-frost-adept-1';
  if (!clear || snowCover() || G.wet > SOUNDSCAPE.dry) return line;
  if (key === 'firebearer' && !G.night) return 'en-firebearer-1';
  return key === 'dwarf-gunner' ? 'en-dwarf-gunner-2' : line;
}

function ranger(line: string, s?: Soldier): string {
  if (!s) return 'en-ranger-6';
  if (target(s)) return 'en-ranger-2';
  if (windTurned()) return 'en-ranger-5';
  return terrain(s.x, s.z, REPLY.woods).trees ? line : 'en-ranger-6';
}

function woundedNearby(p: Soldier): boolean {
  for (const s of SOL) {
    if (!s.alive || s.f !== p.f || s.hp >= s.def.hp || s === p) continue;
    if ((s.x - p.x) ** 2 + (s.z - p.z) ** 2 <= MINISTRY.radius ** 2) return true;
  }
  return false;
}

function surroundings(key: string, line: string, s?: Soldier): string {
  if (key === 'storm-adept' && sky() === 'rain') return 'en-storm-adept-6';
  if (key === 'priest' && s && woundedNearby(s)) return 'en-priest-1';
  if (key === 'ivory-priestess' && s && terrain(s.x, s.z, REPLY.woods).trees) return 'en-ivory-priestess-1';
  return weatherLine(key, line);
}

function selection(key: string, line: string, s?: Soldier): string {
  if (key === 'ranger') return ranger(line, s);
  if (key === 'sniper' && s && target(s) && sky() === 'clear' && !G.scn.surge) return 'en-sniper-1';
  if (key === 'star-archer' && s && target(s)) return 'en-star-archer-2';
  if (key === 'frost-saint' && peaceful(s)) return 'en-frost-saint-2';
  return surroundings(key, line, s);
}

function needsTerrain(key: UnitKey, x: number, z: number): boolean {
  if (key === 'ivory-priestess' || key === 'woodland-pikeman') return !terrain(x, z, REPLY.woods).trees;
  if (key === 'dwarf-gunner' || key === 'hammer-guard') return !explored(x, z) || !gLevel[cellIdx(x, z)];
  return false;
}

function advancing(s: Soldier, x: number, z: number): string {
  const key = s.def.key;
  const equipment = `unit-${key}-order`;
  if (combatOnly.has(key) || needsTerrain(key, x, z)) return equipment;
  if (key === 'dawn-sister' && x - s.x > Math.max(REPLY.east, Math.abs(z - s.z))) return 'en-dawn-sister-4';
  if (key === 'thunder-arbiter' && sky() === 'rain') return 'en-thunder-arbiter-3';
  if (key === 'frost-saint' || key === 'abyss-empress') return equipment;
  return replySample(key, 'order');
}

function fighting(key: UnitKey, aimed: boolean): string {
  const direct = attacks[key];
  if (direct) return direct;
  if (key === 'hero') return aimed ? 'en-hero-4' : 'unit-hero-order';
  if (key === 'dwarf-gunner') return aimed ? 'en-dwarf-gunner-4' : 'unit-dwarf-gunner-order';
  if (key === 'star-archer' && !aimed) return 'unit-star-archer-order';
  if (key === 'blademaster' || key === 'woodland-pikeman' || key === 'hammer-guard') return `unit-${key}-order`;
  return replySample(key, 'order');
}

/** Standard reply for training or a non-player actor. No target, route or threat is assumed. */
export function replySample(key: string, kind: AckKind, speaker?: Soldier): string {
  const line = `en:${key}:${kind}`;
  if (!Object.hasOwn(SFX_VOICES_EN, line)) return `unit-${key}-${kind}`;
  return kind === 'select' ? selection(key, line, speaker) : line;
}

export function orderSample(s: Soldier, intent: Intent, x = s.x, z = s.z): string {
  if (intent === 'hold' && s.def.key === 'ranger') return 'en-ranger-7';
  if (intent === 'hold' && s.def.key === 'star-archer') return 'en-star-archer-6';
  if (intent === 'stop' || intent === 'hold' || intent === 'garrison') return `unit-${s.def.key}-order`;
  if (intent === 'target' || intent === 'attack') return fighting(s.def.key, intent === 'target');
  return advancing(s, x, z);
}
