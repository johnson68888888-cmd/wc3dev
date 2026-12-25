// Decisions of event presentation without DOM / three / sim state: which effect, which message, where.

import { BLOAT } from '../data/bloat.ts';
import { EVENT_FX, EVENT_PICK, PRESENT } from '../data/event-fx.ts';
import { LEGION_STATS, SPECIAL_STATS } from '../data/foe-stats.ts';
import { WAVE_DEF, WAVES } from '../data/game.ts';
import { Q } from '../data/quality.ts';
import { RAM } from '../data/ram.ts';
import { waveTheme } from '../data/wave-themes.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import type { BannerText } from '../hud/wave-banner.tsx';
import { t } from '../i18n/t.ts';

/** Message tone (hud/state.ts `msg` class). */
type Tone = '' | 'good' | 'warn' | 'bad';
/** A HUD message with its tone. */
export interface Say {
  text: string;
  tone: Tone;
}

const SIDE_NAMES = [t`东`, t`西`, t`南`, t`北`];
/** "东、南" for a wave's side bit mask (bit 0 east … bit 3 north). */
export function sideNames(sides: number): string {
  return SIDE_NAMES.filter((_, s) => sides & (1 << s)).join(t`、`);
}

const isFinal = (k: number, waves = WAVES): boolean => k >= waves;

/** A commander's squad of `n` from `side` (DIRS4) charges after gathering outside the guns' reach. */
export const hordeChargeMsg = (side: number, n: number): string =>
  t`${SIDE_NAMES[side] ?? ''}面的尸群集结完毕，${n} 只开始冲锋`;

/** Bearings from +x (east) round through +z (south), in eighths. */
const BEARINGS = [t`东`, t`东南`, t`南`, t`西南`, t`西`, t`西北`, t`北`, t`东北`];
/** The warning when the horde's rot starts toward a new nest; `mrad` = its bearing from the base * 1000. */
export const rotSpreadMsg = (mrad: number): string =>
  t`${BEARINGS[((Math.round(mrad / 1000 / (Math.PI / 4)) % 8) + 8) % 8]}方腐土蔓延，尸潮要长新尸巢`;

/** Message of wave `k` (1-based) with `total` zombies from `sides`. */
export function waveStartMsg(k: number, total: number, sides: number, waves = WAVES, hell = false): string {
  return isFinal(k, waves)
    ? t`最终尸潮！四面八方 ${total} 只僵尸，尸王亲临！`
    : t`第 ${k} 波「${waveTheme(k, hell).title}」从${sideNames(sides)}面来袭（${total} 只）`;
}

/** The night warning before wave `k`: the title and up to `PRESENT.warnKinds` special kinds in it (the boss, the
 *  champion, elites when `elites` > 0, then rams and bloaters once their wave is reached). */
export function nightWarning(k: number, elites: number, champion: boolean, waves = WAVES): BannerText {
  const kinds: string[] = [];
  if (isFinal(k, waves)) kinds.push(ZT[ZTYPE.boss].name);
  if (champion) kinds.push(LEGION_STATS.C01.name);
  if (elites > 0) kinds.push(SPECIAL_STATS.elite.name);
  if (k >= RAM.from) kinds.push(SPECIAL_STATS.ram.name);
  if (k >= BLOAT.from) kinds.push(SPECIAL_STATS.bloat.name);
  const shown = kinds.slice(0, PRESENT.warnKinds);
  return {
    kicker: t`夜幕降临`,
    title: isFinal(k, waves) ? t`最终尸潮将至` : t`第 ${k} 波尸潮将至`,
    elites: shown,
    filler: shown.length ? t`混在尸群中` : '',
  };
}

/** Warning `WAVE_DEF.warnBefore` s ahead of wave `k`. */
export function waveWarnMsg(k: number, waves = WAVES): string {
  const s = WAVE_DEF.warnBefore;
  return isFinal(k, waves) ? t`最终尸潮将在 ${s} 秒后到来……` : t`第 ${k} 波尸潮将在 ${s} 秒后到来`;
}

/** Message when night `k` falls; `elites` > 0 adds the elite hint. */
export function nightFallMsg(k: number, elites: number, waves = WAVES): string {
  return isFinal(k, waves)
    ? t`最后的长夜降临了……`
    : t`夜幕降临：尸群更快更凶，视野缩小${elites ? t`，精英混在尸潮里` : ''}`;
}

/** The final assault wakes `n` sleepers; nothing to say when none. */
export function finalAssaultMsg(n: number): string | null {
  return n > 0 ? t`地图上所有沉睡的僵尸（${n} 只，含未清剿的营地）一齐苏醒，向基地发起总攻！` : null;
}

/** Hit effect recipe: the boss bleeds its own way, hard hits (over `EVENT_PICK.hardHit`) splash more; crits always. */
export function hitFx(v: number, type: number, crit: boolean): (typeof EVENT_FX)[keyof typeof EVENT_FX] {
  if (type === ZTYPE.boss) return EVENT_FX.bossHit;
  return crit || v > EVENT_PICK.hardHit ? EVENT_FX.zombieHitHard : EVENT_FX.zombieHit;
}

/** Blood decal size of a dying zombie; `r` in [0, 1) varies the ordinary ones. */
export function decalSize(type: number, r: number): number {
  const d = EVENT_PICK.decal;
  return type === ZTYPE.fat ? d.fat : type === ZTYPE.boss ? d.boss : d.min + r * d.range;
}

/** Slot of the n-th item stamped into a ring buffer of `max` slots (the oldest is overwritten first). */
export function ringSlot(n: number, max: number): number {
  return n % max;
}

/** The "a soldier rose as a zombie" message is repeated at most once per `PRESENT.riseMsgGap` s. */
export function riseMsgDue(now: number, last: number): boolean {
  return now - last > PRESENT.riseMsgGap;
}

/** Announcement of a dropped item of quality `q`; null below `PRESENT.lootMsgFrom`. */
export function lootMsg(q: number, gearName: string): Say | null {
  return q >= PRESENT.lootMsgFrom ? { text: t`掉落了${gearName}！`, tone: q >= Q.purple ? 'good' : '' } : null;
}

/** Point `r` m from (x, z) at angle `a` (rad); `u` in [0, 1) picks the radius so burns spread evenly over the disc. */
export function discPoint(x: number, z: number, r: number, a: number, u: number): [number, number] {
  const d = Math.sqrt(u) * r;
  return [x + Math.cos(a) * d, z + Math.sin(a) * d];
}

/** "Not enough resources" note when a bulk order (walls upgraded, repairs) went through for only `n` of `asked`. */
export function shortfallMsg(lead: string, n: number, asked: number, unit: string): string | null {
  return n < asked ? t`资源不足，${lead} ${n} / ${asked} ${unit}` : null;
}

/** Item trade message. */
export function tradeMsg(bought: boolean, itemName: string): string {
  return t`${bought ? t`购买` : t`出售`}了${itemName}`;
}

/** Skill learned: ultimates get their own wording. */
export function learnMsg(heroName: string, skillName: string, lv: number, ult: boolean): string {
  return ult ? t`${heroName}领悟了终极技能「${skillName}」（${lv} 级）` : t`学会了「${skillName}」（${lv} 级）`;
}

/** Training done: heroes "arrive". */
export function trainedMsg(name: string, hero: boolean): string {
  return hero ? t`英雄${name}已就位` : t`${name}训练完成`;
}

/** Message and ruin recipe when a building of width `w` falls; ordinary walls and the camp centre stay quiet. */
export function ruinPlan(
  def: { key: string; w: number; wall?: boolean; name: string },
  houseZombies: number,
): {
  big: boolean;
  say: Say | null;
} {
  const big = def.w >= EVENT_PICK.bigW;
  if (def.key === 'house') return { big, say: { text: t`民居被攻破，涌出 ${houseZombies} 只行尸！`, tone: 'warn' } };
  if (!def.wall && def.key !== 'cc') return { big, say: { text: t`${def.name}被摧毁`, tone: 'warn' } };
  return { big, say: null };
}

/** A wall upgrade puff is drawn for the first `PRESENT.wallDust` in a batch, and only near the view. */
export function wallDustDue(drawn: number, near: boolean): boolean {
  return drawn < PRESENT.wallDust && near;
}

/** Camp cleared message. */
export function campClearedMsg(tierName: string, gold: number, xp: number): string {
  return t`清剿了${tierName}：+${gold} 金币${xp ? t`，英雄 +${xp} 经验` : ''}`;
}

/** The message log line for gear melted off the ground since the last one: `auto` auto-salvaged as it fell, `evict`
 *  pushed out by the ground cap; `mats` what they paid ('精铁 6、铭刻石 2'). '' when there were none. */
export function meltMsg(auto: number, evict: number, mats: string): string {
  if (auto && evict) return t`自动分解 ${auto} 件、地上装备满出 ${evict} 件，折成材料：${mats}`;
  if (auto) return t`自动分解了 ${auto} 件装备：${mats}`;
  return evict ? t`地上装备已满，最早的 ${evict} 件低级装备已分解：${mats}` : '';
}
