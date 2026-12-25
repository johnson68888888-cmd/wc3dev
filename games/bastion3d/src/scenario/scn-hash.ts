// The map layer's part of the state hash: landmarks, triggers and sky, and what the match remembers of its lords.
import type { Hasher } from '@wc3dev/core';
import { G } from '../sim/game-state.ts';

function siteHash(h: Hasher): void {
  const { rim, own, prog, cd } = G.scn;
  // the seeded ones stand last in the list
  const fixed = own.length - rim.length;
  for (let k = 0; k < own.length; k++) {
    // Like terrain, untouched seeded sites need no hash contribution on fixed waves.
    if (rim.length && !own[k] && !prog[k] && !cd[k]) continue;
    const seeded = rim[k - fixed];
    if (seeded) h.num(seeded.cell).str(seeded.kind);
    else if (rim.length) h.num(k);
    h.num(own[k]).num(prog[k]).num(cd[k]);
  }
}
export function sceneHash(h: Hasher): void {
  const sc = G.scn;
  if (sc.mercenaries) h.str('mercenaries');
  if (sc.emperorFell) h.str('emperor').num(sc.emperorFell);
  siteHash(h);
  sc.routed.forEach((f, k) => {
    if (f) h.num(k);
  });
  for (const [id, v] of Object.entries(sc.won)) h.str(id).num(v);
  for (const f of sc.fired) h.num(f ? 1 : 0);
  h.num(sc.zones).num(sc.surge).num(sc.wx).num(sc.stormT);
}
