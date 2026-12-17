// Field runes (data/runes.ts): spawning on the wild map / cleared camps and automatic pickup by the living hero.

import { hypot, TAU } from '@wc3dev/core';
import { JEWEL_KEYS, JEWELS } from '../data/forge.ts';
import { RUNE_KEYS, RUNE_RULE, type RuneKey } from '../data/runes.ts';
import { SKILL_KEYS, type SkillKey } from '../data/skills.ts';
import { heroUnit } from '../heroes/hero.ts';
import { grantDmg2x, grantHaste } from '../heroes/item-use.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { spawnRuneAt } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { SOL } from '../units/units.ts';
import { blockedAt, CAMP, CELL, cellX, cellZ, gBlock, HALF, inMap, MAP, N } from '../world/grid.ts';
import { healable } from './curses.ts';
import { grantJewel } from './jewels.ts';

function isShoreCell(c: number): boolean {
  if (gBlock[c] !== CELL.free) return false;
  const ix = c % N;
  const iz = (c / N) | 0;
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const nx = ix + dx;
      const nz = iz + dz;
      if (inMap(nx, nz) && gBlock[nz * N + nx] === CELL.water) return true;
    }
  }
  return false;
}

/** Spawns `count` runes on free ground around CAMP, plus 1 bonus shore rune on sea/lake maps. */
export function spawnWildRunes(count: number): void {
  const limit = HALF - 6;
  for (let n = 0; n < count && G.runes.length < RUNE_RULE.max; n++) {
    for (let tries = 0; tries < 24; tries++) {
      const a = SR.boons() * TAU;
      const d = RUNE_RULE.minDist + SR.boons() * (RUNE_RULE.maxDist - RUNE_RULE.minDist);
      const x = CAMP.x + Math.cos(a) * d;
      const z = CAMP.z + Math.sin(a) * d;
      if (Math.abs(x) > limit || Math.abs(z) > limit || blockedAt(x, z)) continue;
      spawnRuneAt(x, z);
      break;
    }
  }
  if (MAP.water === 'none' || G.runes.length >= RUNE_RULE.max) return;
  for (let tries = 0; tries < 48; tries++) {
    const ix = 6 + Math.floor(SR.boons() * (N - 12));
    const iz = 6 + Math.floor(SR.boons() * (N - 12));
    const c = iz * N + ix;
    if (!isShoreCell(c)) continue;
    spawnRuneAt(cellX(c), cellZ(c));
    break;
  }
}

/** Per step: checks whether the living hero walks over any rune and activates its powerup. Allocates nothing. */
export function runeStep(): void {
  const runes = G.runes;
  if (!runes.length) return;
  const h = heroUnit();
  if (!h) return;
  const r2 = RUNE_RULE.pickR * RUNE_RULE.pickR;
  for (let i = runes.length - 1; i >= 0; i--) {
    const rn = runes[i];
    const dx = h.x - rn.x;
    const dz = h.z - rn.z;
    if (dx * dx + dz * dz > r2) continue;
    runes.splice(i, 1);
    activateRune(rn.kind, rn.x, rn.z);
  }
}

function activateRune(kind: RuneKey, x: number, z: number): void {
  if (kind === 'dmg2x') {
    grantDmg2x(RUNE_RULE.buffDur);
  } else if (kind === 'haste') {
    grantHaste(RUNE_RULE.buffDur);
  } else if (kind === 'regen') {
    for (let k = 0; k < SOL.length; k++) {
      const s = SOL[k];
      if (s.alive && healable(s) && hypot(s.x - x, s.z - z) <= RUNE_RULE.regenR) s.hp = s.def.hp;
    }
    for (let k = 0; k < SKILL_KEYS.length; k++) G.hero.cd[SKILL_KEYS[k] as SkillKey] = 0;
  } else if (kind === 'gold') {
    wallet(HUMAN).gold += RUNE_RULE.gold;
    wallet(HUMAN).wood += RUNE_RULE.wood;
    runGain(IN.camp, RUNE_RULE.gold, RUNE_RULE.wood);
    const color = Math.floor(SR.boons() * JEWELS.length);
    grantJewel(color);
    EV.emit(E.stoneGot, x, 0, z, 0, JEWEL_KEYS.indexOf(JEWELS[color][0]));
  }
  EV.emit(E.runePick, x, 0, z, 0, RUNE_KEYS.indexOf(kind));
}
