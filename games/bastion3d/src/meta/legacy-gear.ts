// Legacy rules in the sim (data/legacy.ts): a game's shards, vault copies of gear, the carried item growing back with
// the nights, and the `legacy` start command that brings it in. No DOM.

import { AFFIX, AFFIX_ROLL, GEAR } from '../data/affixes.ts';
import { START_RANGER_Z } from '../data/game.ts';
import { LEGACY, TREE, TREE_KEYS, type TreeKey, type TreeLevels } from '../data/legacy.ts';
import { TRIALS } from '../data/trials.ts';
import { type Gear, gearSlot } from '../gear/gear.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { uSpawn } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { treeBonus } from './tree.ts';

/** Shards the game now ending earns (win: every night survived and the boss), more on a trial. */
export function runShards(win: boolean): number {
  const L = LEGACY;
  const nights = win ? G.rules.waves : Math.max(0, G.wave - 1);
  const kills = Math.floor(G.kills / L.kills) * L.perKills;
  const base = nights * L.perNight + kills + (G.bossDead ? L.boss : 0) + (win ? L.win : 0);
  return Math.round(base * (1 + TRIALS.shards * G.trial));
}

const lvFactor = (lv: number): number => AFFIX_ROLL.lvBase + AFFIX_ROLL.lvStep * lv;
/** g's affix values moved to item level lv (rounded to each affix's step); its level becomes lv. */
function relevel(g: Gear, lv: number): void {
  // An heirloom scales from its own values at its own level, so rounding never drifts across nights.
  const from = g.heirV && g.heir ? g.heir : g.lv;
  const f = lvFactor(lv) / lvFactor(from);
  g.aff.forEach((a, i) => {
    const v = (g.heirV?.[i] ?? a.v) * f;
    a.v = Math.max(AFFIX[a.k].step, Math.round(v / AFFIX[a.k].step) * AFFIX[a.k].step);
  });
  g.lv = lv;
}

/** A vault copy of g: at the vault's item level (if above it), remembering the level it grows back to. */
export function heirloom(g: Gear): Gear {
  const h: Gear = structuredClone(g);
  h.heir = Math.max(g.heir ?? 0, g.lv);
  if (!h.heirV && g.lv === h.heir) h.heirV = g.aff.map((a) => a.v);
  if (h.lv > LEGACY.vaultLv) relevel(h, LEGACY.vaultLv);
  return h;
}

/** Night falls: every carried heirloom below its own level grows one level. */
export function heirGrow(): void {
  let grown = false;
  for (const it of G.hero.items) {
    if (typeof it !== 'object' || !it?.heir || it.lv >= it.heir) continue;
    relevel(it, it.lv + 1);
    grown = true;
  }
  if (grown) heroRefresh();
}

const levelOk = (k: TreeKey, n: number | undefined): boolean =>
  n === undefined || (Number.isInteger(n) && n >= 0 && n <= TREE[k].cost.length);

/** Why the legacy start command can't apply: only before the first step, once, a known gear base, a trial and
 *  talent levels in range. */
export function legacyCheck(g: Gear | null, tree: TreeLevels, trial: number): string {
  if (G.step > 0 || G.legacy) return why('legacyStart');
  if (g && !(g.base in GEAR)) return why('noGear');
  if (!Number.isInteger(trial) || trial < 0 || trial > TRIALS.max) return why('badTrial');
  return TREE_KEYS.every((k) => levelOk(k, tree[k])) ? '' : why('badTree');
}

/** The game starts with the vault item g (or none) worn in its own gear slot, the legacy talents applied, at the
 *  trial level. */
export function legacyApply(g: Gear | null, tree: TreeLevels, trial: number): void {
  G.legacy = true;
  G.trial = trial;
  if (g) G.hero.items[gearSlot(g)] = structuredClone(g);
  G.tree = { ...tree };
  wallet(HUMAN).gold += treeBonus('gold');
  wallet(HUMAN).wood += treeBonus('wood');
  const n = treeBonus('rangers');
  for (let k = 0; k < n; k++) uSpawn('ranger', CAMP.x + k - (n - 1) / 2, CAMP.z + START_RANGER_Z - LEGACY.rangerRow);
}
