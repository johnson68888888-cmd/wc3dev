// Presentation of simulation events: effects, sounds, camera shake and messages. The sim never calls these itself.

import { BLD } from './buildings.ts';
import { camShake, inView } from './camera.ts';
import { BLD_RULES } from './data/buildings.ts';
import { CAMPS } from './data/camps.ts';
import { EVENT_FX, EVENT_PICK, type FxRecipe, LOOT_FX, PRESENT } from './data/event-fx.ts';
import { WAVE_DEF, WAVES } from './data/game.ts';
import { IDEF } from './data/items.ts';
import { LEGEND } from './data/legend.ts';
import { ELITE } from './data/night.ts';
import { Q } from './data/quality.ts';
import { SETS } from './data/sets.ts';
import { SKILL, SKILL_KEYS, TALENTS } from './data/skills.ts';
import { UDEF } from './data/units.ts';
import { FLOAT_TEXT } from './data/view.ts';
import { ZTYPE } from './data/zombies.ts';
import { TEST } from './env.ts';
import { E, EV } from './events.ts';
import { floatText } from './float-text.ts';
import { fxCrack, fxDebris, fxDecal, fxFlash, fxShock } from './fx.ts';
import { G } from './game-state.ts';
import { gearName } from './gear.ts';
import { groundY } from './heights.ts';
import { ITEM_KEYS } from './hero.ts';
import { heroCastReset, heroCastStart } from './hero-view.ts';
import { bossShown, endResult, msg } from './hud/state.ts';
import { legendOn } from './legend.ts';
import { eliteCount } from './night.ts';
import { fxBlood, fxDust, fxEmbers, fxSmoke, fxSparks, R } from './particles.ts';
import { PREFS } from './prefs.ts';
import { setPieces } from './sets.ts';
import { fxDawn, fxFlare, fxPierce, skillFxReset } from './skill-fx.ts';
import { Snd } from './sound.ts';
import { UNIT_KEYS } from './units.ts';

const SIDE_NAMES = ['东', '西', '南', '北'];
// presentation-only state
let lastRiseMsg = -99;
let wallDust = 0;

/** Plays one effect recipe at (x, y, z); `size` scales its shock ring. */
/** `y` is above the ground at (x, z), as every event's y is. */
function play(r: FxRecipe, x: number, dy: number, z: number, size = 1): void {
  const y = dy + groundY(x, z);
  if (r.blood) fxBlood(x, y + r.blood[0], z, r.blood[1], r.blood[2]);
  if (r.sparks) fxSparks(x, y + r.sparks[0], z, r.sparks[1], r.sparks[2]);
  if (r.dust) fxDust(x, z, r.dust[0], r.dust[1], r.dust[2], r.dust[3]);
  if (r.debris) fxDebris(x, z, r.debris[0], r.debris[1], r.debris[2]);
  if (r.shock) fxShock(x, z, r.shock[0] * size, r.shock[1]);
  if (r.flash) fxFlash(x, y + r.flash[0], z, r.flash[1]);
  if (r.smoke) fxSmoke(x, z, Math.round(r.smoke[0] * size), r.smoke[1] * size, r.smoke[2]);
  if (r.embers) fxEmbers(x, z, Math.round(r.embers[0] * size), r.embers[1] * size);
  if (r.crack) fxCrack(x, z, r.crack);
  if (r.thump) Snd.thump(r.thump);
  if (r.sound) Snd[r.sound]();
  if (r.shake && (r.seenR === undefined || inView(x, z, r.seenR))) camShake(r.shake);
}

/** Handler per event kind; the meaning of x, y, z, v, id depends on the kind (see events.ts). */
type OnEvent = (x: number, y: number, z: number, v: number, id: number) => void;
const ON: OnEvent[] = [];
ON[E.zombieWake] = () => {
  if (R() < EVENT_PICK.groan) Snd.groan();
};
ON[E.zombieHit] = (x, y, z, v, type) => {
  const hard = v > EVENT_PICK.hardHit ? EVENT_FX.zombieHitHard : EVENT_FX.zombieHit;
  play(type === ZTYPE.boss ? EVENT_FX.bossHit : hard, x, y, z);
  if (PREFS.dmgText && inView(x, z, FLOAT_TEXT.seenR)) floatText(x, y, z, `${Math.round(v)}`, 'hit');
};
ON[E.zombieCrit] = (x, y, z, v, type) => {
  play(type === ZTYPE.boss ? EVENT_FX.bossHit : EVENT_FX.zombieHitHard, x, y, z);
  if (PREFS.critText && inView(x, z, FLOAT_TEXT.seenR)) floatText(x, y, z, `${Math.round(v)}!`, 'crit');
};
ON[E.evaded] = (x, y, z) => {
  if (PREFS.dmgText && inView(x, z, FLOAT_TEXT.seenR)) floatText(x, y, z, '闪避', 'miss');
};
ON[E.zombieDie] = (x, _y, z, _v, type) => {
  const fat = type === ZTYPE.fat;
  const d = EVENT_PICK.decal;
  fxDecal(x, z, fat ? d.fat : type === ZTYPE.boss ? d.boss : d.min + R() * d.range);
  play(fat ? EVENT_FX.fatDie : EVENT_FX.zombieDie, x, 0, z);
};
ON[E.soldierHit] = (x, y, z) => play(EVENT_FX.soldierHit, x, y, z);
ON[E.soldierRise] = (x, y, z) => {
  play(EVENT_FX.soldierRise, x, y, z);
  if (G.time - lastRiseMsg <= PRESENT.riseMsgGap) return;
  lastRiseMsg = G.time;
  msg('一名士兵倒下，化作了行尸', 'warn');
};
ON[E.sniperShot] = (x, y, z) => play(EVENT_FX.sniperShot, x, y, z);
ON[E.trained] = (_x, _y, _z, _v, kind) => {
  const d = UDEF[UNIT_KEYS[kind]];
  msg(d.hero ? `英雄${d.name}已就位` : `${d.name}训练完成`, 'good');
};
ON[E.heroLevel] = (x, y, z, lv) => {
  play(EVENT_FX.heroLevel, x, y, z);
  msg(`${UDEF.hero.name}升到了 ${lv} 级`, 'good');
};
ON[E.heroFell] = (x, y, z) => {
  play(EVENT_FX.heroFell, x, y, z);
  msg(`${UDEF.hero.name}阵亡了，可在英雄祭坛复活`, 'bad');
};
ON[E.heroHeal] = (x, y, z) => play(EVENT_FX.heroHeal, x, y, z);
ON[E.itemTrade] = (x, y, z, item, bought) => {
  play(EVENT_FX.itemTrade, x, y, z);
  msg(`${bought ? '购买' : '出售'}了${IDEF[ITEM_KEYS[item]].name}`);
};
const dropOf = (id: number) => G.loot.drops.find((d) => d.id === id);
ON[E.itemDrop] = (x, _y, z, q, id) => {
  play(LOOT_FX[q] ?? LOOT_FX[0], x, 0, z);
  const d = dropOf(id);
  if (d && q >= PRESENT.lootMsgFrom) msg(`掉落了${gearName(d.gear)}！`, q >= Q.purple ? 'good' : '');
};
ON[E.itemPick] = (x, _y, z) => {
  play(EVENT_FX.lootPick, x, 0, z);
  const it = G.hero.items.findLast((g) => typeof g === 'object' && g);
  if (typeof it !== 'object' || !it) return;
  const set = it.set ? `（${SETS[it.set].name} ${setPieces(it.set)}/${SETS[it.set].pieces.length}）` : '';
  msg(`拾取了${gearName(it)}${set}`, set ? 'good' : '');
};
ON[E.itemFly] = (x, _y, z) => play(EVENT_FX.lootFly, x, 0, z);
ON[E.gearSold] = (x, y, z, gold) => {
  play(EVENT_FX.itemTrade, x, y, z);
  msg(`出售装备，获得 ${gold} 金`);
};
// the effects wait for the shot to leave the hero's cast pose (hero-view.ts)
ON[E.heroCast] = (x, _y, z, _lv, k) => {
  const key = SKILL_KEYS[k];
  const hx = G.hero.x;
  const hz = G.hero.z;
  const r = G.hero.zones.at(-1)?.r ?? SKILL.flare.r[0];
  const split = legendOn('split');
  heroCastStart(key, () => {
    if (key === 'pierce') {
      play(EVENT_FX.pierceCast, hx, 0, hz);
      fxPierce(hx, hz, x, z);
      if (split) for (const s of [-1, 1]) fxPierce(hx, hz, ...turned(hx, hz, x, z, s * LEGEND.split.angle));
    } else if (key === 'flare') {
      play(EVENT_FX.flareCast, x, 0, z, r);
      fxFlare(x, z, r);
    } else {
      play(EVENT_FX.dawnCast, x, 0, z, SKILL.dawn.r);
      fxDawn(x, z);
    }
  });
};
/** (x, z) turned `deg` degrees around (hx, hz). */
function turned(hx: number, hz: number, x: number, z: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [hx + (x - hx) * c + (z - hz) * s, hz - (x - hx) * s + (z - hz) * c];
}
const arcFrom = { x: 0, y: 0, z: 0 };
ON[E.chain] = (x, y, z, j) => {
  const n = EVENT_PICK.chainDots;
  for (let k = 1; j > 0 && k < n; k++) {
    const t = k / n;
    play(
      EVENT_FX.chainArc,
      arcFrom.x + (x - arcFrom.x) * t,
      arcFrom.y + (y - arcFrom.y) * t,
      arcFrom.z + (z - arcFrom.z) * t,
    );
  }
  if (j > 0) play(EVENT_FX.chainHit, x, y, z);
  Object.assign(arcFrom, { x, y, z });
};
ON[E.corpseBurst] = (x, _y, z, r) => play(EVENT_FX.corpseBurst, x, 0, z, r);
ON[E.flareBurn] = (x, _y, z, r) => {
  const a = R() * Math.PI * 2;
  const d = Math.sqrt(R()) * r;
  play(EVENT_FX.flareBurn, x + Math.cos(a) * d, 0, z + Math.sin(a) * d);
};
ON[E.heroLearn] = (x, y, z, lv, k) => {
  const d = SKILL[SKILL_KEYS[k]];
  play(EVENT_FX.heroLearn, x, y, z);
  msg(
    'ult' in d ? `${UDEF.hero.name}领悟了终极技能「${d.name}」（${lv} 级）` : `学会了「${d.name}」（${lv} 级）`,
    'good',
  );
};
ON[E.talentPick] = (x, y, z, pick, tier) => {
  play(EVENT_FX.heroLearn, x, y, z);
  msg(`获得天赋「${TALENTS[tier].picks[pick].name}」`, 'good');
};
ON[E.projFired] = (_x, _y, _z, scale) =>
  Snd.twang(scale > EVENT_PICK.twang.bigScale ? EVENT_PICK.twang.big : EVENT_PICK.twang.small);
ON[E.splash] = (x, _y, z, r) => play(EVENT_FX.splash, x, 0, z, r);
ON[E.placed] = (x, _y, z, _v, id) => play(BLD[id].def.wall ? EVENT_FX.wallPlaced : EVENT_FX.placed, x, 0, z);
ON[E.bldHit] = (x, _y, z, dmg, id) => {
  const w = BLD[id].def.w;
  if (R() < EVENT_PICK.bldDust) play(EVENT_FX.bldHitDust, x + (R() - 0.5) * w, 0, z + (R() - 0.5) * w);
  if (dmg >= EVENT_PICK.bldHardHit) play(EVENT_FX.bldHitHard, x, 0, z);
};
ON[E.bldDestroyed] = (x, _y, z, _v, id) => {
  const def = BLD[id].def;
  play(def.w >= EVENT_PICK.bigW ? EVENT_FX.bigRuin : EVENT_FX.ruin, x, 0, z, def.w);
  if (def.key === 'house') msg(`民居被攻破，涌出 ${BLD_RULES.houseZombies} 只行尸！`, 'warn');
  else if (!def.wall && def.key !== 'cc') msg(`${def.name}被摧毁`, 'warn');
};
ON[E.demolished] = (x, _y, z) => play(EVENT_FX.demolished, x, 0, z);
ON[E.upgraded] = (x, _y, z, _v, id) => {
  const def = BLD[id].def;
  if (!def.wall) play(EVENT_FX.upgraded, x, def.h * EVENT_PICK.upgradeH, z);
  else if (wallDust++ < PRESENT.wallDust && inView(x, z, PRESENT.wallSeenR)) play(EVENT_FX.wallUpgraded, x, 0, z);
};
ON[E.wallsUpgraded] = (_x, _y, _z, n, asked) => {
  play(EVENT_FX.wallsUpgraded, 0, 0, 0);
  if (n < asked) msg(`资源不足，只升级了 ${n} / ${asked} 段`);
};
ON[E.repairsStarted] = (_x, _y, _z, n, asked) => {
  play(EVENT_FX.repairsStarted, 0, 0, 0);
  if (n < asked) msg(`资源不足，先修理了 ${n} / ${asked} 处`);
};
ON[E.waveStart] = (total, _y, _z, k, sides) => {
  const names = SIDE_NAMES.filter((_, s) => sides & (1 << s)).join('、');
  msg(
    k >= WAVES ? `最终尸潮！四面八方 ${total} 只僵尸，尸王亲临！` : `第 ${k} 波尸潮从${names}面来袭（${total} 只）`,
    'warn',
  );
  play(EVENT_FX.waveStart, 0, 0, 0);
};
ON[E.waveWarn] = (_x, _y, _z, k) => {
  const s = WAVE_DEF.warnBefore;
  msg(k >= WAVES ? `最终尸潮将在 ${s} 秒后到来……` : `第 ${k} 波尸潮将在 ${s} 秒后到来`, 'warn');
};
ON[E.bossSpawn] = () => {
  bossShown.value = true;
  msg('尸王出现了！', 'warn');
};
ON[E.bossImpact] = (x, _y, z) => play(EVENT_FX.bossImpact, x, 0, z);
ON[E.bossRoar] = () => play(EVENT_FX.bossRoar, 0, 0, 0);
ON[E.bossDie] = () => {
  bossShown.value = false;
  Snd.roar();
  msg('尸王倒下了！清剿剩余的尸潮！', 'good');
};
ON[E.gameOver] = (_x, _y, _z, won) => {
  const win = won === 1;
  if (!TEST)
    setTimeout(
      () => {
        endResult.value = win;
      },
      win ? PRESENT.endWonMs : PRESENT.endLostMs,
    );
  if (win) return;
  const cc = BLD.find((b) => b.def.key === 'cc');
  if (cc) play(EVENT_FX.ccFall, cc.x, 0, cc.z);
};

ON[E.campCleared] = (x, _y, z, gold, k) => {
  play(EVENT_FX.campCleared, x, 0, z);
  const T = CAMPS.tiers[G.camps[k]?.tier ?? 0];
  msg(`清剿了${T.name}：+${gold} 金币，英雄 +${T.xp} 经验`, 'good');
};
ON[E.eliteDie] = (x, _y, z, gold, e) => {
  if (e !== 2) return;
  play(EVENT_FX.championDie, x, 0, z);
  msg(`${ELITE[2].name}倒下了：+${gold} 金币，掉落了物品`, 'good');
};
ON[E.champion] = (x, _y, z) => {
  play(EVENT_FX.champion, x, 0, z);
  msg(`${ELITE[2].name}领着尸潮来了！`, 'warn');
};
ON[E.nightFall] = (_x, _y, _z, k) =>
  msg(
    k >= WAVES ? '最后的长夜降临了……' : `夜幕降临：尸群更快更凶，视野缩小${eliteCount(k) ? '，精英混在尸潮里' : ''}`,
    'warn',
  );
ON[E.finalAssault] = (_x, _y, _z, n) => {
  if (n > 0) msg(`地图上所有沉睡的僵尸（${n} 只，含未清剿的营地）一齐苏醒，向基地发起总攻！`, 'warn');
};
ON[E.dawn] = () => msg('天亮了，尸潮退去：趁白天去清剿野怪营地', 'good');

/** Plays and clears every queued event. Call after each sim step and once per frame (UI actions emit too). */
export function presentEvents(): void {
  wallDust = 0;
  for (let i = 0; i < EV.n; i++) ON[EV.kind[i]]?.(EV.x[i], EV.y[i], EV.z[i], EV.v[i], EV.id[i]);
  EV.clear();
}
/** New game: forget presentation state of the previous one. */
export function presentReset(): void {
  EV.clear();
  heroCastReset();
  skillFxReset();
  lastRiseMsg = -99;
  bossShown.value = false;
}
