// Presentation of simulation events: effects, sounds, camera shake and messages. The sim never calls these itself.

import { BLD } from './buildings.ts';
import { camShake, inView } from './camera.ts';
import { BLD_RULES } from './data/buildings.ts';
import { WAVE_DEF, WAVES } from './data/game.ts';
import { UDEF } from './data/units.ts';
import { PRESENT } from './data/view.ts';
import { ZTYPE } from './data/zombies.ts';
import { TEST } from './env.ts';
import { E, EV } from './events.ts';
import { fxCrack, fxDebris, fxDecal, fxFlash, fxShock } from './fx.ts';
import { G } from './game-state.ts';
import { bossShown, endResult, msg } from './hud/state.ts';
import { fxBlood, fxDust, fxSparks, R } from './particles.ts';
import { Snd } from './sound.ts';
import { UNIT_KEYS } from './units.ts';

const SIDE_NAMES = ['东', '西', '南', '北'];
// presentation-only state
let lastRiseMsg = -99;
let wallDust = 0;

/** Handler per event kind; the meaning of x, y, z, v, id depends on the kind (see events.ts). */
type OnEvent = (x: number, y: number, z: number, v: number, id: number) => void;
const ON: OnEvent[] = [];
ON[E.zombieWake] = () => {
  if (R() < 0.3) Snd.groan();
};
ON[E.zombieHit] = (x, y, z, v, type) => {
  if (type === ZTYPE.boss) fxBlood(x, y, z, 4, 3);
  else fxBlood(x, y, z, v > 30 ? 6 : 3, 1.5);
};
ON[E.zombieDie] = (x, _y, z, _v, type) => {
  const fat = type === ZTYPE.fat;
  fxDecal(x, z, fat ? 2.6 : type === ZTYPE.boss ? 5 : 1.3 + R() * 0.6);
  fxBlood(x, 1.0, z, fat ? 26 : 10, fat ? 3.5 : 2.2);
  if (!fat) return;
  fxDust(x, z, 10, 1.5, 0.8);
  Snd.thump(0.5);
};
ON[E.soldierHit] = (x, y, z) => fxBlood(x, y, z, 3, 1.5);
ON[E.soldierRise] = (x, y, z) => {
  fxBlood(x, y, z, 12, 2);
  if (G.time - lastRiseMsg <= PRESENT.riseMsgGap) return;
  lastRiseMsg = G.time;
  msg('一名士兵倒下，化作了行尸', 'warn');
};
ON[E.sniperShot] = (x, y, z) => fxSparks(x, y, z, 3, 2);
ON[E.trained] = (_x, _y, _z, _v, kind) => msg(`${UDEF[UNIT_KEYS[kind]].name}训练完成`, 'good');
ON[E.projFired] = (_x, _y, _z, scale) => Snd.twang(scale > 1.5 ? 1 : 0.35);
ON[E.splash] = (x, _y, z, r) => {
  fxDust(x, z, 10, 2.5, 0.7);
  fxSparks(x, 0.5, z, 12, 5);
  fxShock(x, z, r * 1.6, true);
  fxFlash(x, 1, z, 25);
  Snd.thump(0.35);
};
ON[E.placed] = (x, _y, z, _v, id) => {
  const wall = BLD[id].def.wall;
  fxDust(x, z, wall ? 3 : 14, 1.2, wall ? 0.5 : 0.9);
};
ON[E.bldHit] = (x, _y, z, dmg, id) => {
  const w = BLD[id].def.w;
  if (R() < 0.35) fxDust(x + (R() - 0.5) * w, z + (R() - 0.5) * w, 2, 1, 0.5);
  if (dmg < 40) return;
  fxDebris(x, z, 2, 3, 0.1);
  Snd.thump(0.25);
};
ON[E.bldDestroyed] = (x, _y, z, _v, id) => {
  const def = BLD[id].def;
  const big = def.w >= 3;
  fxDebris(x, z, big ? 22 : 6, big ? 7 : 4, big ? 0.25 : 0.12);
  fxDust(x, z, big ? 40 : 10, big ? 3 : 1.8, big ? 1.6 : 0.8, 2.2);
  if (big) {
    fxShock(x, z, def.w * 2.2, false);
    fxFlash(x, 2, z, 40);
  }
  Snd.crash();
  if (inView(x, 1, z, 4)) camShake(big ? 0.35 : 0.1);
  if (def.key === 'house') msg(`民居被攻破，涌出 ${BLD_RULES.houseZombies} 只行尸！`, 'warn');
  else if (!def.wall && def.key !== 'cc') msg(`${def.name}被摧毁`, 'warn');
};
ON[E.demolished] = (x, _y, z) => {
  fxDust(x, z, 14, 1.5, 0.9);
  Snd.crash();
};
ON[E.upgraded] = (x, _y, z, _v, id) => {
  const def = BLD[id].def;
  if (def.wall) {
    if (wallDust++ < PRESENT.wallDust && inView(x, 1, z, 2)) fxDust(x, z, 3, 0.8, 0.45);
    return;
  }
  fxDust(x, z, 16, 1.4, 0.9);
  fxSparks(x, def.h * 0.8, z, 24, 5);
  Snd.thump(0.35);
};
ON[E.wallsUpgraded] = (_x, _y, _z, n, asked) => {
  Snd.thump(0.25);
  if (n < asked) msg(`资源不足，只升级了 ${n} / ${asked} 段`);
};
ON[E.repairsStarted] = (_x, _y, _z, n, asked) => {
  Snd.thump(0.2);
  if (n < asked) msg(`资源不足，先修理了 ${n} / ${asked} 处`);
};
ON[E.waveStart] = (total, _y, _z, k, sides) => {
  const names = SIDE_NAMES.filter((_, s) => sides & (1 << s)).join('、');
  msg(
    k >= WAVES ? `最终尸潮！四面八方 ${total} 只僵尸，尸王亲临！` : `第 ${k} 波尸潮从${names}面来袭（${total} 只）`,
    'warn',
  );
  Snd.horn();
  camShake(0.15);
};
ON[E.waveWarn] = (_x, _y, _z, k) => {
  const s = WAVE_DEF.warnBefore;
  msg(k >= WAVES ? `最终尸潮将在 ${s} 秒后到来……` : `第 ${k} 波尸潮将在 ${s} 秒后到来`, 'warn');
};
ON[E.bossSpawn] = () => {
  bossShown.value = true;
  msg('尸王出现了！', 'warn');
};
ON[E.bossImpact] = (x, _y, z) => {
  fxCrack(x, z, 1);
  fxShock(x, z, 9, true);
  fxDebris(x, z, 18, 7, 0.16);
  fxDust(x, z, 50, 4, 1.3, 2);
  fxSparks(x, 0.3, z, 30, 7);
  fxFlash(x, 1.5, z, 60);
  Snd.slam();
  camShake(0.7);
};
ON[E.bossRoar] = () => {
  Snd.roar();
  camShake(0.4);
};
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
  if (!cc) return;
  fxShock(cc.x, cc.z, 14, true);
  fxFlash(cc.x, 3, cc.z, 80);
  camShake(1);
};

/** Plays and clears every queued event. Call after each sim step and once per frame (UI actions emit too). */
export function presentEvents(): void {
  wallDust = 0;
  for (let i = 0; i < EV.n; i++) ON[EV.kind[i]]?.(EV.x[i], EV.y[i], EV.z[i], EV.v[i], EV.id[i]);
  EV.clear();
}
/** New game: forget presentation state of the previous one. */
export function presentReset(): void {
  EV.clear();
  lastRiseMsg = -99;
  bossShown.value = false;
}
