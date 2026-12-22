// What the air does on a boss's stage. Everything here answers something the body or its prison does.
import { DRAW, RISE, SNAPS } from '../data/rise.ts';
import { dice } from '../fx/cards.ts';
import { bell, ease, tones } from './geometry.mjs';
import { matron, wyrm } from './ritual-brood.mjs';
import { ash, burst, ground, sparks } from './ritual-dust.mjs';
import { glow, halo, light, lodLevel, loop, pose, puff } from './works-air.mjs';

const both = [-1, 1];
const iron = [1.9, 0.61, 0.108];

/** Embers creep up the throne to him while he sleeps, faster as he wakes. */
function embers(t, wake, k) {
  for (let i = 0; i < (lodLevel ? 10 : 18); i++) {
    const u = loop(t * (0.28 + 0.3 * ease(wake / 3)) + dice(i, 4));
    const wide = (i % 2 ? 1 : -1) * (1 - u) * (1.3 + dice(i, 2) * 0.9);
    const x = 0.5 + 1.1 * (1 - u) + 0.2 * Math.sin(i + u * 5);
    glow(x, 0.2 + u * 4.4, wide, tones.F02, 0.05 + 0.05 * dice(i, 7), k * Math.sin(Math.PI * u) * 1.5, 1.7);
  }
}
function king(t, a) {
  const { wake, exit } = pose.clock;
  const { x, y, z } = pose.eyes;
  const lit = pose.awake ? a * ease((wake - 0.95) / 0.5) : 0;
  const flare = bell(wake, 0.95, 1.3, 1.45, 2.1);
  embers(t, wake, a * (1 - ease(exit / 0.8)) * (0.35 + 0.65 * ease(wake / 2)));
  if (lit > 0) {
    if (exit < RISE.F02.exit)
      for (const s of both) glow(x + 0.03, y, z + s * 0.075, tones.F02, 0.11, lit * (1.7 + flare * 2));
    halo(x + 0.05, y, z, tones.F02, 0.8 + 0.6 * flare, lit * (0.2 + 0.6 * flare));
    light(x + 0.5, y, z, tones.F02, lit * (1.2 + 3 * flare), 4);
  }
  drawn(exit);
}
/** Fire runs up the haft under his hand; the ground bursts as the mace leaves it. */
function drawn(exit) {
  const [x, z] = [2.3, 2.1];
  const lit = exit - DRAW.grab;
  if (lit > 0 && exit < DRAW.pull + 0.1)
    for (let i = 0; i < 16; i++) {
      const u = i / 15;
      glow(x, 0.1 + 5.2 * u, z, tones.F02, 0.3, 2.6 * ease((lit * 4 - u) / 0.2), 1.6);
    }
  const r = exit - DRAW.pull;
  sparks(x, 0.3, z, r, 30, 6.5, tones.F02);
  halo(x, 0.3, z, tones.F02, 1.5, bell(r, 0, 0.02, 0.04, 0.16) * 0.7);
}

/** Iron screams where a chain parts. */
function parted({ rope, side }, wake) {
  const r = wake - SNAPS[side];
  if (r <= 0 || r > 0.9 || rope.cut < 0) return;
  const { x, y, z } = rope.at[rope.cut];
  sparks(x, y, z, r, 18, 5, iron);
  halo(x, y, z, iron, 1.7, bell(r, 0, 0.02, 0.05, 0.25) * 1.8);
}
/** Years of filth shaken off the roof. */
function filth(r) {
  if (r <= 0 || r >= 1.2) return;
  for (let i = 0; i < 14; i++)
    puff((dice(i, 2) - 0.5) * 4.4, 4.8 - r * (1 + 2 * dice(i, 5)), (dice(i, 7) - 0.5) * 4.4, ash, 0.6 + r, i, r / 1.2);
}
function gaoler(t) {
  const { wake, exit, ropes } = pose.clock;
  if (exit < 0) for (const k of ropes) parted(k, wake);
  filth(exit < 0 ? wake - SNAPS.roof : exit - SNAPS.throw);
  const gate = exit - SNAPS.gate;
  halo(2.8, 2.4, 0, iron, 3.4, bell(gate, 0, 0.02, 0.05, 0.22));
  for (const s of both) {
    sparks(2.7, 2.4, s * 1, gate, 26, 7, iron);
    burst(4.9, s * 4.8, gate - 0.62, 0.35);
  }
  if (!pose.awake || exit >= 0) return;
  // a sick light on him, breath between the bars
  light(0.9, 3.6, 0.4, tones.F08, 1.1 * pose.raise, 5);
  const u = loop(t / 1.3);
  for (let i = 0; i < 4; i++) puff(2 + u * 1.3, 2.4 + 0.2 * i * u, (dice(i, 3) - 0.5) * u, ash, 0.25 + 0.5 * u, i, u);
}

const runs = { F02: king, F04: matron, F06: wyrm, F08: gaoler };
export function air(t, a) {
  ground(t);
  runs[pose.id](t, a);
}
