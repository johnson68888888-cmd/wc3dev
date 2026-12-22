// Presentation of gear events: great drops announced, chain lightning, corpse bursts, forge results.

import { PREFS } from '../app/prefs.ts';
import { Snd } from '../audio/sound.ts';
import { AWAKENING } from '../data/awakening.ts';
import { EVENT_FX, EVENT_PICK, LOOT_CEREMONY } from '../data/event-fx.ts';
import { FLOAT_TEXT } from '../data/float-text.ts';
import { JEWEL_KEYS, MATS, type MatCost, UPGRADE } from '../data/forge.ts';
import { SOULBOX } from '../data/growth.ts';
import { AWAKEN_RITE } from '../data/hero-rites.ts';
import { QUALITY } from '../data/quality.ts';
import { type Gear, gearLook, gearName, upTier } from '../gear/gear.ts';
import { addYield, MELT } from '../gear/reclaim.ts';
import { heroUnit } from '../heroes/hero.ts';
import { heroCastStart } from '../heroes/hero-view.ts';
import { relicFx } from '../heroes/relic-fx.ts';
import { startRite } from '../heroes/rite-calls.ts';
import { bloodLabel, matCostText, matsText } from '../hud/gear-text.ts';
import { lootBanner, msg, SESSION } from '../hud/state.ts';
import { t } from '../i18n/t.ts';
import { codexSeen } from '../meta/codex.ts';
import { E } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { floatText } from './float-text.ts';
import { type OnEvent, play } from './fx-play.ts';
import { meltMsg } from './present-logic.ts';

/** (x, z) turned `deg` degrees around (hx, hz). */
export function turned(hx: number, hz: number, x: number, z: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [hx + (x - hx) * c + (z - hz) * s, hz - (x - hx) * s + (z - hz) * c];
}
const arcFrom = { x: 0, y: 0, z: 0 };
const chain: OnEvent = (x, y, z, j) => {
  const n = EVENT_PICK.chainDots;
  for (let k = 1; j > 0 && k < n; k++) {
    const tier = k / n;
    play(
      EVENT_FX.chainArc,
      arcFrom.x + (x - arcFrom.x) * tier,
      arcFrom.y + (y - arcFrom.y) * tier,
      arcFrom.z + (z - arcFrom.z) * tier,
    );
  }
  if (j > 0) play(EVENT_FX.chainHit, x, y, z);
  Object.assign(arcFrom, { x, y, z });
};

const salvaged: OnEvent = (x, y, z, q) => {
  Snd.forge(false);
  play(EVENT_FX.forge, x, y, z);
  msg(t`分解了一件${QUALITY[q]?.grade ?? ''}装备。材料：${matsText()}`);
};
/** Upgrade fx per upTier. */
const UP_FX = [EVENT_FX.forgeUp, EVENT_FX.forgeUp2, EVENT_FX.forgeUp3, EVENT_FX.forgeUp4];
/** The weapon reaches its last rank: the hero raises it, and its new name stands on the screen with the blow. */
function awaken(x: number, z: number): void {
  const { kind } = G.hero;
  const name = () => {
    play(EVENT_FX.weaponAwake, x, 1.4, z);
    lootBanner.value = {
      id: bannerId++,
      name: AWAKENING[kind].name,
      look: 'q4 awake',
      flash: false,
      label: t`武器觉醒`,
    };
  };
  if (!PREFS.gearGlow) {
    name();
    return;
  }
  heroCastStart('awaken', name);
  startRite(AWAKEN_RITE.of[kind], x, z, AWAKEN_RITE.r, heroUnit()?.yaw);
}
const gearUp: OnEvent = (x, woke, z, lv, got) => {
  const ok = got > 0;
  const tier = upTier(lv);
  if (ok) Snd.forge(tier > 0 && UPGRADE.tiers[tier] === lv);
  if (woke) awaken(x, z);
  else play(ok ? UP_FX[Math.max(0, tier)] : EVENT_FX.forge, x, 0, z);
  if (ok) floatText(x, FLOAT_TEXT.upY, z, t`+${lv}  战力 +${got - 1}`, 'up');
  msg(
    ok
      ? t`强化成功：+${lv}，战力 +${got - 1}`
      : t`强化失败（+${lv + 1} 成功率 ${Math.round(UPGRADE.odds[lv] * 100)}%），材料已消耗`,
    ok ? 'good' : '',
  );
};
const reroll: OnEvent = (x, y, z) => {
  Snd.forge(false);
  play(EVENT_FX.forge, x, y, z);
  msg(t`铭刻完成`);
};

/** Gear melted off the ground since the last summary (reclaim.ts MELT.auto / evict) and what it paid. The reclaim
 *  button says its own result (hud/reclaim-button.tsx). */
const melted = { auto: 0, evict: 0, mats: {} as MatCost };
const meltOne: OnEvent = (_x, _y, _z, q, how) => {
  if (how === MELT.reclaim) return;
  if (how === MELT.auto) melted.auto++;
  else melted.evict++;
  addYield(melted.mats, q);
};
/** New game: forgets the tally. */
export const meltReset = (): void => void Object.assign(melted, { auto: 0, evict: 0, mats: {} });
/** Dawn and nightfall: one message log line for the gear melted since the last one. */
export function meltFlush(): void {
  const say = meltMsg(melted.auto, melted.evict, matCostText(melted.mats));
  if (say) msg(say);
  meltReset();
}

let lastFlash = -1e9;
let bannerId = 0;
/** A purple, orange or set drop: its name across the screen; the screen flashes unless it flashed `flashGap` s ago. */
export function lootAnnounce(g: Gear): void {
  if (g.q < LOOT_CEREMONY.from && !g.set) return;
  const now = performance.now() / 1000;
  const flash = now - lastFlash >= LOOT_CEREMONY.flashGap;
  if (flash) lastFlash = now;
  lootBanner.value = { id: bannerId++, name: gearName(g), look: gearLook(g), flash };
}

const stoneName = (k: number): string => MATS[JEWEL_KEYS[k]] ?? t`宝石`;
const stoneGot: OnEvent = (x, y, z, _v, k) => {
  play(EVENT_FX.forgeUp, x, y, z);
  msg(t`获得${stoneName(k)}`, 'good');
};
const socketed: OnEvent = (x, y, z, _v, k) => {
  Snd.forge(false);
  play(EVENT_FX.forge, x, y, z);
  msg(k < 0 ? t`取下了宝石` : t`镶嵌了${stoneName(k)}`);
};

/** Gear in inventory slot `slot` became something great: the orange banner, a flash and a message. */
function ceremony(x: number, y: number, z: number, slot: number, text: string, label: string): void {
  Snd.forge(true);
  play(EVENT_FX.forgeUp, x, y, z);
  const g = G.hero.items[slot];
  if (typeof g === 'object' && g) {
    lootBanner.value = { id: bannerId++, name: gearName(g), look: 'q4', flash: true, label };
  }
  msg(text, 'good');
  if (!SESSION.replay) codexSeen();
}

/** Handlers by event kind, merged into present.ts's table. */
export const GEAR_ON: readonly [number, OnEvent][] = [
  [E.chain, chain],
  [E.corpseBurst, (x, _y, z, r) => play(EVENT_FX.corpseBurst, x, 0, z, r)],
  [E.salvaged, salvaged],
  [E.lootMelt, meltOne],
  [
    E.dawn,
    () => {
      meltFlush();
      Snd.fanfare('dawn');
      msg(t`天亮了，尸潮退去：趁白天去清剿野怪营地`, 'good');
    },
  ],
  [
    E.blood,
    (_x, _y, _z, slot, bad) => {
      if (bad) Snd.deny();
      else Snd.forge(true);
      const g = G.hero.items[slot];
      if (g && typeof g === 'object' && g.blood) msg(t`血铸 · ${bloodLabel[g.blood]}`);
    },
  ],
  [E.relic, relicFx],
  [E.gearUp, gearUp],
  [E.gearReroll, reroll],
  [E.stoneGot, stoneGot],
  [E.socketed, socketed],
  [E.awakened, (x, y, z, _v, slot) => ceremony(x, y, z, slot, t`装备觉醒了！`, t`装备觉醒`)],
  [
    E.devoured,
    (x, y, z, n) => {
      play(EVENT_FX.forge, x, y, z);
      msg(t`${SOULBOX.name}吞噬了一件装备（${n} / ${SOULBOX.max}）`, 'good');
    },
  ],
  [E.artMade, (x, y, z, _v, slot) => ceremony(x, y, z, slot, t`神器合成完成！`, t`英雄神器`)],
];
