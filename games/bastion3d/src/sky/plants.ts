// What the machines of a match do with their current (grid.ts): towers take their pace and strength from research, the
// station mends machines, pylons shock whoever comes near or crosses the line between two, the overloader drives the
// towers round it, and the shield bears what would wound those beneath it. Nothing of one kind adds up.
import { bldDmg, bldRange, bldRate } from '../buildings/bld-mods.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { repairSlowed } from '../buildings/repair.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { MENDER, OVERLOAD, SHOCK, WARD } from '../data/sky-grid.ts';
import { isUnit } from '../data/sky-units.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { type Foe, firm, foesNear, slow } from '../units/foes.ts';
import { SOL } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { hit } from './blows.ts';
import { gridStep, mechOf, running, WORKS, type Works, worksOf } from './grid.ts';
import { TOWERS } from './roster.ts';
import { type By, note, WAR } from './war.ts';

const PYLON: By = { f: HUMAN, who: 0, key: 0, atk: 'magic' };
/** Most sparks one shock shows. */
const SPARKS = 8;
const near = (w: Works, x: number, z: number, r: number): boolean => Math.hypot(BLD[w.id].x - x, BLD[w.id].z - z) <= r;

function arm(): void {
  const rushed = WORKS.filter((w) => w.run && w.rush > 0);
  for (const t of TOWERS) {
    if (t.own < 0) continue;
    const b = BLD[t.own];
    const over = rushed.some((o) => near(o, b.x, b.z, OVERLOAD.r));
    t.supply = !worksOf(b)?.run ? 'off' : over ? 'over' : 'on';
    t.might = bldDmg(b) / (b.def.dmg ?? 1);
    t.far = bldRange(b) / (b.def.range ?? 1);
    t.pace = (b.def.rate ?? 1) / bldRate(b);
  }
}
/** Somebody within reach of the station has lost blood. */
export function mendable(b: Building): boolean {
  const reached = (q: { x: number; z: number }) => Math.hypot(q.x - b.x, q.z - b.z) <= MENDER.r;
  return (
    WORKS.some((w) => BLD[w.id].hp < BLD[w.id].mhp - 1 && reached(BLD[w.id])) ||
    SOL.some((s) => s.alive && isUnit(s.def.guest?.id ?? '') && s.hp < s.def.hp - 1 && reached(s))
  );
}
/** One station looks after each machine, however many reach it. */
function mendAll(dt: number): void {
  const stations = running('P03');
  if (!stations.length) return;
  const reached = (x: number, z: number) => stations.some((w) => near(w, x, z, MENDER.r));
  const share = (slowed: boolean) => MENDER.heal * dt * (slowed ? MENDER.hurt : 1);
  for (const w of WORKS) {
    const b = BLD[w.id];
    if (b.hp < b.mhp && reached(b.x, b.z)) b.hp = Math.min(b.mhp, b.hp + b.mhp * share(repairSlowed(b)));
  }
  for (const s of SOL) {
    if (!s.alive || s.f !== HUMAN || s.hp >= s.def.hp || !isUnit(s.def.guest?.id ?? '') || !reached(s.x, s.z)) continue;
    s.hp = Math.min(s.def.hp, s.hp + s.def.hp * share(G.time - s.hitT < BLD_RULES.repairHitT));
  }
}

/** Pairs of running pylons near enough to hold a line between them. */
export function gridLines(): [Building, Building][] {
  const posts = running('P05').map((w) => BLD[w.id]);
  const out: [Building, Building][] = [];
  for (const [k, a] of posts.entries())
    for (const b of posts.slice(k + 1)) if (Math.hypot(a.x - b.x, a.z - b.z) <= SHOCK.line) out.push([a, b]);
  return out;
}
/** Everybody on the line from `a` to `b`. */
function onLine(a: Building, b: Building): Foe[] {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const long = Math.hypot(dx, dz) || 1;
  const [ux, uz] = [dx / long, dz / long];
  return foesNear(HUMAN, a.x + dx / 2, a.z + dz / 2, long / 2).filter((q) => {
    const u = (q.x - a.x) * ux + (q.z - a.z) * uz;
    return u >= 0 && u <= long && Math.abs((q.x - a.x) * uz - (q.z - a.z) * ux) <= SHOCK.wide + q.r;
  });
}
/** Nobody is shocked twice in one beat. */
function shock(was: number): void {
  if (Math.floor(WAR.time / SHOCK.tick) === Math.floor(was / SHOCK.tick)) return;
  const posts = running('P05').map((w) => BLD[w.id]);
  const struck = new Map<number, readonly [Foe, Building]>();
  const take = (all: readonly Foe[], from: Building) => {
    for (const q of all) if (!struck.has(q.key)) struck.set(q.key, [q, from]);
  };
  for (const b of posts) take(foesNear(HUMAN, b.x, b.z, SHOCK.r), b);
  for (const [a, b] of gridLines()) take(onLine(a, b), a);
  let shown = 0;
  for (const [key, [q, b]] of struck) {
    const y = groundY(q.x, q.z) + q.y;
    if (shown++ < SPARKS) note('shock', q.x, y, q.z, 0, 1, [b.x, groundY(b.x, b.z) + 5.9, b.z, q.x, y, q.z]);
    if (!firm(key)) slow(key, SHOCK.slowed, SHOCK.pace);
    hit(PYLON, key, SHOCK.dmg);
  }
}

const closed = (w: Works): boolean => w.run && w.gone <= 0 && w.rose > 0.9;
function wards(dt: number): void {
  for (const w of WORKS) if (mechOf(w).id === 'P06') wardStep(w, dt);
}
function wardStep(w: Works, dt: number): void {
  w.calm += dt;
  if (w.gone > 0) {
    w.rose = 0;
    if (w.run) w.gone -= dt;
    if (w.gone <= 0) Object.assign(w, { left: WARD.bears, gone: 0 });
    return;
  }
  w.rose = Math.min(1, Math.max(0, w.rose + (w.run ? dt : -dt) / WARD.close));
  if (w.run && w.calm >= WARD.calm) w.left = Math.min(WARD.bears, w.left + WARD.bears * WARD.mend * dt);
}
/** What the shield over (x, z) lets through of `dmg`; the first that can takes the blow alone. */
export function wardTake(f: number, x: number, z: number, dmg: number): number {
  if (dmg <= 0) return dmg;
  for (const w of WORKS) {
    if (mechOf(w).id !== 'P06') break; // shields stand first
    if (!closed(w) || !isAlly(HUMAN, f) || !near(w, x, z, WARD.r)) continue;
    const b = BLD[w.id];
    const taken = Math.min(w.left, dmg);
    const at = [b.x, groundY(b.x, b.z), b.z] as const;
    if (w.calm > 0.12) note('dent', x, groundY(x, z) + 1, z, 0, 1, at);
    w.left -= taken;
    w.calm = 0;
    if (w.left <= 0) {
      w.gone = WARD.down;
      note('burst', x, at[1] + 2, z, 0, WARD.r, at);
    }
    return dmg - taken;
  }
  return dmg;
}
function rush(dt: number): void {
  for (const w of WORKS) {
    if (w.cool > 0) w.cool = Math.max(0, w.cool - dt);
    if (w.rush > 0) w.rush = Math.max(0, w.rush - dt);
  }
}
/** `was`: the war's clock before this step. */
export function plantsStep(dt: number, was: number): void {
  gridStep(dt);
  if (!WORKS.length) return;
  rush(dt);
  arm();
  mendAll(dt);
  shock(was);
  wards(dt);
}
