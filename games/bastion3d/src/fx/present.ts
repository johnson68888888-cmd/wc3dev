// Presentation of simulation events: effects, sounds, camera shake and messages. The sim never calls these itself.

import { TEST } from '../app/env.ts';
import { hintsNewGame, hintsScan } from '../app/hints.ts';
import { Snd } from '../audio/sound.ts';
import { groanAt } from '../audio/sound-at.ts';
import { BLD } from '../buildings/buildings.ts';
import { PHASE, PHASE_NAMES } from '../data/army.ts';
import { FORGESHIELD } from '../data/artifact.ts';
import { CAMPS } from '../data/camps.ts';
import { CODEX } from '../data/codex.ts';
import { EVENT_FX, EVENT_PICK, LOOT_FX, PRESENT } from '../data/event-fx.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { LEGEND } from '../data/legend.ts';
import { ELITE } from '../data/night.ts';
import { SETS } from '../data/sets.ts';
import { SKILL, SKILL_KEYS } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { treeBurnt, treeIgnited } from '../fire/tree-fire-view.ts';
import { gearName } from '../gear/gear.ts';
import { artOn, legendOn } from '../gear/legend.ts';
import { setPieces } from '../gear/sets.ts';
import { heroUnit, ITEM_KEYS } from '../heroes/hero.ts';
import { heroCastReset, heroCastStart } from '../heroes/hero-view.ts';
import { lichFxReset } from '../heroes/lich-fx.ts';
import { fxDash, fxDawn, fxFlare, fxPierce, skillFxReset } from '../heroes/skill-fx.ts';
import { startSunDash } from '../heroes/sun-sweep.ts';
import { bossShown, endResult, msg, msgLogClear, SESSION } from '../hud/state.ts';
import { showBanner } from '../hud/wave-banner.tsx';
import { codexSeen } from '../meta/codex.ts';
import { finishRun } from '../meta/finish-run.ts';
import { alertHit, alertsReset, sawDryText } from '../minimap/alerts.ts';
import { pingsReset } from '../minimap/minimap-logic.ts';
import { inView } from '../render/in-view.ts';
import { watchAt, watchWave } from '../render/spectator.ts';
import { E, EV } from '../sim/events.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { treeFelled } from '../trees/tree-fall.ts';
import { treeRegrow } from '../trees/tree-regrow-view.ts';
import { UNIT_KEYS } from '../units/units.ts';
import { eliteCount, hasChampion } from '../weather/night.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { fxDecal } from './blood-view.ts';
import { type OnEvent, play } from './fx-play.ts';
import { hitstopReset, hitstopTrigger } from './hitstop.ts';
import { R } from './particles.ts';
import { BUILDING_ON, buildingHit } from './present-building.ts';
import { GEAR_ON, lootAnnounce, meltFlush, meltReset, turned } from './present-gear.ts';
import { HIT_ON } from './present-hit.ts';
import {
  campClearedMsg,
  decalSize,
  discPoint,
  finalAssaultMsg,
  learnMsg,
  lootMsg,
  nightFallMsg,
  nightWarning,
  riseMsgDue,
  shortfallMsg,
  sideNames,
  tradeMsg,
  trainedMsg,
  wallDustDue,
  waveStartMsg,
  waveWarnMsg,
} from './present-logic.ts';
import { MAP_ON } from './present-map.ts';
import { PLAY_ON } from './present-play.ts';
import { RANK_ON } from './present-rank.ts';
import { lichCastFx, lichChargeFx, WC3_ON } from './present-wc3.ts';
import { clearStrikes } from './siege-strokes.ts';

let lastRiseMsg = -99;
let wallDust = 0;

/** Handler per event kind; the meaning of x, y, z, v, id depends on the kind (see events.ts). */
const ON: OnEvent[] = [];
for (const [k, fn] of [...GEAR_ON, ...PLAY_ON, ...WC3_ON, ...RANK_ON, ...HIT_ON, ...MAP_ON, ...BUILDING_ON]) ON[k] = fn;
ON[E.zombieWake] = (x, _y, z) => R() < EVENT_PICK.groan && groanAt(x, z);
ON[E.zombieDie] = (x, _y, z, _v, type) => {
  const fat = type === ZTYPE.fat;
  fxDecal(x, z, decalSize(type, R()));
  play(fat ? EVENT_FX.fatDie : EVENT_FX.zombieDie, x, 0, z);
};
/** A hit off screen raises an alert (per area, throttled): minimap ping, sound and a message. */
function alertAt(x: number, z: number, text: string, always = false): void {
  if ((!always && inView(x, z, PRESENT.alertSeenR)) || !alertHit(x, z, G.time)) return;
  if (!always) watchAt('alert', x, z);
  Snd.alert();
  msg(text, 'warn', { x, z });
}
ON[E.sawDry] = (x, _y, z) => alertAt(x, z, sawDryText(), true);
ON[E.soldierHit] = (x, y, z) => {
  play(EVENT_FX.soldierHit, x, y, z);
  alertAt(x, z, '士兵正在遭到攻击');
};
ON[E.soldierRise] = (x, y, z) => {
  play(EVENT_FX.soldierRise, x, y, z);
  if (!riseMsgDue(G.time, lastRiseMsg)) return;
  lastRiseMsg = G.time;
  msg('一名士兵倒下，化作了行尸', 'warn');
};
ON[E.sniperShot] = (x, y, z) => play(EVENT_FX.sniperShot, x, y, z);
ON[E.trained] = (_x, _y, _z, _v, kind) => {
  const d = UDEF[UNIT_KEYS[kind]];
  msg(trainedMsg(d.name, !!d.hero), 'good');
};
ON[E.heroLevel] = (x, y, z, lv) => {
  play(EVENT_FX.heroLevel, x, y, z);
  msg(`${UDEF[heroKindDef().unit].name}升到了 ${lv} 级`, 'good');
};
ON[E.heroFell] = (x, y, z) => {
  play(EVENT_FX.heroFell, x, y, z);
  msg(`${UDEF[heroKindDef().unit].name}阵亡了，可在英雄祭坛复活`, 'bad');
};
ON[E.heroHeal] = (x, y, z) => play(EVENT_FX.heroHeal, x, y, z);
ON[E.itemTrade] = (x, y, z, item, bought) => {
  play(EVENT_FX.itemTrade, x, y, z);
  msg(tradeMsg(!!bought, IDEF[ITEM_KEYS[item]].name));
};
const dropOf = (id: number) => G.loot.drops.find((d) => d.id === id);
ON[E.itemDrop] = (x, _y, z, q, id) => {
  play(LOOT_FX[q] ?? LOOT_FX[0], x, 0, z);
  const d = dropOf(id);
  if (!d) return;
  const say = lootMsg(q, gearName(d.gear));
  if (say) msg(say.text, say.tone);
  lootAnnounce(d.gear);
};
ON[E.itemPick] = (x, _y, z, _q, slot) => {
  play(EVENT_FX.lootPick, x, 0, z);
  const it = G.hero.items[slot];
  if (typeof it !== 'object' || !it) return;
  const set = it.set ? `（${SETS[it.set].name} ${setPieces(it.set)}/${SETS[it.set].pieces.length}）` : '';
  msg(`拾取了${gearName(it)}${set}`, set ? 'good' : '');
  if (!SESSION.replay) for (const page of codexSeen()) msg(`图鉴「${page}」集齐！传承碎片 +${CODEX.reward}`, 'good');
};
ON[E.gearSold] = (x, y, z, gold) => {
  play(EVENT_FX.itemTrade, x, y, z);
  msg(`出售装备，获得 ${gold} 金`);
};
// the effects wait for the shot to leave the hero's cast pose (hero-view.ts)
ON[E.heroCast] = (x, _y, z, lv, k) => {
  const key = SKILL_KEYS[k];
  if ('ult' in SKILL[key]) watchAt('ultimate', x, z);
  const hu = heroUnit();
  const hx = key === 'dash' && hu ? hu.px : G.hero.x;
  const hz = key === 'dash' && hu ? hu.pz : G.hero.z;
  const r = G.hero.zones.at(-1)?.r ?? SKILL.flare.r[0];
  const split = legendOn('split');
  const art = artOn();
  if (key === 'dash') startSunDash(hx, hz, x, z);
  lichChargeFx(key, x, z);
  heroCastStart(key, () => {
    if (key === 'pierce') {
      play(EVENT_FX.pierceCast, hx, 0, hz);
      fxPierce(hx, hz, x, z);
      if (split) for (const s of [-1, 1]) fxPierce(hx, hz, ...turned(hx, hz, x, z, s * LEGEND.split.angle));
    } else if (key === 'flare') {
      play(EVENT_FX.flareCast, x, 0, z, r);
      fxFlare(x, z, r);
    } else if (key === 'dawn') {
      hitstopTrigger(0.045);
      play(EVENT_FX.dawnCast, x, 0, z, SKILL.dawn.r);
      fxDawn(x, z);
    } else ironCastFx(key, hx, hz, x, z, lv, art);
  });
};
function ironCastFx(key: string, hx: number, hz: number, x: number, z: number, lv: number, art: boolean): void {
  if (key === 'stomp') play(EVENT_FX.stompCast, x, 0, z, SKILL.stomp.r[lv - 1] + (art ? FORGESHIELD.stompR : 0));
  else if (key === 'bulwark') play(EVENT_FX.bulwarkCast, x, 0, z);
  else if (key === 'windwalk') play(EVENT_FX.windwalkCast, x, 0, z);
  else if (key === 'dash') {
    fxDash(hx, hz, x, z);
    play(EVENT_FX.dashCast, x, 0, z);
  } else if (key === 'unbowed' || key === 'bladestorm') {
    hitstopTrigger(0.045);
    play(key === 'unbowed' ? EVENT_FX.unbowedCast : EVENT_FX.bladestormCast, x, 0, z);
  } else lichCastFx(key, x, z, lv, art);
}
ON[E.treeFelled] = (_x, _y, _z, v, c) => treeFelled(c, v);
ON[E.treeRegrow] = (_x, _y, _z, v, c) => treeRegrow(c, v);
ON[E.treeIgnited] = (_x, _y, _z, _v, c) => treeIgnited(c);
ON[E.treeDoused] = (_x, _y, _z, _v, c) => treeBurnt(c);
ON[E.cleave] = (x, _y, z, r) => play(EVENT_FX.cleaveHit, x, 0, z, r);
ON[E.flareBurn] = (x, _y, z, r) => {
  const [bx, bz] = discPoint(x, z, r, R() * Math.PI * 2, R());
  play(EVENT_FX.flareBurn, bx, 0, bz);
};
ON[E.heroLearn] = (x, y, z, lv, k) => {
  const d = SKILL[SKILL_KEYS[k]];
  play(EVENT_FX.heroLearn, x, y, z);
  msg(learnMsg(UDEF[heroKindDef().unit].name, d.name, lv, 'ult' in d), 'good');
};
ON[E.situation] = (_x, _y, _z, v, id) =>
  msg(`统帅 · ${PHASE_NAMES[v]}${v === PHASE.defend ? ` · ${sideNames(1 << id)}面` : ''}`);
ON[E.heroChoice] = (_x, _y, _z, _v, id) => msg(`托管选择了${UDEF[HEROES[HERO_KINDS[id]].unit].name}`, 'good');
ON[E.talentPick] = (x, ai, z, pick, tier) => {
  play(EVENT_FX.heroLearn, x, 0, z);
  msg(`${ai ? '托管选择' : '获得'}天赋「${heroKindDef().talents[tier]?.picks[pick]?.name}」`, 'good');
};
ON[E.splash] = (x, _y, z, r) => play(EVENT_FX.splash, x, 0, z, r);
ON[E.bldHit] = (x, _y, z, dmg, id) => {
  buildingHit(x, z, dmg, id);
  alertAt(x, z, `${BLD[id].def.name}正在遭到攻击`);
};
ON[E.demolished] = (x, _y, z) => play(EVENT_FX.demolished, x, 0, z);
ON[E.upgraded] = (x, _y, z, _v, id) => {
  const def = BLD[id].def;
  if (!def.wall) play(EVENT_FX.upgraded, x, def.h * EVENT_PICK.upgradeH, z);
  else if (wallDustDue(wallDust++, inView(x, z, PRESENT.wallSeenR))) play(EVENT_FX.wallUpgraded, x, 0, z);
};
ON[E.wallsUpgraded] = (_x, _y, _z, n, asked) => {
  play(EVENT_FX.wallsUpgraded, 0, 0, 0);
  const short = shortfallMsg('只升级了', n, asked, '段');
  if (short) msg(short);
};
ON[E.repairsStarted] = (_x, _y, _z, n, asked) => {
  play(EVENT_FX.repairsStarted, 0, 0, 0);
  const short = shortfallMsg('先修理了', n, asked, '处');
  if (short) msg(short);
};
ON[E.waveStart] = (total, _y, _z, k, sides) => {
  const waves = G.rules.waves;
  watchWave(sides);
  msg(waveStartMsg(k, total, sides, waves), 'warn');
  play(EVENT_FX.waveStart, 0, 0, 0);
  for (let s = 0; s < 4; s++) {
    const cells = sides & (1 << s) ? G.sideCells[s] : null;
    if (cells?.length) alertHit(cellX(cells[cells.length >> 1]), cellZ(cells[cells.length >> 1]), G.time);
  }
};
ON[E.waveWarn] = (_x, _y, _z, k) => msg(waveWarnMsg(k, G.rules.waves), 'warn');
ON[E.gameOver] = (_x, _y, _z, won) => {
  const win = won === 1;
  // a replay's end stays on the replay bar and reaches none of the player's records
  if (SESSION.started && !SESSION.replay) finishRun(win);
  if (!TEST && !SESSION.replay) setTimeout(() => (endResult.value = win), win ? PRESENT.endWonMs : PRESENT.endLostMs);
  if (win) return;
  const cc = BLD.find((b) => b.def.key === 'cc');
  if (cc) play(EVENT_FX.ccFall, cc.x, 0, cc.z);
};

ON[E.campCleared] = (x, _y, z, gold, k) => {
  play(EVENT_FX.campCleared, x, 0, z);
  const T = CAMPS.tiers[G.camps[k]?.tier ?? 0];
  msg(campClearedMsg(T.name, gold, G.camps[k]?.refilledAt ? 0 : T.xp), 'good');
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
ON[E.nightFall] = (_x, _y, _z, k) => {
  meltFlush();
  msg(nightFallMsg(k, eliteCount(k), G.rules.waves), 'warn');
  showBanner(nightWarning(k, eliteCount(k), hasChampion(k), G.rules.waves));
};
ON[E.finalAssault] = (_x, _y, _z, n) => {
  const say = finalAssaultMsg(n);
  if (say) msg(say, 'warn');
};
ON[E.noiseWake] = (x, _y, z, _n, k) => {
  watchAt('camp', x, z);
  alertAt(x, z, `枪声惊醒了${CAMPS.tiers[G.camps[k]?.tier ?? 0].name}的守卫！`);
};
/** Plays and clears every queued event. Call after each sim step and once per frame (UI actions emit too). */
export function presentEvents(): void {
  wallDust = 0;
  try {
    for (let i = 0; i < EV.n; i++) ON[EV.kind[i]]?.(EV.x[i], EV.y[i], EV.z[i], EV.v[i], EV.id[i]);
    if (!TEST) hintsScan();
  } finally {
    EV.clear();
  }
}
/** New game: forget presentation state of the previous one. */
export function presentReset(): void {
  EV.clear();
  heroCastReset();
  hitstopReset();
  clearStrikes();
  skillFxReset();
  lichFxReset();
  meltReset();
  lastRiseMsg = -99;
  alertsReset();
  pingsReset();
  msgLogClear();
  hintsNewGame();
  bossShown.value = false;
}
