// Presentation of the war of the five calamities: the seal breaks, their nests come up and fall, the hours are called,
// who comes out, wakes, marches and dies, and the father who turns time back. Where a nest stands is never told before
// the player may know it (hud/calamity-watch.ts).

import { Snd } from '../audio/sound.ts';
import { calamityArrival, rewindVoice } from '../audio/sovereigns.ts';
import { HUNTERS } from '../calamity/roll.ts';
import { CALAMITY_TABLE, type CalamityKind, CRADLES, KINDS, kindOf } from '../data/calamity-nests.ts';
import { BREED } from '../data/calamity-war.ts';
import { FIEND_STATS } from '../data/calamity-wild.ts';
import { CALAMITY_FX } from '../data/event-fx.ts';
import { FATHER } from '../data/father.ts';
import { fiendBars, knownNest } from '../hud/calamity-watch.ts';
import { msg } from '../hud/state.ts';
import { showBanner } from '../hud/wave-banner.tsx';
import { t } from '../i18n/t.ts';
import { alertHit } from '../minimap/alerts.ts';
import { E } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { inSight } from '../world/vision.ts';
import { type OnEvent, play } from './fx-play.ts';

const nameOf = (k: CalamityKind): string => FIEND_STATS[k].name;
const nestName = (k: CalamityKind): string => CALAMITY_TABLE[CRADLES[k].key].name;
const kindsIn = (bits: number): CalamityKind[] => KINDS.filter((_k, i) => bits & (1 << i));
/** Brush title over the whole screen, the five or some of them under it. */
const herald = (kicker: string, title: string, kinds: readonly CalamityKind[]): void =>
  showBanner({ kicker, title, elites: kinds.map(nameOf), filler: '' });

function sealBroken(by: number): void {
  if (by !== 1) return;
  if (!Snd.atlasReady) Snd.roar();
  msg(t`苍翼龙皇：「锁……断了。你们不知道自己放出了什么。」`, 'warn');
  msg(t`苍翼龙皇陨落，五大灾厄的封印已断`, 'bad');
  herald(t`苍翼龙皇陨落`, t`封印已断`, KINDS);
}
/** He kneels (0), the ground opens (1); his dust (2) is his death's own business. */
function rewinds(x: number, z: number, stage: number): void {
  if (stage > 1) return;
  play(CALAMITY_FX.toll, x, 0, z);
  rewindVoice(stage);
  if (!stage) {
    msg(t`${FATHER.name}：「我哀悼的从来不是死者，是被你们埋葬的孩子。时间，回去。」`, 'warn');
    return;
  }
  const mine = G.unsealed.by === 'father';
  msg(mine ? t`哀恸天父逆转时间，五大灾厄挣脱封印` : t`哀恸天父逆转时间，被毁的巢穴重新立起`, 'bad');
  herald(t`哀恸天父逆转时间`, G.rules.endless ? t`封印已破` : t`终章：五灾齐世`, KINDS);
}
function rose(x: number, z: number, kind: CalamityKind): void {
  if (inSight(x, z)) play(CALAMITY_FX.rise, x, 0, z);
  const { freed, rewound } = G.unsealed;
  // the five that come up together have been told of
  if (G.time - Math.max(freed, rewound) > 1) msg(t`尸潮重建了${nestName(kind)}`, 'warn');
}
/** The last of those that sank by themselves was told of in this step. */
const told = { step: -1 };
function sank(x: number, z: number, kind: CalamityKind, gold: number): void {
  if (inSight(x, z)) play(CALAMITY_FX.sink, x, 0, z);
  if (gold > 0) msg(t`${nestName(kind)}已毁，${nameOf(kind)}不会出世！+${gold} 金币`, 'good', { x, z });
  else if (gold === 0) msg(t`摧毁了${nestName(kind)}`, 'good', { x, z });
  else if (G.unsealed.closed && told.step !== G.step) {
    told.step = G.step;
    msg(t`最终波已至，未出世的灾厄沉回地底`, 'good');
  }
}
function due(left: number, bits: number): void {
  const kinds = kindsIn(bits);
  const names = kinds.map(nameOf).join(t`、`);
  const last = left === BREED.told[BREED.told.length - 1];
  const spots = G.unsealed.cradles.filter((c) => kinds.includes(c.kind)).map(knownNest);
  const say = kinds.length > 1 ? t`${names}即将接连出世，首位还有 ${left} 秒` : t`${names}还有 ${left} 秒出世`;
  msg(say, last ? 'bad' : 'warn', spots.find(Boolean));
  for (const at of spots) if (at) alertHit(at.x, at.z, G.time);
  if (last) Snd.horn();
  else Snd.alert();
}
function born(x: number, z: number, kind: CalamityKind): void {
  calamityArrival(kind);
  play(CALAMITY_FX.rise, x, 0, z);
  alertHit(x, z, G.time);
  msg(t`${nameOf(kind)}冲出${nestName(kind)}！`, 'bad', { x, z });
  const now = G.unsealed.cradles.filter((c) => c.who && c.born === G.time).map((c) => c.kind);
  herald(t`灾厄出世`, nameOf(kind), now.length > 1 ? now.filter((k) => k !== kind) : []);
}
function woke(x: number, z: number, kind: CalamityKind): void {
  const form = HUNTERS.find((m) => kindOf(m.form) === kind)?.form;
  if (!form) return;
  calamityArrival(form);
  msg(t`${nameOf(kind)}觉醒为${FIEND_STATS[form].name}！`, 'bad', inSight(x, z) ? { x, z } : undefined);
}
function fell(x: number, z: number, kind: CalamityKind, gold: number): void {
  const form = HUNTERS.find((m) => m.down && kindOf(m.form) === kind)?.form ?? kind;
  play(CALAMITY_FX.sink, x, 0, z);
  msg(t`${FIEND_STATS[form].name}倒下了！+${gold} 金币`, 'good', { x, z });
  if (fiendBars().length) msg(t`其余灾厄陷入遗怒，暂避锋芒`, 'warn');
}
function march(count: number, bits: number): void {
  Snd.horn();
  msg(count > 1 ? t`${count} 位灾厄分路合围，直扑孤城！` : t`灾厄离巢，直扑孤城！`, 'bad');
  herald(t`灾厄合围`, t`灾厄攻城`, kindsIn(bits));
}

export const CALAMITY_ON: readonly [number, OnEvent][] = [
  [E.sealBroken, (_x, _y, _z, by) => sealBroken(by)],
  [E.fatherRewind, (x, _y, z, stage) => rewinds(x, z, stage)],
  [E.cradleRose, (x, _y, z, k) => rose(x, z, KINDS[k])],
  [E.cradleSank, (x, _y, z, k, gold) => sank(x, z, KINDS[k], gold)],
  [E.calamityDue, (_x, _y, _z, left, bits) => due(left, bits)],
  [E.calamityBorn, (x, _y, z, k) => born(x, z, KINDS[k])],
  [E.calamityWoke, (x, _y, z, k) => woke(x, z, KINDS[k])],
  [E.calamityFell, (x, _y, z, k, gold) => fell(x, z, KINDS[k], gold)],
  [E.calamityMarch, (_x, _y, _z, count, bits) => march(count, bits)],
];
