// What lives on the titan's body: a furnace that breathes with his steps, embers off his back, fists that glow before
// they fall, and the hill between his hands.
import { unitClip } from '../data/sky-units.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { hillFall } from './act-kit.ts';
import { on, way } from './aura-kit.ts';
import type { Fighter } from './fighter.ts';
import type { Body } from './fighter-view.ts';
import type { Tempest } from './storm.ts';
import { GREY, MOLTEN, type Place3, part } from './tones.ts';

const STACKS = [
  ['Chest', -0.95, 1.55, 0.95],
  ['Chest', -0.95, 1.55, -0.95],
] as const;
const FISTS = [
  ['HandR', 0.2, -0.55, 0],
  ['HandL', 0.2, -0.55, 0],
] as const;
const HEART = ['Chest', 0.9, 0.35, 0] as const;
/** The hill leaves the ground, is over his head, and falls, by the skill's clock. */
const HILL = { from: 0.7, over: 1.75, thrown: 2.3, size: 3.7 };

/** 0..1 how hard the furnace is blown right now. */
function draught(f: Fighter, b: Body): number {
  if (f.clip === 'Walk') {
    const { stride = 1 } = unitClip('U07', 'Walk');
    return Math.exp(-(((b.walked / stride) * 4) % 1) * 4);
  }
  const { hits } = unitClip('U07', f.clip);
  if (!hits) return 0.15 + 0.1 * Math.sin(f.t * 1.6);
  const last = hits[hits.length - 1];
  return f.t < last ? 0.3 + 0.7 * (f.t / last) : Math.exp(-(f.t - last) * 1.8);
}
function furnace(s: Tempest, f: Fighter, b: Body, blow: number): void {
  const back = [-Math.sin(f.yaw), -Math.cos(f.yaw)];
  for (const [k, a] of STACKS.entries()) {
    const p = on(b, a);
    s.glow(...p, 0.9 + 0.8 * blow, MOLTEN, 0.45 + 0.9 * blow);
    for (let i = 0; i < 3; i++) {
      // tongues that lick out of the vent, never the same twice
      const beat = dice(i + k * 5, Math.floor(s.time * 11 + i * 0.37));
      const [wx, wz] = [(dice(i, 11) - 0.5) * 0.8, (dice(i, 12) - 0.5) * 0.8];
      const long = (0.35 + 1.1 * blow) * (0.4 + 0.8 * beat);
      s.jet(...p, back[0] * 0.6 + wx, 0.75, back[1] * 0.6 + wz, long, 1.1, MOLTEN, i + k * 3, 0.3 + 0.35 * (1 - blow));
    }
    for (let i = 0; i < 4; i++) {
      const u = (s.time * 0.55 + i / 4 + k * 0.13) % 1;
      const drift = u * 2.2;
      s.fire.smoke(
        p[0] + back[0] * drift,
        p[1] + 0.5 + u * 2.6,
        p[2] + back[1] * drift,
        (0.8 + u * 2.2) * (0.8 + 0.5 * blow),
        i + k * 9,
        0.12 + u * 0.8,
      );
    }
    for (let i = 0; i < 6; i++) {
      const u = (s.time * (0.6 + 0.5 * dice(i, k)) + dice(i, 7 + k)) % 1;
      const turn = i * 2.4 + s.time;
      const r = 0.25 + u * 0.8;
      const at: Place3 = [
        p[0] + Math.cos(turn) * r + back[0] * u * 2,
        p[1] + u * 3.2,
        p[2] + Math.sin(turn) * r + back[1] * u * 2,
      ];
      s.glow(...at, 0.2, MOLTEN, 2.2 * (1 - u) * (0.5 + 0.5 * blow));
    }
  }
  s.glow(...on(b, HEART), 1.5, MOLTEN, 0.35 + 0.8 * blow);
}
/** Grit that never stops running off a body of that size. */
function shed(s: Tempest, f: Fighter, blow: number): void {
  for (let i = 0; i < 7; i++) {
    const u = (s.time * 0.8 + dice(i, 1)) % 1;
    const turn = i * 0.9 + Math.floor(s.time * 0.8 + dice(i, 1)) * 2.1;
    const [x, z] = [f.x + Math.cos(turn) * 1.7, f.z + Math.sin(turn) * 1.7];
    const g = groundY(x, z);
    const big = 0.09 * (0.6 + blow);
    s.fire.rock.push(x, g + 3.4 * (1 - u * u), z, big, big, big, turn, u * 9, u * 6, 0);
  }
}
/** The fist that is about to fall drags fire behind it. */
function fists(s: Tempest, f: Fighter, b: Body): void {
  const { hits = [1] } = unitClip('U07', f.clip);
  const last = hits[hits.length - 1];
  const hot = way(f.t, 0.1, last) * (1 - way(f.t, last + 0.1, last + 0.7));
  if (hot <= 0) return;
  const both = f.clip === 'Skill';
  const swung = f.t > last - 0.2 && f.t < last + 0.05;
  // with the hill in them the fists only glow
  if (both) for (const a of FISTS) s.glow(...on(b, a), 1.6, MOLTEN, 0.9 * hot);
  if (f.clip === 'Attack') burning(s, on(b, FISTS[0]), hot, swung, 0);
  if (f.clip === 'AttackL') burning(s, on(b, FISTS[1]), hot, swung, 7);
}
function burning(s: Tempest, p: Place3, hot: number, swung: boolean, seed: number): void {
  s.glow(...p, 1.5 + 1.3 * hot, MOLTEN, 1.3 * hot);
  for (let i = 0; i < 5; i++) {
    const [wx, wz] = [(dice(i, 2) - 0.5) * 0.7, (dice(i, 3) - 0.5) * 0.7];
    const long = (swung ? 3.8 : 1.3) * hot * (0.6 + 0.6 * dice(i, 4));
    s.jet(...p, wx, 1, wz, long, swung ? 1.6 : 0.9, MOLTEN, i + seed, 0.2);
  }
}
function hill(s: Tempest, f: Fighter, b: Body): void {
  const [, falls] = unitClip('U07', 'Skill').hits ?? [0, 2.5];
  if (f.t < HILL.from || f.t >= falls) return;
  const [r, l] = [on(b, FISTS[0]), on(b, FISTS[1])];
  const out = way(f.t, HILL.from, 1.4);
  const over = way(f.t, 1.3, HILL.over);
  const { size } = HILL;
  const fwd = 0.9 * (1 - over);
  const held: Place3 = [
    (r[0] + l[0]) / 2 + Math.sin(f.yaw) * fwd,
    (r[1] + l[1]) / 2 + size * (0.32 * over - 0.55 * (1 - out)),
    (r[2] + l[2]) / 2 + Math.cos(f.yaw) * fwd,
  ];
  // it leaves his hands and flies nearly straight
  const gone = way(f.t, HILL.thrown, falls);
  const p = part(held, hillFall(f), gone);
  const near = way(f.t, 1.6, falls);
  const quiver = 0.05 * Math.sin(s.time * 55) * (0.4 + near);
  s.relics.hill.put(
    [p[0] + quiver, p[1], p[2]],
    [0.12 * over, 1, 0.06],
    f.yaw + 0.4 * out,
    size,
    size,
    0.35 + 1.5 * near ** 2,
  );
  s.glow(p[0], p[1] - size * 0.35, p[2], 3.4, MOLTEN, 0.9 * near);
  for (let i = 0; i < 12; i++) {
    // soil and stones pour off it all the way
    const u = (s.time * 1.4 + dice(i, 5)) % 1;
    const turn = i * 2.4;
    const rad = size * 0.4 * dice(i, 6);
    const [x, z] = [p[0] + Math.cos(turn) * rad, p[2] + Math.sin(turn) * rad];
    const g = groundY(x, z);
    const top = Math.max(g, p[1] - size * 0.4);
    const y = top - (top - g) * u * u;
    s.fire.rock.push(x, y, z, 0.13, 0.11, 0.15, turn, u * 7, u * 5, 0.1);
    if (i % 2) s.dust(x, y, z, 0.7 + u, i, 0.25 + 0.6 * u, i % 4 === 1 ? GREY : undefined);
  }
  camShake(0.02 + 0.03 * near);
}
export function titanAura(s: Tempest, f: Fighter, b: Body): void {
  const blow = draught(f, b);
  furnace(s, f, b, blow);
  shed(s, f, blow);
  if (f.clip === 'Skill' || f.clip.startsWith('Attack')) fists(s, f, b);
  if (f.clip === 'Skill') hill(s, f, b);
}
