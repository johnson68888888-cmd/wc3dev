// Settings 机制 tab: structured rule entries (grouped + icon + concise brief + full formula tooltip) read live from
// the rule data tables, plus flat lines for rules-help.test.ts.
import { BLOAT } from '../data/bloat.ts';
import { BOON_CHOICES } from '../data/boons.ts';
import { BDEF } from '../data/buildings.ts';
import { HEAL } from '../data/camp-heal.ts';
import { COLLAPSE } from '../data/collapse.ts';
import { PILE } from '../data/corpse-pile.ts';
import { HIGH_GROUND } from '../data/damage.ts';
import { SLOPE } from '../data/game.ts';
import { HIGH_RANGE } from '../data/high-range.ts';
import { LIGHTNING, LIGHTNING_RODS } from '../data/lightning.ts';
import type { MapSpec } from '../data/map.ts';
import { NIGHT } from '../data/night.ts';
import { NOISE_CARRY } from '../data/noise-carry.ts';
import { OIL } from '../data/oil.ts';
import { RAM } from '../data/ram.ts';
import { TECH_MAX } from '../data/research.ts';
import { RUNE_RULE } from '../data/runes.ts';
import { STREAK_TIERS, STREAK_WINDOW } from '../data/streak.ts';
import { COLD, WEATHER_SIM } from '../data/weather-sim.ts';
import { WELL } from '../data/well.ts';
import { BOSS_PHASE } from '../data/zombies.ts';
import type { IconName } from './icons/icon.tsx';
import { WEATHER_NAME } from './weather-text.ts';

type Weather = Exclude<MapSpec['weather'], 'clear'>;
const WEATHERS = ['rain', 'snow', 'fog'] as const satisfies readonly Weather[];
const per = (f: (w: Weather) => string): string => WEATHERS.map((w) => `${WEATHER_NAME[w]}${f(w)}`).join('、');

export type RuleGroup = 'env' | 'fire' | 'army' | 'horde';
export interface RuleEntry {
  group: RuleGroup;
  icon: IconName;
  name: string;
  brief: string;
  detail: string;
}
export const RULE_GROUPS: readonly { key: RuleGroup; name: string; icon: IconName }[] = [
  { key: 'env', name: '昼夜与天气', icon: 'status:stun' },
  { key: 'fire', name: '地形与火情', icon: 'stat:flame' },
  { key: 'army', name: '士兵与后勤', icon: 'arm:heavy' },
  { key: 'horde', name: '尸潮与攻防', icon: 'zombie' },
];

const entry = (group: RuleGroup, icon: IconName, name: string, brief: string, detail: string): RuleEntry => ({
  group,
  icon,
  name,
  brief,
  detail,
});

function envEntries(): RuleEntry[] {
  const rods = LIGHTNING_RODS.map((k) => BDEF[k].name).join('、');
  return [
    entry(
      'env',
      'stat:sight',
      '夜晚',
      `尸速×${NIGHT.spd} · 伤×${NIGHT.dmg} · 视野×${NIGHT.sight}`,
      `每波前 ${NIGHT.dusk} 秒入夜，开波后 ${NIGHT.len} 秒天亮；夜里僵尸移速 ×${NIGHT.spd}、伤害 ×${NIGHT.dmg}，我方索敌范围 ×${NIGHT.sight}`,
    ),
    entry(
      'env',
      'status:slow',
      '寒夜',
      `雪夜尸速×${COLD.zSpd} · 我方免减速`,
      `雪地或下雪的夜里未燃烧僵尸移速 ×${COLD.zSpd}，我方士兵与英雄不受寒冷减速`,
    ),
    entry(
      'env',
      'stat:flame',
      '天气·火势',
      `雨×${WEATHER_SIM.rain.fireSpread} · 雪×${WEATHER_SIM.snow.fireSpread} 蔓延`,
      `蔓延概率 ${per((w) => ` ×${WEATHER_SIM[w].fireSpread}`)}；树木燃烧时间 ${per((w) => ` ×${WEATHER_SIM[w].fireBurn}`)}`,
    ),
    entry(
      'env',
      'stat:speed',
      '天气·行动',
      `雨尸×${WEATHER_SIM.rain.zSpd} · 雪尸×${WEATHER_SIM.snow.zSpd} · 我方全速`,
      `僵尸移速 ${per((w) => ` ×${WEATHER_SIM[w].zSpd}`)}；士兵移速 ${per((w) => ` ×${WEATHER_SIM[w].sSpd}`)}`,
    ),
    entry(
      'env',
      'stat:crit',
      '雷击',
      `雨天劈高塔 ${LIGHTNING.rodDmg} 伤或引燃高树`,
      `雨天每 ${LIGHTNING.period} 秒有 ${LIGHTNING.odds * 100}% 概率落雷；` +
        `有建好的避雷建筑（${rods}）时 ${LIGHTNING.rodOdds * 100}% 劈中最高的一座，` +
        `造成 ${LIGHTNING.rodDmg} 点伤害并点燃相邻的树；否则随机取 ${LIGHTNING.tries} 格，点燃地势最高的树`,
    ),
  ];
}

function fireEntries(): RuleEntry[] {
  const wet = SLOPE.wet;
  return [
    entry(
      'fire',
      'move',
      '高地悬崖',
      `高打低射程 +${Math.round(HIGH_RANGE.bonus * 100)}% · 伤 +${Math.round(HIGH_GROUND.bonus * 100)}%`,
      `高地地图生成两级悬崖与坡道，悬崖阻挡敌军只能沿坡道进攻；` +
        `居高临下射程 +${Math.round(HIGH_RANGE.bonus * 100)}%、伤害 +${Math.round(HIGH_GROUND.bonus * 100)}%`,
    ),
    entry(
      'fire',
      'dock',
      '渔港与伐木升级',
      `水边建渔港·三阶重炮 · 伐木场可升三阶`,
      `海岸与湖畔 3 米内可建渔港码头高产金木人口（满级解锁岸防重炮）；` +
        `伐木场可升至 3 级扩大采伐半径至 17 米并大幅提速`,
    ),
    entry(
      'fire',
      'move',
      '坡度',
      '上坡减速 · 下坡加速 · 雨雪路滑',
      `上坡每单位坡度减速 ${SLOPE.up}、下坡加速 ${SLOPE.down}，` +
        `速度倍率限 ${SLOPE.min}～${SLOPE.max}；雨天上坡减速 ×${wet.rain.up}，雪地 ×${wet.snow.up}`,
    ),
    entry(
      'fire',
      'well',
      '水井',
      `${WELL.r}m 减火势并给建筑降温`,
      `建好的水井每个火势节拍给 ${WELL.r} 米内燃烧的树和地面减 ${WELL.cut} 次火势，并让范围内可燃建筑每秒降温 ${WELL.cool}`,
    ),
    entry(
      'fire',
      'oil',
      '火油桶',
      `着火 ${OIL.fuse}s 爆 · ${OIL.r}m ${OIL.dmg} 魔伤（免友伤）`,
      `着火后 ${OIL.fuse} 秒爆炸，${OIL.r} 米内僵尸受 ${OIL.dmg} 点魔法伤害并燃烧（不伤友军），空地起火、可燃建筑着火`,
    ),
  ];
}

function armyEntries(): RuleEntry[] {
  const topStreak = STREAK_TIERS[STREAK_TIERS.length - 1];
  return [
    entry(
      'army',
      'brazier',
      '营地休整',
      `火光旁每秒回 ${HEAL.share * 100}% · 主城或井旁 ${HEAL.core * 100}%`,
      `${HEAL.calm} 米内无僵尸时，士兵在己方火光建筑 ${HEAL.r} 米内每秒恢复最大生命的 ${HEAL.share * 100}%，` +
        `指挥中心或水井旁为 ${HEAL.core * 100}%，取最高值。英雄除外`,
    ),
    entry(
      'army',
      'gold',
      '全额军饷',
      `暴兵无维持费惩罚 · 建筑全额产出`,
      `训练再多士兵也不扣金币收入，所有民居与伐木场按全额产出`,
    ),
    entry(
      'army',
      'dawn',
      '战局敕令',
      `每夜天亮三选一（${BOON_CHOICES} 选 1）`,
      `每波天亮后随机弹出 ${BOON_CHOICES} 项魔兽式局内强力敕令（连锁闪电塔、极寒箭雨、嗜血吸血、瘟疫尸爆等），永久叠加强化本局战力`,
    ),
    entry(
      'army',
      'status:dmg2x',
      '野外神符',
      `开局 ${RUNE_RULE.startCount} 枚 · 清营 / 天亮刷新（上限 ${RUNE_RULE.max}）`,
      `英雄走近 ${RUNE_RULE.pickR} 米自动拾取：双倍伤害、极速狂暴（${RUNE_RULE.buffDur} 秒）、全军满血重置技能冷却、藏宝资源宝石`,
    ),
    entry(
      'army',
      'sword',
      '科技升级',
      `兵营攻防 · 指挥中心城防（各 ${TECH_MAX} 级）`,
      `在兵营升级精钢武器与精炼重甲、在指挥中心升级石工城防（各 ${TECH_MAX} 级），全面提高全军攻防与防御塔射程血量`,
    ),
    entry(
      'army',
      'kills',
      '连杀狂热',
      `${STREAK_TIERS[0].kills}～${topStreak.kills} 杀 · 最高全军伤 +${Math.round(topStreak.dmgMul * 100)}%`,
      `在 ${STREAK_WINDOW} 秒内连续击杀叠高连杀，达到 ${STREAK_TIERS.map((t) => t.kills).join(' / ')} 杀逐级提升全军伤害`,
    ),
  ];
}

function hordeEntries(): RuleEntry[] {
  return [
    entry(
      'horde',
      'callWave',
      '噪音传播',
      `夜×${NOISE_CARRY.night} · 雨×${NOISE_CARRY.rain} · 雪×${NOISE_CARRY.snow}`,
      `噪音半径 夜晚 ×${NOISE_CARRY.night}，${per((w) => ` ×${NOISE_CARRY[w]}`)}`,
    ),
    entry(
      'horde',
      'zombie',
      '尸堆',
      `满 ${PILE.cap} 具移速 −${PILE.slow * 100}% · 火化助燃`,
      `新鲜尸体堆在 2 米格里最多算 ${PILE.cap} 具，满堆时压在上面的僵尸移速 −${PILE.slow * 100}%；火化一具尸体给格子加 ${PILE.fuel} 次火势`,
    ),
    entry(
      'horde',
      'arm:fort',
      '坍塌',
      `倒塌压伤僵尸 ${COLLAPSE.dmgPerHp * 100}% 血（${COLLAPSE.min}–${COLLAPSE.max}）`,
      `非城墙建筑（指挥中心除外）被摧毁时压伤周围僵尸（不伤友军），` +
        `伤害为建筑生命的 ${COLLAPSE.dmgPerHp * 100}%（最低 ${COLLAPSE.min}、最高 ${COLLAPSE.max}），` +
        `范围超出占地 ${COLLAPSE.perCell} 米`,
    ),
    entry(
      'horde',
      'atk:siege',
      '攻城僵尸',
      `第 ${RAM.from} 波起 · 血×${RAM.hp} · 拆木×${RAM.woodMul}`,
      `第 ${RAM.from} 波起 ${RAM.share * 100}% 的行尸是撞木僵尸，生命 ×${RAM.hp}、移速 ×${RAM.spd}，对木制建筑伤害 ×${RAM.woodMul}`,
    ),
    entry(
      'horde',
      'stat:splash',
      '胀尸',
      `第 ${BLOAT.from} 波起 · 死爆 ${BLOAT.r}m ${BLOAT.dmg} 魔伤`,
      `第 ${BLOAT.from} 波起 ${BLOAT.share * 100}% 的行尸是胀尸，死亡时爆裂，${BLOAT.r} 米内士兵受 ${BLOAT.dmg} 点魔法伤害`,
    ),
    entry(
      'horde',
      'foe:king',
      '尸王三阶段',
      `${Math.round(BOSS_PHASE.p2Hp * 100)}% 召唤冲锋 · ${Math.round(BOSS_PHASE.p3Hp * 100)}% 狂暴新星`,
      `尸王血量降至 ${Math.round(BOSS_PHASE.p2Hp * 100)}% 进入二阶段召唤 ${BOSS_PHASE.p2Guards} 只暗夜精锐并解锁裂地冲锋；` +
        `降至 ${Math.round(BOSS_PHASE.p3Hp * 100)}% 进入三阶段移速 ×${BOSS_PHASE.p3Spd} 并周期释放 ${BOSS_PHASE.novaR} 米死亡新星`,
    ),
  ];
}

/** Structured rule cards for Settings → 机制. */
export function rulesHelpEntries(): RuleEntry[] {
  return [...envEntries(), ...fireEntries(), ...armyEntries(), ...hordeEntries()];
}

/** Flat lines carrying every live rule number (verified by rules-help.test.ts). */
export function rulesHelpLines(): string[] {
  return rulesHelpEntries().map((r) => `${r.name}：${r.detail}`);
}
