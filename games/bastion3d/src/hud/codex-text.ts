// Hover notes of the launcher's legacy cards: what a codex entry does once lit, and how shards are earned and spent.
import { CODEX } from '../data/codex.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { LEGACY } from '../data/legacy.ts';
import type { LegendKey } from '../data/legend.ts';
import { SETS, type SetKey } from '../data/sets.ts';
import { TRIALS } from '../data/trials.ts';
import { t } from '../i18n/t.ts';
import { pctOf } from './format.ts';
import { artText, devourRule, growthRule, legendText, setText } from './gear-text.ts';

/** What a lit codex entry does: a legend's effect, a set's name and bonuses, a growth item's or artifact's rule. */
export function codexLines(id: string): string[] {
  const [kind, key, piece] = id.split(':');
  if (kind === 'leg') return [legendText(key as LegendKey)];
  if (kind === 'set') {
    const [two, three] = setText(key as SetKey);
    const set = SETS[key as SetKey];
    return [t`${set.name}第 ${Number(piece) + 1} 件，共 ${set.pieces.length} 件`, t`2 件：${two}`, t`3 件：${three}`];
  }
  if (id === 'blade') return [growthRule()];
  if (id === 'box') return [devourRule()];
  const hero = HERO_KINDS.find((k) => HEROES[k].artifact.codexId === id);
  return hero ? [artText(hero)] : [];
}

/** Where shards come from and what they buy. */
export const shardLines = (): string[] => [
  t`每守过一夜 ${LEGACY.perNight}，每 ${LEGACY.kills} 击杀 ${LEGACY.perKills}，击败尸王 ${LEGACY.boss}，胜利 ${LEGACY.win}`,
  t`集齐一页图鉴 ${CODEX.reward}；试炼每级碎片 +${pctOf(TRIALS.shards)}`,
  t`用来升级传承天赋`,
];
