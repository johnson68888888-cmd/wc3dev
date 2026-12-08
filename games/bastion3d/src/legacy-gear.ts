// Legacy rules in the sim (data/legacy.ts): a game's shards, vault copies of gear, the carried item growing back with
// the nights, and the `legacy` start command that brings it in. No DOM.
import { AFFIX, AFFIX_ROLL, GEAR } from './data/affixes.ts';
import { WAVES } from './data/game.ts';
import { LEGACY } from './data/legacy.ts';
import { G } from './game-state.ts';
import type { Gear } from './gear.ts';
import { heroRefresh } from './hero.ts';

/** Shards the game now ending earns (win: every night survived and the boss). */
export function runShards(win: boolean): number {
  const L = LEGACY;
  const nights = win ? WAVES : Math.max(0, G.wave - 1);
  const kills = Math.floor(G.kills / L.kills) * L.perKills;
  return nights * L.perNight + kills + (G.bossDead ? L.boss : 0) + (win ? L.win : 0);
}

const lvFactor = (lv: number): number => AFFIX_ROLL.lvBase + AFFIX_ROLL.lvStep * lv;
/** g's affix values moved to item level lv (rounded to each affix's step); its level becomes lv. */
function relevel(g: Gear, lv: number): void {
  const f = lvFactor(lv) / lvFactor(g.lv);
  for (const a of g.aff) a.v = Math.max(AFFIX[a.k].step, Math.round((a.v * f) / AFFIX[a.k].step) * AFFIX[a.k].step);
  g.lv = lv;
}

/** A vault copy of g: at the vault's item level (if above it), remembering the level it grows back to. */
export function heirloom(g: Gear): Gear {
  const h: Gear = structuredClone(g);
  h.heir = Math.max(g.heir ?? 0, g.lv);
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

/** Why the legacy start command can't apply: only before the first step, once, with a known gear base. */
export function legacyCheck(g: Gear | null): string {
  if (G.step > 0 || G.legacy) return '只能在开局时带入';
  return !g || g.base in GEAR ? '' : '没有这件装备';
}

/** The game starts with the vault item g (or none) in the first inventory slot. */
export function legacyApply(g: Gear | null): void {
  G.legacy = true;
  if (g) G.hero.items[0] = structuredClone(g);
}
