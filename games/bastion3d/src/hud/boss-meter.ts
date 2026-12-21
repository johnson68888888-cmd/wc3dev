// Both Hell bosses can still be fighting at the final wave. Reconstruct their bars on save loads and replay seeks.
import { signal } from '@preact/signals';
import { BOSS } from '../boss/boss-state.ts';
import { fatherEnraged, inHell, livingFather, queuedFather } from '../boss/hell.ts';
import { FATHER, HELL_FATHER } from '../data/father.ts';
import { BOSS_PHASE, ZT, ZTYPE } from '../data/zombies.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';
import { pctOf } from './format.ts';
import { bossHp, bossShown, type RichTip } from './state.ts';

export const riseIn = signal(0);
export const kingHp = signal(-1);
export const fatherShown = signal(false);
/** The zombie row of the boss the main bar shows (-1: the Father has not risen yet, or none). */
const shown = { row: -1 };

export function updateBossMeter(king: number, alive: boolean): void {
  const final = inHell() && G.finalSpawned;
  const father = final ? livingFather() : -1;
  const q = final && father < 0 ? queuedFather() : undefined;
  const left = q ? Math.max(0, q.t - G.time) : 0;
  riseIn.value = Math.ceil(left);
  kingHp.value = alive ? Z.hp[king] / Z.mhp[king] : -1;
  fatherShown.value = father >= 0 || !!q;
  bossShown.value = alive || fatherShown.value;
  shown.row = father >= 0 ? father : !fatherShown.value && alive ? king : -1;
  if (father >= 0) bossHp.value = Z.hp[father] / Z.mhp[father];
  else if (q) bossHp.value = 1 - left / HELL_FATHER.delay;
  else if (alive) bossHp.value = kingHp.value;
}

/** What the Plague King does next as it loses health. */
function kingNext(): string {
  const P = BOSS_PHASE;
  if (BOSS.phase < 2) return t`生命降到 ${pctOf(P.p2Hp)} 进入二阶段：召唤 ${P.p2Guards} 只暗夜精锐，开始裂地冲锋`;
  if (BOSS.phase < 3) return t`生命降到 ${pctOf(P.p3Hp)} 进入三阶段：移速 ×${P.p3Spd}，周期释放 ${P.novaR} 米死亡新星`;
  return t`已进入最后阶段`;
}
/** The boss portrait's hover note: its health in numbers and what changes next. */
export function bossTip(): RichTip {
  const father = fatherShown.value;
  const title = father ? FATHER.name : ZT[ZTYPE.boss].name;
  const i = shown.row;
  if (i < 0) return { title, lines: [t`${riseIn.value} 秒后降临`] };
  const rows = [{ k: t`生命`, v: `${Math.ceil(Z.hp[i])} / ${Math.ceil(Z.mhp[i])}` }];
  const next = !father
    ? kingNext()
    : fatherEnraged(i)
      ? t`已狂怒：伤害 ×${HELL_FATHER.fury}`
      : t`生命降到 ${pctOf(HELL_FATHER.furyAt)} 狂怒：伤害 ×${HELL_FATHER.fury}`;
  return { title, rows, lines: [next] };
}
