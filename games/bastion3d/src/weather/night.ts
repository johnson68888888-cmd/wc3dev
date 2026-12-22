// Day and night (data/night.ts): night falls before each wave and dawn breaks after it; elites join night waves.

import { inHell } from '../boss/hell.ts';
import { HELL } from '../data/game.ts';
import { ELITE, NIGHT, NIGHT_WAVE } from '../data/night.ts';
import { nightSeconds, waveLimit } from '../data/rules.ts';
import { RUNE_RULE } from '../data/runes.ts';
import { TRIAL_RULES } from '../data/trials.ts';
import { ZRANK } from '../data/zombies.ts';
import { spawnWildRunes } from '../gear/runes.ts';
import { heirGrow } from '../meta/legacy-gear.ts';
import { mapDawn, mapNight } from '../scenario/triggers.ts';
import { E, EV } from '../sim/events.ts';
import { G, ruleOn } from '../sim/game-state.ts';
import { campDawn } from '../zombies/camp-guards.ts';
import { endlessCrowd } from '../zombies/wave-growth.ts';

function fall(wave: number): void {
  if (G.night) return;
  G.night = true;
  heirGrow();
  EV.emit(E.nightFall, 0, 0, 0, wave);
  mapNight(wave);
}

/** Runs after the wave clock. Campaign dusk leads the wave; sandbox dusk coincides with its start. */
export function nightStep(): void {
  const waves = waveLimit(G.rules);
  if (G.wave > G.nightWave) {
    G.nightWave = G.wave;
    G.dawnAt = G.wave >= waves && !G.rules.dayCycle ? 0 : G.time + nightSeconds(G.rules);
    fall(G.wave);
  } else if (!G.rules.dayCycle && !G.night && G.wave < waves && G.nextWave - G.time <= NIGHT.dusk) fall(G.wave + 1);
  else if (G.night && G.dawnAt > 0 && G.time >= G.dawnAt) {
    G.night = false;
    G.dawnAt = 0;
    spawnWildRunes(RUNE_RULE.perDawn);
    EV.emit(E.dawn, 0, 0, 0);
    mapDawn(G.wave);
    campDawn();
  }
}

/** Elites in wave k (difficulty applied). */
export function eliteCount(k: number): number {
  const mul = G.diff * (ruleOn('elites') ? TRIAL_RULES.elites.mul : 1);
  return k < NIGHT_WAVE.from
    ? 0
    : Math.round((NIGHT_WAVE.base + NIGHT_WAVE.perWave * (Math.min(k, G.rules.waves) + endlessCrowd(k))) * mul);
}

/** Whether a champion leads wave k. */
export const hasChampion = (k: number): boolean =>
  (k < G.rules.waves || (!!G.rules.endless && k > G.rules.waves)) &&
  !(inHell() && k === HELL.kingWave) &&
  k % NIGHT_WAVE.champEvery === 0;

/** Queues wave k's elites over its `spread` s from the given sides, and its champion early on. */
export function queueElites(k: number, sides: readonly number[], spread: number): void {
  const n = eliteCount(k);
  const el = ELITE[ZRANK.elite];
  for (let i = 0; i < n; i++)
    G.spawnQ.push({
      side: sides[i % sides.length],
      type: el.type,
      t: G.time + ((i + 0.5) / n) * spread,
      elite: ZRANK.elite,
      wave: k,
    });
  if (hasChampion(k))
    G.spawnQ.push({
      side: sides[0],
      type: ELITE[ZRANK.champion].type,
      t: G.time + spread * 0.3,
      elite: ZRANK.champion,
      wave: k,
    });
}
