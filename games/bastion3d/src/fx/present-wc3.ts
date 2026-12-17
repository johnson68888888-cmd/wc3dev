// Presentation handlers for WC3 overhaul events: boons, runes, tech, boss phases/spawn/death and kill streaks.

import { Snd } from '../audio/sound.ts';
import { inHell } from '../boss/hell.ts';
import { FROSTCROWN } from '../data/artifact.ts';
import { BOON_KEYS, BOONS } from '../data/boons.ts';
import { EVENT_FX } from '../data/event-fx.ts';
import { HELL } from '../data/game.ts';
import { TECH_DEF, TECH_KEYS } from '../data/research.ts';
import { RUNE_DEF, RUNE_KEYS } from '../data/runes.ts';
import { SKILL } from '../data/skills.ts';
import { STREAK_TIERS } from '../data/streak.ts';
import { skillGear } from '../gear/skill-gear.ts';
import { fxGhoulBurst, fxGhoulClaw, fxSoulStack } from '../heroes/ghoul-fx.ts';
import { fxFrostBite, fxFrostNova, fxSummonPoof, fxWyrmArrive, fxWyrmImpact } from '../heroes/lich-fx.ts';
import { fxGateCharge, fxSummonBurst, fxSummonCharge } from '../heroes/summon-fx.ts';
import { msg } from '../hud/state.ts';
import { showBanner } from '../hud/wave-banner.tsx';
import { E } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { type OnEvent, play } from './fx-play.ts';
import { hitstopTrigger } from './hitstop.ts';
import { strikeFx } from './siege-strokes.ts';

/** A frost knight cast begins: its circle opens while the hero winds up. */
export function lichChargeFx(key: string, x: number, z: number): void {
  if (key === 'raiseghoul') fxSummonCharge(x, z);
  else if (key === 'frostwyrm') fxGateCharge(x, z);
}

/** Presentation of frost knight casts (Frost Nova, Raise Ghouls, Summon Frost Wyrm). */
export function lichCastFx(key: string, x: number, z: number, lv: number, art: boolean): void {
  if (key === 'frostnova') {
    const r = SKILL.frostnova.r[lv - 1] + (art ? FROSTCROWN.novaR : 0) + skillGear('frostnova');
    fxFrostNova(x, z, r);
    play(EVENT_FX.frostnovaCast, x, 0, z);
  } else if (key === 'raiseghoul') {
    fxSummonBurst(x, z);
    play(EVENT_FX.raiseghoulCast, x, 0, z);
  } else if (key === 'frostwyrm') {
    hitstopTrigger(0.055);
    fxWyrmArrive(x, z, SKILL.frostwyrm.r + 1.8);
    play(EVENT_FX.frostwyrmCast, x, 0, z);
    msg('冰霜巨龙降临战场！', 'good');
  }
}

export const WC3_ON: readonly [number, OnEvent][] = [
  [
    E.bossSpawn,
    () => {
      msg('尸王出现了！', 'warn');
    },
  ],
  [
    E.bossDie,
    () => {
      hitstopTrigger(0.09);
      Snd.roar();
      if (inHell() && !G.finalSpawned) msg(`尸王已倒。第 ${HELL.waves} 波哀恸天父降临，抓紧整队！`, 'good');
      else msg('尸王倒下了！清剿剩余的尸潮！', 'good');
    },
  ],
  [
    E.fatherRise,
    (x, _y, z) => {
      play(EVENT_FX.requiem, x, 0, z);
      msg('哀恸天父降临！避开倒转的钟面，分散迎战。', 'bad');
    },
  ],
  [
    E.fatherFury,
    (x, _y, z) => {
      play(EVENT_FX.bossRoar, x, 0, z);
      msg('天父陷入狂怒！重新接战时会先施放永夜葬钟。', 'bad');
    },
  ],
  [
    E.fatherFall,
    (x, _y, z) => {
      play(EVENT_FX.requiem, x, 0, z);
      msg(G.bossDead ? '哀恸天父已被击败！' : '天父已倒，尸王仍在战场！', 'good');
    },
  ],
  [
    E.bossPhase,
    (x, _y, z, phase) => {
      hitstopTrigger(0.06);
      play(EVENT_FX.bossRoar, x, 0, z);
      play(EVENT_FX.dawnCast, x, 0, z, 8);
      const sub = phase === 2 ? '召唤暗夜精锐 · 裂地冲锋与余震' : '移速攻速飙升 · 释放死亡新星';
      showBanner({ kicker: '尸王狂怒', title: `尸王第 ${phase} 阶段`, elites: [], filler: sub });
      msg(`尸王进入第 ${phase} 阶段：${sub}！`, 'bad');
    },
  ],
  [
    E.bossNova,
    (x, _y, z) => {
      play(EVENT_FX.bossImpact, x, 0, z);
      strikeFx(E.bossNova, x, z);
      msg('尸王释放了死亡新星！', 'warn');
    },
  ],
  [
    E.streakTier,
    (x, _y, z, kills, tier) => {
      const t = STREAK_TIERS[tier];
      if (!t) return;
      play(EVENT_FX.promoted, x, 0, z);
      msg(`${t.name}（${kills} 连杀）！全军伤害 +${Math.round(t.dmgMul * 100)}%`, 'good');
    },
  ],
  [
    E.boonOffer,
    () => {
      if (G.boonOffer.length) msg('黎明战局敕令已抵达！请在屏幕上方三选一', 'good');
    },
  ],
  [
    E.boonPick,
    (x, ai, z, stacks, id) => {
      const k = BOON_KEYS[id];
      play(EVENT_FX.heroLearn, x, 0, z);
      if (k) msg(`${ai ? '托管选择敕令' : '战局敕令生效'}：${BOONS[k].name}${stacks > 1 ? ` ×${stacks}` : ''}`, 'good');
    },
  ],
  [
    E.runePick,
    (x, _y, z, _v, id) => {
      const k = RUNE_KEYS[id];
      play(EVENT_FX.heroLevel, x, 0, z);
      if (k) msg(`拾取神符：${RUNE_DEF[k].name} — ${RUNE_DEF[k].desc}`, 'good');
    },
  ],
  [
    E.techUp,
    (x, _y, z, lv, id) => {
      const k = TECH_KEYS[id];
      play(EVENT_FX.upgraded, x, 2, z);
      if (k) msg(`科技升级：${TECH_DEF[k].name} 达到 ${lv} 级`, 'good');
    },
  ],
  [E.frostBite, (x, _y, z, r) => fxFrostBite(x, z, r)],
  [E.wyrmBreath, (x, _y, z, r, crit) => fxWyrmImpact(x, z, r, crit > 0)],
  [E.ghoulClaw, (x, _y, z) => fxGhoulClaw(x, z)],
  [E.ghoulBurst, (x, _y, z, r) => fxGhoulBurst(x, z, r)],
  [E.soulStack, (x, _y, z, n) => fxSoulStack(x, z, n)],
  [E.summonPoof, (x, _y, z, v) => fxSummonPoof(x, z, v > 0)],
];
