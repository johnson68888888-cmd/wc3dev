// Presentation of simulation events: effects, sounds, camera shake and messages.

import { TEST } from '../app/env.ts';
import { hintsNewGame, hintsScan } from '../app/hints.ts';
import { hordeCallAt, hordeVoiceReset } from '../audio/horde-voice.ts';
import { Snd } from '../audio/sound.ts';
import { crackAt, groanAt } from '../audio/sound-at.ts';
import { inHell } from '../boss/hell.ts';
import { BLD } from '../buildings/buildings.ts';
import { PHASE, PHASE_NAMES } from '../data/army.ts';
import { campTitle } from '../data/camps.ts';
import { CODEX } from '../data/codex.ts';
import { EVENT_FX, EVENT_PICK, LOOT_FX, PRESENT } from '../data/event-fx.ts';
import { CANTICLE, HELL_FATHER } from '../data/father.ts';
import { HELL } from '../data/game.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { ELITE } from '../data/night.ts';
import { Q } from '../data/quality.ts';
import { waveLimit } from '../data/rules.ts';
import { SETS } from '../data/sets.ts';
import { SKILL, SKILL_KEYS } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { treeBurnt, treeIgnited } from '../fire/tree-fire-view.ts';
import { gearName } from '../gear/gear.ts';
import { setPieces } from '../gear/sets.ts';
import { ITEM_KEYS } from '../heroes/hero.ts';
import { heroCastReset } from '../heroes/hero-view.ts';
import { lichFxReset, towerFrostHit } from '../heroes/lich-fx.ts';
import { heroRitesReset } from '../heroes/rite-calls.ts';
import { skillFxReset } from '../heroes/skill-fx.ts';
import { bossShown, endResult, msg, msgLogClear, SESSION } from '../hud/state.ts';
import { clearBanner, showBanner } from '../hud/wave-banner.tsx';
import { t } from '../i18n/t.ts';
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
import { eliteCount, hasChampion } from '../weather/night.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { clearAwakening } from './awakening-view.ts';
import { acidMark, fxDecal } from './blood-view.ts';
import { clearVerses, keepVerse } from './father-rites.ts';
import { clearImpacts } from './fx.ts';
import { type OnEvent, play } from './fx-play.ts';
import { hitstopReset } from './hitstop.ts';
import { clearLines, lineEnd, lineStart } from './line-impact.ts';
import { R } from './particles.ts';
import { BUILDING_ON, buildingHit, upgradeDust } from './present-building.ts';
import { GEAR_ON, lootAnnounce, meltFlush, meltReset } from './present-gear.ts';
import { heroCast, shieldHit, talentPick } from './present-hero.ts';
import { HIT_ON } from './present-hit.ts';
import {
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
  wallDustDue,
  waveStartMsg,
  waveWarnMsg,
} from './present-logic.ts';
import { MAP_ON } from './present-map.ts';
import { PLAY_ON } from './present-play.ts';
import { RANK_ON } from './present-rank.ts';
import { WC3_ON } from './present-wc3.ts';
import { clearHeroRites } from './ritual-heroes.ts';
import { clearShortShots, queueShortShot } from './short-shots.ts';
import { clearStrikes, strikeFx } from './siege-strokes.ts';

let lastRiseMsg = -99;
let wallDust = 0;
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
  alertAt(x, z, t`士兵正在遭到攻击`);
};
ON[E.soldierRise] = (x, y, z) => {
  play(EVENT_FX.soldierRise, x, y, z);
  if (!riseMsgDue(G.time, lastRiseMsg)) return;
  lastRiseMsg = G.time;
  msg(t`一名士兵倒下，化作了行尸`, 'warn');
};
ON[E.fatherStrike] = (x, yaw, z, dist, key) => {
  keepVerse(x, yaw, z, dist, key);
  play(key === CANTICLE.knell ? EVENT_FX.requiem : EVENT_FX.lament, x, 0, z);
  if (key === CANTICLE.knell || key === CANTICLE.harvest) hordeCallAt('father', 'order', x, z);
};
ON[E.rayStart] = lineStart;
ON[E.rayEnd] = lineEnd;
ON[E.shortShot] = queueShortShot;
ON[E.sniperShot] = (x, y, z) => {
  play(EVENT_FX.sniperShot, x, y, z);
  crackAt(x, z);
};
ON[E.heroLevel] = (x, y, z, lv) => {
  play(EVENT_FX.heroLevel, x, y, z);
  msg(t`${UDEF[heroKindDef().unit].name}升到了 ${lv} 级`, 'good');
};
ON[E.heroFell] = (x, y, z) => {
  play(EVENT_FX.heroFell, x, y, z);
  msg(t`${UDEF[heroKindDef().unit].name}阵亡了，可在英雄祭坛复活`, 'bad');
};
ON[E.acidLand] = (x, _y, z) => acidMark(x, z);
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
  if (it.q === Q.orange) lootAnnounce(it);
  const set = it.set ? t`（${SETS[it.set].name} ${setPieces(it.set)}/${SETS[it.set].pieces.length}）` : '';
  msg(t`拾取了${gearName(it)}${set}`, set ? 'good' : '');
  if (!SESSION.replay) for (const page of codexSeen()) msg(t`图鉴「${page}」集齐！传承碎片 +${CODEX.reward}`, 'good');
};
ON[E.gearSold] = (x, y, z, gold) => {
  play(EVENT_FX.itemTrade, x, y, z);
  msg(t`出售装备，获得 ${gold} 金`);
};
ON[E.heroCast] = heroCast;
ON[E.shieldHit] = shieldHit;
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
  msg(t`统帅 · ${PHASE_NAMES[v]}${v === PHASE.defend ? t` · ${sideNames(1 << id)}面` : ''}`);
ON[E.heroChoice] = (_x, _y, _z, _v, id) => msg(t`托管选择了${UDEF[HEROES[HERO_KINDS[id]].unit].name}`, 'good');
ON[E.talentPick] = talentPick;
ON[E.splash] = (x, _y, z, r, pot) => {
  if (pot === 2) return towerFrostHit(x, z, r);
  play(EVENT_FX.splash, x, 0, z, r);
  if (pot) strikeFx(E.splash, x, z, 0, r);
};
ON[E.bldHit] = (x, _y, z, dmg, id) => {
  buildingHit(x, z, dmg, id);
  alertAt(x, z, t`${BLD[id].def.name}正在遭到攻击`);
};
ON[E.demolished] = (x, _y, z) => play(EVENT_FX.demolished, x, 0, z);
ON[E.upgraded] = (x, _y, z, _v, id) => {
  const { key, wall, h } = BLD[id].def;
  if (wall && !wallDustDue(wallDust++, inView(x, z, PRESENT.wallSeenR))) return;
  if (wall || key === 'house' || key === 'catapult' || key === 'cc') upgradeDust(x, z);
  else play(EVENT_FX.upgraded, x, h * EVENT_PICK.upgradeH, z);
};
ON[E.wallsUpgraded] = (_x, _y, _z, n, asked) => {
  play(EVENT_FX.wallsUpgraded, 0, 0, 0);
  const short = shortfallMsg(t`只升级了`, n, asked, t`段`);
  if (short) msg(short);
};
ON[E.repairsStarted] = (_x, _y, _z, n, asked) => {
  play(EVENT_FX.repairsStarted, 0, 0, 0);
  const short = shortfallMsg(t`先修理了`, n, asked, t`处`);
  if (short) msg(short);
};
ON[E.waveStart] = (total, _y, _z, k, sides) => {
  const waves = waveLimit(G.rules);
  watchWave(sides);
  if (G.siege.ruin !== undefined) {
    if (k !== waves) return;
    clearBanner();
    msg(t`地狱终战！主巢已毁，剩余尸潮全面进攻！`, 'warn');
  } else if (k >= waves && inHell())
    msg(t`地狱终战！${total} 只僵尸来袭，哀恸天父将在 ${HELL_FATHER.delay} 秒后降临！`, 'warn');
  else msg(waveStartMsg(k, total, sides, waves, inHell()), 'warn');
  play(EVENT_FX.waveStart, 0, 0, 0);
  for (let s = 0; s < 4; s++) {
    const cells = sides & (1 << s) ? G.sideCells[s] : null;
    if (cells?.length) alertHit(cellX(cells[cells.length >> 1]), cellZ(cells[cells.length >> 1]), G.time);
  }
};
ON[E.waveWarn] = (_x, _y, _z, k) => {
  if (G.siege.ruin === undefined) msg(waveWarnMsg(k, waveLimit(G.rules)), 'warn');
};
ON[E.gameOver] = (_x, _y, _z, won) => {
  const win = won === 1;
  Snd.fanfare(win ? 'victory' : 'defeat');
  // a replay's end stays on the replay bar and reaches none of the player's records
  if (SESSION.started && !SESSION.replay) finishRun(win);
  if (!TEST && !SESSION.replay) setTimeout(() => (endResult.value = win), win ? PRESENT.endWonMs : PRESENT.endLostMs);
  if (win) return;
  const cc = BLD.find((b) => b.def.key === 'cc');
  if (cc) play(EVENT_FX.ccFall, cc.x, 0, cc.z);
};
ON[E.eliteDie] = (x, _y, z, gold, e) => {
  if (e !== 2) return;
  play(EVENT_FX.championDie, x, 0, z);
  msg(t`${ELITE[2].name}倒下了：+${gold} 金币，掉落了物品`, 'good');
};
ON[E.champion] = (x, _y, z) => {
  play(EVENT_FX.champion, x, 0, z);
  hordeCallAt('champion', 'select', x, z);
  msg(t`${ELITE[2].name}领着尸潮来了！`, 'warn');
};
ON[E.nightFall] = (_x, _y, _z, k) => {
  meltFlush();
  if (G.siege.ruin !== undefined) return;
  Snd.fanfare('night');
  msg(nightFallMsg(k, eliteCount(k), waveLimit(G.rules)), 'warn');
  const banner = nightWarning(k, eliteCount(k), hasChampion(k), waveLimit(G.rules));
  if (inHell() && k === HELL.kingWave) banner.elites = [t`尸王`, ...banner.elites];
  if (inHell() && k === HELL.waves) {
    banner.title = G.rules.endless ? t`无尽试炼` : t`地狱终战`;
    banner.elites = G.bossDead ? [t`哀恸天父`] : [t`哀恸天父`, t`尸王`];
    banner.filler = G.rules.endless ? t`摧毁主巢获胜` : t`最终尸潮将至`;
  }
  showBanner(banner);
};
ON[E.finalAssault] = (_x, _y, _z, n) => {
  const say = finalAssaultMsg(n);
  if (say) msg(say, 'warn');
};
ON[E.noiseWake] = (x, _y, z, _n, k) => {
  watchAt('camp', x, z);
  alertAt(x, z, t`枪声惊醒了${campTitle(G.camps[k])}${G.camps[k]?.wild ? '' : t`的守卫`}！`);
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
  clearImpacts();
  clearShortShots();
  clearAwakening();
  clearLines();
  clearVerses();
  clearStrikes();
  clearHeroRites();
  skillFxReset();
  heroRitesReset();
  lichFxReset();
  meltReset();
  lastRiseMsg = -99;
  hordeVoiceReset();
  alertsReset();
  pingsReset();
  msgLogClear();
  hintsNewGame();
  bossShown.value = false;
}
