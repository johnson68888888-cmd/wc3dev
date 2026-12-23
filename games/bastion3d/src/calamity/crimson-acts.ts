// What the widow does once she is awake: every move is made with her wings, her sword or her thirst.
import { type CrimsonMove, DRINK, FANGS, HUNT, REND, THRUST } from '../data/calamity-crimson.ts';
import { VIGIL, WIDOW } from '../data/calamity-widow.ts';
import { groundY } from '../world/heights.ts';
import { after, omen } from './arena.ts';
import { flankOf, worth } from './cut-kit.ts';
import { alivePrey, dragPrey, holdPrey, mangle, type Prey, preyNear, throwPrey, tossPrey } from './prey.ts';
import { inStrip } from './strip.ts';
import type { PaleWidow } from './widow.ts';
import { vigil } from './widow-acts.ts';
import { bloodlet, callIn, drivePrey } from './widow-kit.ts';

const { sin, cos, abs, min, max, hypot } = Math;
const lane = (m: PaleWidow, half: number = THRUST.half): Prey[] =>
  preyNear(m.x, m.z, THRUST.to + 2).filter((p) => inStrip(p, m.x, m.z, m.yaw, THRUST.from, THRUST.to, half));
function thrust(m: PaleWidow, k: number): void {
  const { x, z, yaw } = m;
  if (k < 3) {
    m.own(omen('thrust', x, groundY(x, z), z, yaw, THRUST.to, m.clipOf().at?.[k]));
    for (const p of lane(m)) bloodlet(p, THRUST.share);
    return;
  }
  const list = lane(m, THRUST.half + 0.8);
  m.own(
    omen(
      'wounds',
      x,
      groundY(x, z),
      z,
      yaw,
      1,
      list.slice(0, 14).flatMap((p) => [p.x, p.z]),
    ),
  );
  callIn(m, list);
  for (const p of list) if (alivePrey(p)) mangle(p, WIDOW.dmg * THRUST.opens);
}
const heapOf = (m: PaleWidow): [number, number] => [m.x + sin(m.yaw) * REND.heap, m.z + cos(m.yaw) * REND.heap];
const winged = (m: PaleWidow): Prey[] => preyNear(m.x, m.z, REND.reach).filter((p) => abs(m.bearing(p)) < REND.fan);
function rend(m: PaleWidow, k: number): void {
  const [x, z] = heapOf(m);
  if (!k) {
    m.own(omen('clap', m.x, groundY(m.x, m.z), m.z, m.yaw, REND.reach));
    for (const p of winged(m)) bloodlet(p, REND.share);
    return;
  }
  m.own(omen('gust', x, groundY(x, z), z, m.yaw, REND.r));
  for (const p of preyNear(x, z, REND.r)) {
    drivePrey(p, x, z, 4);
    tossPrey(p, 3);
    bloodlet(p, REND.burst);
  }
}
/** The waves she drew up fall away from her line to both sides. */
function surge(m: PaleWidow): void {
  const { x, z } = m.left;
  const { yaw } = m;
  for (const p of preyNear(x + sin(yaw) * HUNT.long * 0.5, z + cos(yaw) * HUNT.long * 0.5, HUNT.long)) {
    if (!inStrip(p, x, z, yaw, 2, HUNT.long, HUNT.wide)) continue;
    const side = flankOf(p, x, z, yaw);
    throwPrey(p, -cos(yaw) * side, sin(yaw) * side, 3);
    holdPrey(p, 0.5);
    bloodlet(p, HUNT.wave);
  }
}
function hunt(m: PaleWidow, k: number): void {
  const { x, z } = m.left;
  if (!k) m.own(omen('swoop', x, groundY(x, z), z, m.yaw, HUNT.long));
  else {
    m.own(omen('surge', x, groundY(x, z), z, m.yaw, HUNT.long));
    after(m, HUNT.falls, () => surge(m));
  }
}
function drink(m: PaleWidow, k: number): void {
  if (k) {
    const list = m.drinks.filter(alivePrey);
    m.own(
      omen(
        'snap',
        m.x,
        groundY(m.x, m.z),
        m.z,
        m.yaw,
        1,
        list.flatMap((p) => [p.s?.x ?? p.x, p.s?.z ?? p.z]),
      ),
    );
    m.drinks = [];
    for (const p of list) {
      tossPrey(p, 1.6);
      bloodlet(p, DRINK.snap);
    }
    return;
  }
  m.drinks = preyNear(m.x, m.z, DRINK.reach)
    .filter((p) => p.kind !== 'wall' && abs(m.bearing(p)) < 1.2)
    .slice(0, DRINK.most);
  m.own(omen('drink', m.x, groundY(m.x, m.z), m.z, m.yaw, 1.22));
  for (let i = 0; i < DRINK.sips; i++)
    after(m, 0.12 + i * 0.29, () => {
      for (const p of m.drinks) {
        if (!alivePrey(p)) continue;
        holdPrey(p, 0.35);
        m.heal(mangle(p, WIDOW.dmg * DRINK.share) * DRINK.heals);
      }
    });
}
function banquet(m: PaleWidow, k: number): void {
  if (k) return;
  vigil(m);
  const { x, z } = m.aim;
  after(m, FANGS.bites, () => {
    omen('fangs', x, groundY(x, z), z, m.yaw, FANGS.r);
    for (const p of preyNear(x, z, FANGS.r)) {
      tossPrey(p, 3.5);
      holdPrey(p, 0.5);
      bloodlet(p, FANGS.share);
    }
  });
  after(m, FANGS.heart, () => {
    for (const p of preyNear(x, z, FANGS.wave)) {
      drivePrey(p, x, z, 4);
      bloodlet(p, FANGS.burst);
    }
  });
}
const LAND: Readonly<Record<string, (m: PaleWidow, k: number) => void>> = {
  Thrust: thrust,
  Rend: rend,
  Hunt: hunt,
  Drink: drink,
  Banquet: banquet,
  /** Her wings throw everybody back once, and hurt nobody. */
  Unfurl(m) {
    omen('unfurl', m.x, groundY(m.x, m.z), m.z, m.yaw, 1);
    for (const p of preyNear(m.x, m.z, 10)) drivePrey(p, m.x, m.z, 4);
  },
};
export const landCrimson = (m: PaleWidow, k: number): void => LAND[m.clip]?.(m, k);

/** Where she is on her way at second `t` of the clip, and who is under her. */
function skim(m: PaleWidow, was: number): void {
  const along = (t: number) => HUNT.long * min(1, max(0, (t - HUNT.from) / (HUNT.to - HUNT.from)));
  const [a, b] = [along(was), along(m.t)];
  if (b <= a) return;
  const { x, z } = m.left;
  m.x = x + sin(m.yaw) * b;
  m.z = z + cos(m.yaw) * b;
  for (const p of preyNear(m.x, m.z, 8)) {
    const [dx, dz] = [p.x - x, p.z - z];
    const far = dx * sin(m.yaw) + dz * cos(m.yaw);
    // each of them once, as she comes over him
    if (far <= a || far > b || abs(dx * cos(m.yaw) - dz * sin(m.yaw)) > HUNT.half + p.r) continue;
    tossPrey(p, 1.5);
    bloodlet(p, HUNT.share);
  }
}
export function duringCrimson(m: PaleWidow, was: number, dt: number): void {
  const { clip, t } = m;
  if (clip === 'Hunt') skim(m, was);
  else if (clip === 'Thrust' && t > 0.22 && t < 0.42) {
    const gap = hypot(m.aim.x - m.x, m.aim.z - m.z) - THRUST.leaves;
    const by = min(max(0, gap), (THRUST.runs / 0.2) * dt);
    m.x += sin(m.yaw) * by;
    m.z += cos(m.yaw) * by;
  } else if (clip === 'Rend' && t > REND.draws[0] && t < REND.draws[1]) {
    const [x, z] = heapOf(m);
    for (const p of winged(m)) dragPrey(p, x, z, 34, dt);
  } else if (clip === 'Banquet' && was < 2.5 && t >= 2.5) {
    [m.x, m.z] = [m.px, m.pz] = [m.aim.x, m.aim.z];
  }
}
export function chooseCrimson(m: PaleWidow, mark: Prey): CrimsonMove | undefined {
  if (abs(m.bearing(mark)) > 0.45) return undefined;
  const d = m.distance(mark);
  const can = (move: CrimsonMove) => m.waits(move) <= 0;
  if (can('Banquet') && d < 26 && worth(preyNear(mark.x, mark.z, VIGIL.r)) >= 8) return 'Banquet';
  if (can('Rend') && worth(winged(m)) >= 4) return 'Rend';
  if (can('Hunt') && d > 7 && d < HUNT.long * 0.7) return 'Hunt';
  if (can('Drink') && d < DRINK.reach && worth(preyNear(m.x, m.z, DRINK.reach)) >= 5) return 'Drink';
  return d < THRUST.to * 0.75 ? 'Thrust' : undefined;
}
