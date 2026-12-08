// Legendary effects in play (data/legend.ts): who carries one, chain lightning, corpse bursts, the aura heal. No DOM.
import { healable } from './curses.ts';
import { LEGEND, type LegendKey } from './data/legend.ts';
import { ZT } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { SR } from './sim-rng.ts';
import { SOL, type Soldier } from './units.ts';
import { Z, ZSTATE, zDamage, zDamageArea, zEach } from './zombies.ts';

/** The hero carries an item with legend k. A plain loop: called per shot, allocates nothing. */
export function legendOn(k: LegendKey): boolean {
  const items = G.hero.items;
  for (let s = 0; s < items.length; s++) {
    const it = items[s];
    if (typeof it === 'object' && it?.leg === k) return true;
  }
  return false;
}

// corpse bursts wait for the end of the step: a kill may land inside a zombie scan (zEach is not re-entrant)
const bursts: number[] = [];

/** Zombie i fell to the hero: the kill counts for it, and a corpse ring may make it burst. */
export function heroKill(i: number): void {
  const s = G.hero.slot >= 0 ? SOL[G.hero.slot] : undefined;
  if (s?.alive) s.kills++;
  if (legendOn('corpse') && SR.hero() < LEGEND.corpse.chance) bursts.push(Z.x[i], Z.z[i]);
}

/** Damages zombie i for the hero (skills, lightning: no armor); a kill counts for it. */
export function heroHit(i: number, dmg: number): void {
  if (zDamage(i, dmg, false, true)) heroKill(i);
}

// chain lightning scan: module-level visitor and scratch, no closure or array per shot
const T = LEGEND.thunder;
const struck = new Int32Array(T.jumps + 1);
const chain = { n: 0, best: -1, d2: 0 };
function chainVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || d2 >= chain.d2) return;
  for (let k = 0; k < chain.n; k++) if (struck[k] === i) return;
  chain.best = i;
  chain.d2 = d2;
}

/** A hero shot landed on zombie i: a thunder bow may arc lightning from it to the nearest zombies, one at a time. */
export function heroShotLanded(i: number): void {
  if (!legendOn('thunder') || SR.hero() >= T.chance) return;
  struck[0] = i;
  chain.n = 1;
  EV.emit(E.chain, Z.x[i], ZT[Z.type[i]].hitY * Z.sc[i], Z.z[i], 0);
  for (let j = 1; j <= T.jumps; j++) {
    const from = struck[j - 1] as number;
    chain.best = -1;
    chain.d2 = T.r * T.r;
    zEach(Z.x[from], Z.z[from], T.r, chainVisit);
    const k = chain.best;
    if (k < 0) return;
    struck[chain.n++] = k;
    EV.emit(E.chain, Z.x[k], ZT[Z.type[k]].hitY * Z.sc[k], Z.z[k], j);
    heroHit(k, T.dmg);
  }
}

/** Soldier s fired inside the hero's aura: a watchman's cloak heals it. */
export function auraShot(s: Soldier): void {
  if (legendOn('cloak') && healable(s)) s.hp = Math.min(s.def.hp, s.hp + LEGEND.cloak.heal);
}

/** End of a step: queued corpse bursts go off (their kills do not chain), dawn's ward runs down. */
export function legendStep(dt: number): void {
  const C = LEGEND.corpse;
  for (let k = 0; k < bursts.length; k += 2) {
    const x = bursts[k] as number;
    const z = bursts[k + 1] as number;
    zDamageArea(x, z, C.r, C.dmg);
    EV.emit(E.corpseBurst, x, 0, z, C.r);
  }
  bursts.length = 0;
  G.hero.ward = Math.max(0, G.hero.ward - dt);
}
