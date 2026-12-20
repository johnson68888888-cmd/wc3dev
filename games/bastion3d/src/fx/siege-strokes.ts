// Rank strikes, the ram and bursting bloats. The king's own blows go to scar/king-scars.ts.
import { thumpAt } from '../audio/sound-at.ts';
import { RANK_BURST, ZRANK } from '../data/zombies.ts';
import { inView } from '../render/in-view.ts';
import { clearKing, type KingBlow, kingBlow } from '../scar/king-scars.ts';
import { clearScars } from '../scar/stage.ts';
import { E } from '../sim/events.ts';
import { groundY } from '../world/heights.ts';
import { fxDebris, fxFlash, onFxStep } from './fx.ts';
import { fxSparks } from './particles.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { CHAR, eject } from './ritual-motion.ts';
import { flushStrikes, ribbonPoint, shard, talon } from './strike-batch.ts';

/** Metres round a strike that must be on screen for it to be drawn. */
const SEEN = 10;
const fire = [4.9, 0.38, 0.028] as const;
const scarlet = [4.1, 0.04, 0.14] as const;
const KING: Partial<Record<number, KingBlow>> = { [E.bossImpact]: 'slam', [E.bossNova]: 'nova', [E.bossEcho]: 'echo' };
const slots = Array.from({ length: 32 }, () => ({ x: 0, z: 0, yaw: 0, scale: 1, kind: 0, age: 0, life: 0 }));
let next = 0;
export function clearStrikes(): void {
  for (const s of slots) s.life = 0;
  clearKing();
  clearScars();
  flushStrikes();
}

export function strikeFx(kind: number, x: number, z: number, yaw = 0, scale = 1): void {
  const king = KING[kind];
  if (king) {
    kingBlow(king, x, z);
    return;
  }
  if (!inView(x, z, SEEN)) return;
  const s = slots[next++ % slots.length];
  s.x = x;
  s.z = z;
  s.kind = kind;
  s.scale = scale;
  s.yaw = yaw;
  s.age = 0;
  s.life = kind === ZRANK.elite ? 0.24 : kind === ZRANK.ram ? 0.59 : 1.04;
  strikeAccent(kind, x, z);
}
function strikeAccent(kind: number, x: number, z: number): void {
  const y = groundY(x, z);
  if (kind === ZRANK.champion) {
    thumpAt(x, z, 0.4);
    fxFlash(x, y + 1.3, z, 25, 0xffad39);
    fxDebris(x, z, 7, 4.8, 0.094);
  } else if (kind === ZRANK.ram) {
    fxDebris(x, z, 6, 4, 0.125);
    fxSparks(x, y + 0.4, 9, 4);
    thumpAt(x, z, 0.28);
  }
}

function judgment(x: number, z: number, t: number): void {
  const r = RANK_BURST.seal.radius;
  const y = groundY(x, z);
  const f = 1 - t;
  const k = f ** 5;
  RITE.star.face(x, y + 0.54, z, 2.9, k, TONE.sun);
  RITE.ash.stand(x, y + 0.13, z, r, 1, f * 0.87, TONE.sun);
  RITE.wind.stand(x, y, z, 0.47, 3.92 * k, 0.76 * k, TONE.magma, -1.9, 0.46);
  eject(x, z, r, t, TONE.sun, 41, 2.89);
  for (let j = 0; j < 14; j++) {
    const a = j * 2.39996;
    const size = 0.14 + 0.19 * ((j * 0.718) % 1);
    const u = Math.min(1, t * (1.27 + size * 1.47));
    const reach = r * (0.56 + size);
    const d = reach * (1 - (1 - u) ** 3);
    const h = u * (1 - u) * size * 24;
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const w = size * (1 - u);
    RITE.rock.stand(px, y + h, pz, w, w * 1.48, f, TONE.magma, a, j + u * 7.1, 3 * u);
    shard(x, z, a, d * 0.58, reach, 0.17, 0.24 + size * 6, 0.12 * f, CHAR.gold, k);
  }
}
function detonate(x: number, z: number, r: number, t: number): void {
  const y = groundY(x, z);
  const f = 1 - t;
  RITE.ash.stand(x, y + 0.13, z, r, 1, 0.89 * f, TONE.magma);
  RITE.star.face(x, y + 0.5, z, r * f, f ** 4, TONE.magma);
  RITE.wind.stand(x, y, z, r * (0.41 + 0.43 * t), 2.84 * f, f, TONE.magma);
  eject(x, z, r, t, TONE.magma, 17, 1.9);
}
function snare(x: number, z: number, t: number): void {
  const r = RANK_BURST.silk.radius;
  const y = groundY(x, z);
  const f = 1 - t;
  RITE.web.stand(x, y + 0.14, z, r * (1 - 0.48 * f ** 12), 1, f ** 0.51, TONE.venom);
  RITE.star.face(x, y + 0.84, z, 1.6, f ** 5, TONE.venom);
  eject(x, z, r, t, TONE.venom, 19, 1.56);
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4;
    const size = r * (0.71 + 0.28 * Math.cos(j * 8.34));
    const h = (1.68 + 0.58 * Math.sin(7 * j)) * f;
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      const d = size * (1 - s);
      const w = 0.042 * (1 - 0.41 * Math.sin(Math.PI * s));
      const px = x + Math.sin(a) * d + 0.23 * s * Math.cos(2 * a);
      const pz = z + Math.cos(a) * d + 0.25 * s * Math.sin(a);
      ribbonPoint(i === 0, px, y + 0.16 + s * s * h, pz, w * Math.cos(a), w * 0.47, -w * Math.sin(a), CHAR.silk, f);
      if (i === 9) RITE.star.face(px, y + 0.16 + s * s * h, pz, 0.13, f, TONE.venom);
    }
  }
}
function burst(s: (typeof slots)[number], t: number): void {
  const { x, z, kind } = s;
  if (kind === ZRANK.elite) {
    talon(x, z, s.yaw, s.scale, scarlet, 1 - t);
    RITE.star.face(x, groundY(x, z) + 0.84, z, 0.8, 1 - t, TONE.magma);
  } else if (kind === ZRANK.ram) {
    for (let j = -2; j <= 2; j++) shard(x, z, s.yaw + 0.34 * j, t, 1.75, 0.13, 0.22, 0.16, fire, (1 - t) ** 4);
    eject(x, z, 1.4, t, TONE.magma, 21, 1.16);
    RITE.ash.stand(x, groundY(x, z) + 0.11, z, 1.3, 1, 1 - t, TONE.magma);
  } else if (kind === ZRANK.leader) snare(x, z, t);
  else if (kind === ZRANK.champion) judgment(x, z, t);
  else detonate(x, z, s.scale, t);
}
onFxStep((dt) => {
  for (const s of slots) {
    if (s.age >= s.life) continue;
    const t = s.age / s.life;
    burst(s, t);
    s.age += dt;
  }
});
