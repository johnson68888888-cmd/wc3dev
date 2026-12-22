// Keep the same body and camp link for spells, clear rewards and contracts.
import { FLOW_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE, zRowOf, zWake } from './zombies.ts';

export function provokeChief(i: number): void {
  const c = G.camps[Z.camp[i] - 1];
  if (!c?.chief || c.chief !== Z.id[i] || c.provoked !== undefined) return;
  c.provoked = G.time;
  if (G.finalSpawned && Z.hp[i] > 0) march(i, G.wave);
}
export function rallyChiefs(wave: number): void {
  for (const c of G.camps) {
    if (!c.chief || c.provoked === undefined || !c.left) continue;
    const i = zRowOf(c.chief, -1);
    if (i >= 0 && !Z.wave[i] && Z.state[i] !== ZSTATE.dying) march(i, wave);
  }
}
function march(i: number, wave: number) {
  zWake(i, false);
  Z.f[i] = FLOW_F;
  Z.wave[i] = wave;
  Z.tgt[i] = -1;
  Z.think[i] = 0;
  if (G.stag?.wild === Z.id[i]) G.stag.f = FLOW_F;
}
