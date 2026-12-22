// Descriptions shared by the technology tree and the selected research detail.
import { TECH_BONUS as B, type Branch, branchLevel, refineMul, type TechKey } from '../data/research.ts';
import { t } from '../i18n/t.ts';
import { pctOf } from './format.ts';
export function studyEffect(key: TechKey, level: number, pick?: Branch): string {
  const a = branchLevel(level, pick, 0);
  const b = branchLevel(level, pick, 1);
  if (key === 'weapon')
    return t`全军与防御塔伤害 +${pctOf(B.weaponDmg[a])}${pick === 1 ? t`，攻速 +${pctOf(B.speed)}` : ''}`;
  if (key === 'armor') return t`士兵护甲 +${B.armorAdd[a]}，生命 +${pctOf(B.armorHp[b])}`;
  return t`建筑生命 +${pctOf(B.fortHp[a])}，防御塔射程 +${B.fortRange[b]} 米`;
}

/** What refinement level `n` of a track gives in all, on top of its fixed levels. */
export function refineEffect(key: TechKey, n: number): string {
  const next = pctOf(refineMul(n) - 1);
  const now = pctOf(refineMul(n - 1) - 1);
  const gain =
    key === 'weapon'
      ? t`全军与防御塔伤害再 +${next}`
      : key === 'armor'
        ? t`士兵生命再 +${next}`
        : t`建筑生命再 +${next}`;
  return t`${gain}（现 +${now}）。可以一直精研，越往后越贵、加成越少`;
}
