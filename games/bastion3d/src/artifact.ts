// The hero's artifact (its kind's, data/hero.ts HEROES): crafted at an altar from legend essence and gold. No DOM.
import { BLD, type Building } from './buildings.ts';
import { MORNINGSTAR } from './data/artifact.ts';
import { LOOT_SRC } from './data/loot.ts';
import { E, EV } from './events.ts';
import { G, heroKindDef } from './game-state.ts';
import { rollArtifact } from './gear.ts';
import { heroRefresh, heroUnit } from './hero.ts';
import { artOn } from './legend.ts';
import { lootLevel } from './loot.ts';
import { SR } from './sim-rng.ts';

/** A finished altar within reach of (x, z). */
export function nearAltar(x: number, z: number): Building | undefined {
  const near = (b: Building): boolean =>
    Math.max(Math.abs(x - b.x), Math.abs(z - b.z)) <= b.def.w / 2 + MORNINGSTAR.altarR;
  return BLD.find((b) => b.alive && b.done && b.def.key === 'altar' && near(b));
}

/** Why the hero can't craft its artifact now, or ''. */
export function craftCheck(): string {
  const s = heroUnit();
  const M = heroKindDef().artifact;
  if (!M) return '这位英雄没有神器';
  if (!s) return '没有英雄';
  if (G.hero.level < M.heroLv) return `英雄 ${M.heroLv} 级后才能合成`;
  if (!nearAltar(s.x, s.z)) return '英雄需要在祭坛附近';
  if (artOn()) return `已经带着${M.name}`;
  if (!G.hero.items.includes(null)) return '背包已满';
  if (G.mats.essence < M.essence) return '传奇精华不足';
  return G.gold < M.gold ? '金币不足' : '';
}

/** Pays and puts the artifact, at the boss drop's item level, in the first free slot. */
export function craftApply(): void {
  const M = heroKindDef().artifact;
  if (!M) return;
  G.mats.essence -= M.essence;
  G.gold -= M.gold;
  const slot = G.hero.items.indexOf(null);
  G.hero.items[slot] = rollArtifact(M, lootLevel(LOOT_SRC.midBoss), SR.loot);
  heroRefresh();
  EV.emit(E.artMade, G.hero.x, 0, G.hero.z, 0, slot);
}
