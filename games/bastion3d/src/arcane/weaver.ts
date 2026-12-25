// The weaver of time: her two mirror images, the shapes of other archmages she calls, and the friends she brings home
// through the rift. Images and shapes are new bodies with an end; whoever is brought home is himself, only elsewhere.
import { ARCHMAGES, ECHO, type MageId } from '../data/arcane.ts';
import { restore } from '../units/foes.ts';
import { relocate } from '../units/relocate.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { blockedAt } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS, LANDS, MAGE_ACTS, WANTS } from './acts.ts';
import { shoot, towards } from './flight.ts';
import { Mage } from './mage.ts';
import { ownShield } from './marks.ts';
import { fallsDue, REALM, sign } from './realm.ts';
import { MAGES, mageBy } from './roster.ts';

/** Shields given to soldiers of the match, by id. */
export const SHELTER = new Map<number, { left: number; until: number }>();
/** What a shelter leaves of a wound to the soldier at (x, z). */
export function sheltered(x: number, z: number, dmg: number): number {
  if (!SHELTER.size) return dmg;
  const s = SOL.find((o) => o.alive && o.x === x && o.z === z);
  const own = s && SHELTER.get(s.id);
  if (!own || own.until <= REALM.time) return dmg;
  const held = Math.min(own.left, dmg);
  own.left -= held;
  return dmg - held;
}
export const ghostsOf = (who: number): Mage[] => MAGES.filter((m) => m.ghost?.of === who && !m.down);

function conjure(m: Mage, id: MageId, [x, , z]: readonly number[], share: number, lasts: number): void {
  if (ghostsOf(m.who).length >= ECHO.most) return;
  const g = new Mage(id, x, z, m.yaw, m.f);
  g.ghost = { of: m.who, share, from: REALM.time, until: REALM.time + lasts };
  g.hp = g.whole * 0.5;
  g.might = m.might;
  g.mark = m.mark;
  MAGES.push(g);
}
/** Images fade when their time is up, or with her. */
export function fadeGhosts(): void {
  for (let k = MAGES.length - 1; k >= 0; k--) {
    const g = MAGES[k];
    if (!g.ghost) continue;
    const maker = mageBy(g.ghost.of);
    if (g.ghost.until > REALM.time && maker && !maker.down && !g.down) continue;
    sign('fade', g.x, groundY(g.x, g.z), g.z, g.yaw, g.kin.tall);
    MAGES.splice(k, 1);
  }
}
/** Two of the other four, never the same twice running, by the number of the cast. */
export function calledBy(cast: number): [MageId, MageId] {
  const others = ARCHMAGES.filter((id) => id !== 'E05R');
  const a = cast % 4;
  return [others[a], others[(a + 1 + (Math.floor(cast / 4) % 3)) % 4]];
}

interface Friend {
  readonly mage?: Mage;
  readonly man?: Soldier;
  readonly x: number;
  readonly z: number;
  readonly r: number;
  readonly share: number;
}
/** Share of life under which a friend in a match is fetched. */
const HURT = 0.5;
/** Friends on their feet who can be moved: no image, no building, nobody already at her side. */
function strays(m: Mage): Friend[] {
  const far = (x: number, z: number) => {
    const d = Math.hypot(x - m.x, z - m.z);
    return d > 7 && d < ECHO.recall;
  };
  // in a match nobody is taken from his post unless he is badly hurt
  const due = (hp: number, whole: number) => !m.key || hp < whole * HURT;
  const own = MAGES.filter(
    (o) =>
      o !== m && o.f === m.f && !(o.down || o.ghost || o.sealed || o.asleep) && far(o.x, o.z) && due(o.hp, o.whole),
  );
  const men = SOL.filter((s) => s.alive && s.f === m.f && !s.def.guest && far(s.x, s.z) && due(s.hp, s.def.hp));
  return [
    ...own.map((o): Friend => ({ mage: o, x: o.x, z: o.z, r: o.kin.body, share: o.hp / o.whole })),
    ...men.map((s): Friend => ({ man: s, x: s.x, z: s.z, r: 0.4, share: s.hp / s.def.hp })),
  ]
    .sort((a, b) => a.share - b.share)
    .slice(0, 14);
}
/** A free spot for a body `r` wide near her: on open ground and clear of `taken`. */
export function berth(
  m: Mage,
  r: number,
  taken: readonly { x: number; z: number; r: number }[],
): [number, number] | undefined {
  for (let ring = 0; ring < 4; ring++) {
    const out = m.kin.body + 2 + ring * 1.6;
    for (let k = 0; k < 14; k++) {
      const turn = m.yaw + (k % 2 ? 1 : -1) * (Math.ceil(k / 2) / 14) * Math.PI * 2;
      const [x, z] = [m.x + Math.sin(turn) * out, m.z + Math.cos(turn) * out];
      if (blockedAt(x, z)) continue;
      if (taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r + 0.25)) return [x, z];
    }
  }
  return undefined;
}
function bringHome(m: Mage): void {
  const all = strays(m);
  const keep = new Set<unknown>(all.map((q) => q.mage ?? q.man));
  const taken = [
    ...MAGES.filter((o) => !o.down && !keep.has(o)).map((o) => ({ x: o.x, z: o.z, r: o.kin.body })),
    ...SOL.filter((s) => s.alive && !s.def.guest && !keep.has(s)).map((s) => ({ x: s.x, z: s.z, r: 0.4 })),
  ];
  for (const q of all) {
    const at = berth(m, q.r, taken);
    taken.push(at ? { x: at[0], z: at[1], r: q.r } : q);
    if (!at) continue;
    const [x, z] = at;
    sign('homecome', x, groundY(x, z), z, m.yaw, q.r * 4 + 0.6, [q.x, groundY(q.x, q.z), q.z]);
    if (q.mage) {
      q.mage.place(x, z);
      if (q.mage.key) REALM.healed += restore(q.mage.key, q.mage.whole * ECHO.heal);
      else q.mage.heal(q.mage.whole * ECHO.heal);
      q.mage.shield = ownShield(q.mage.whole);
      q.mage.shieldEnds = REALM.time + 6;
    } else if (q.man) {
      const s = q.man;
      relocate(-s.id, x, z);
      const got = Math.min(s.def.hp * ECHO.heal, s.def.hp - s.hp);
      s.hp += got;
      REALM.healed += got;
      SHELTER.set(s.id, { left: ownShield(s.def.hp), until: REALM.time + 6 });
    }
  }
}
/** Three real casts, and the fourth is made once more by a phantom, which counts for nothing. */
function ring(m: Mage): void {
  if (m.ghost || m.casts++ < ECHO.every) return;
  m.casts = 0;
  sign('phantom', m.x, groundY(m.x, m.z), m.z, m.yaw, 1);
  for (const wait of [0.45, 0.65, 0.85])
    fallsDue(wait, 'echo', m.by, m.cast, m.x, m.z, { yaw: m.yaw, dmg: m.dmg, keys: [m.mark] });
}

Object.assign(MAGE_ACTS, {
  'E05R.Attack'(m) {
    for (const side of [-1, 1])
      shoot('thread', m, m.spot(1, 2.1, side * 0.5), towards(m.mark, m.aim), {
        speed: 25,
        dmg: m.dmg * 0.6,
        mark: m.mark,
        bend: side * 2.4,
        arc: 0.5,
      });
  },
  'E05R.Mirror'(m) {
    ring(m);
    sign('masks', m.x, groundY(m.x, m.z), m.z, m.yaw, 1);
    for (const side of [-1, 1]) conjure(m, 'E05R', m.spot(0.4, 0, side * 2.6), ECHO.share, ECHO.clones);
  },
  'E05R.Call'(m, k) {
    const at = [-1, 1].map((side) => m.spot(3.2, 0, side * 2.8));
    if (k === 0) {
      ring(m);
      for (const [x, y, z] of at) sign('gate', x, y, z, m.yaw, 1);
      return;
    }
    for (const [i, id] of calledBy(m.cast).entries()) conjure(m, id, at[i], 0.5, ECHO.called);
  },
  'E05R.Ultimate'(m, k) {
    if (k === 0) {
      ring(m);
      const path = strays(m).flatMap((q) => [q.x, groundY(q.x, q.z), q.z]);
      sign('rifts', m.x, groundY(m.x, m.z), m.z, m.yaw, 1, path);
      return;
    }
    sign('muster', m.x, groundY(m.x, m.z), m.z, m.yaw, 7);
    bringHome(m);
  },
} satisfies typeof MAGE_ACTS);
/** Friends far off, or badly hurt, are worth the rift. */
WANTS['E05R.Ultimate'] = (m) => {
  const all = strays(m);
  if (!all.length) return false;
  Object.assign(m.aim, { x: m.x + Math.sin(m.yaw) * 9, z: m.z + Math.cos(m.yaw) * 9 });
  return true;
};
DEEDS.echo = ({ by, cast, x, z, yaw, dmg, keys }) => {
  for (const side of [-1, 1])
    shoot(
      'thread',
      { by, cast },
      [
        x + Math.sin(yaw) - Math.cos(yaw) * side * 1.6,
        groundY(x, z) + 2.4,
        z + Math.cos(yaw) + Math.sin(yaw) * side * 1.6,
      ],
      towards(keys[0], { x: x + Math.sin(yaw) * 9, z: z + Math.cos(yaw) * 9 }),
      { speed: 25, dmg: dmg * 0.6, mark: keys[0], bend: side * 4 },
    );
};
LANDS.thread = (s, key) => {
  if (key) sign('snip', s.x, s.y, s.z, s.seed, 1);
};
