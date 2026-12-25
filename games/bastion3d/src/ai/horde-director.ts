// Strategic choices use observations only. The command table rechecks funds and prerequisites on execution.

import { BLD, type Building } from '../buildings/buildings.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { BRANCHES, DISCIPLINES, type Discipline, INDUSTRY as I } from '../data/horde-industry.ts';
import { FACTORIES, type FactoryKey, factoryKey } from '../data/horde-sites.ts';
import { hostType } from '../data/legion.ts';
import { STORAGE as S } from '../data/storage.ts';
import { isEnemy } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { fullness } from '../sim/storage.ts';
import { canPay } from '../sim/wallet.ts';
import { SOL } from '../units/units.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';
import type { Product } from './horde-industry-state.ts';
import { constructColony } from './horde-layout.ts';
import { missionOrders } from './horde-missions.ts';
import { worksAt } from './horde-orders.ts';
import { fortifyNest, reserveCourt } from './horde-rampart.ts';
import { hordeSees } from './horde-sense.ts';
import { HORDE_F as H, hordeTier } from './horde-state.ts';
import { colonySurplus, investColony, spendSurplus } from './horde-stock.ts';
import { issue } from './issue.ts';

const site = (key: BuildingKey) => BLD.find((b) => b.f === H && b.alive && b.def.key === key);
function threats(h: Horde) {
  const r = h.industry;
  const s = r.scores;
  s[0] = s[3] = 0;
  s[1] *= I.memory;
  s[2] *= I.memory;
  for (const b of r.reports) {
    if (b.fire) s[0] += I.guns;
    if (b.wall) s[3] += I.wall;
  }
  mobileThreats(s);
  for (let i = 0; i < s.length; i++) s[i] = Math.round(s[i] * 100) / 100;
}
function mobileThreats(s: number[]) {
  const clusters: { x: number; z: number; n: number }[] = [];
  for (const u of SOL) {
    if (!u.alive || u.dying || !isEnemy(H, u.f) || !hordeSees(u.x, u.z)) continue;
    if (u.def.hero) {
      if (G.hero.st.windwalk <= 0) s[1] = I.hero + Math.min(G.hero.level, I.hero);
      continue;
    }
    const group = clusters.find((p) => Math.hypot(p.x - u.x, p.z - u.z) < I.density);
    if (group) s[2] = Math.max(s[2], (++group.n - 3) * I.mass);
    else if (clusters.length < I.slots) clusters.push({ x: u.x, z: u.z, n: 1 });
  }
}
function choose(h: Horde) {
  threats(h);
  const r = h.industry;
  const s = r.scores;
  const committed = BRANCHES.find(
    (p, k) =>
      !r.live[k] &&
      r.until[k] <= G.time &&
      !r.jobs.some((o) => o.product === p.temple) &&
      (r.jobs.some((o) => o.product === p.rite) || (r.tech.includes(p.rite) && !r.dead[k])),
  );
  if (committed) {
    r.route = BRANCHES.indexOf(committed);
    return committed;
  }
  let best = Number.NEGATIVE_INFINITY;
  let j = r.route;
  for (let k = 0; k < BRANCHES.length; k++) {
    if (r.live[k] || r.until[k] > G.time || r.jobs.some((o) => o.product === BRANCHES[k].temple)) continue;
    const v = s[k] + (r.route === k && G.time < r.lock ? I.pivot : 0) + (r.tech.includes(BRANCHES[k].base) ? 1 : 0);
    if (v > best) {
      best = v;
      j = k;
    }
  }
  if (j !== r.route) {
    r.route = j;
    r.lock = G.time + I.commit;
  }
  return BRANCHES[j];
}
function start(b: Building | undefined, product: Product) {
  if (!b?.done || worksAt(b.id)) return false;
  return issue({ t: 'horde', op: 'work', f: H, site: b.id, product }) === '';
}
function study(h: Horde, key: Discipline) {
  const d = DISCIPLINES[key];
  const b = site(d.lab);
  if (!b) return build(h, d.lab);
  h.industry.selected = key;
  return start(b, key);
}
function build(h: Horde, k: BuildingKey) {
  h.industry.selected = k;
  return canPay(H, BDEF[k]) && constructColony(k);
}
function develop(h: Horde, route: (typeof BRANCHES)[number]) {
  const r = h.industry;
  for (const key of ['R01', 'R02', route.opening, 'R03'] as const) if (!site(key)) return build(h, key);
  if (G.rules.endless && G.wave >= G.rules.waves && !site('T03')) return build(h, 'T03');
  if (r.live.some(Boolean) && !site('R04')) return build(h, 'R04');
  if (!r.tech.includes(route.base)) return study(h, route.base);
  if (!site(route.support)) return build(h, route.support);
  if (!r.tech.includes(route.rite)) return study(h, route.rite);
  const b = site(route.temple);
  if (!b) return build(h, route.temple);
  r.selected = route.temple;
  return start(b, route.temple);
}
function strength() {
  const alive = new Map<number, number>();
  let total = 0;
  for (const id in G.cohorts) {
    const i = zRowOf(+id, -1);
    // elders of the camps and the night waves take no place in the colony's ranks
    if (i < 0 || Z.state[i] === ZSTATE.dying || !hostType(Z.host[i])?.site) continue;
    total++;
    alive.set(Z.host[i], (alive.get(Z.host[i]) ?? 0) + 1);
  }
  return { alive, total };
}
const cohortLimit = () => I.soldiers[hordeTier()] + (colonySurplus() ? S.hordeFighters[hordeTier()] : 0);
function reinforce(h: Horde, route: (typeof BRANCHES)[number]) {
  const r = h.industry;

  if (G.time < r.nextTraining || !site('R01')?.done || !site('R02')?.done) return;
  const factories: FactoryKey[] = [
    route.escort,
    route.support,
    route.opening,
    'S01',
    'S03',
    'S05',
    'B01',
    'B02',
    'B03',
    'B04',
    'B05',
    'B06',
    'E01',
    'E03',
    'E05',
  ];

  const { alive, total } = strength();
  if (total + r.jobs.filter((o) => factoryKey(o.product)).length >= cohortLimit()) return;
  const nursing = r.jobs.find((o) => o.product.startsWith('F'));
  const plan = BRANCHES.find((p) => p.temple === nursing?.product);
  if (plan) factories.unshift(plan.escort, plan.support, plan.opening);
  const keep = nursing
    ? I.stock[hordeTier()]
    : site(route.temple)
      ? I.reserve * 4
      : r.tech.length
        ? I.campaignReserve[hordeTier()]
        : I.reserve;
  const empty = total === 0 && !r.jobs.some((o) => factoryKey(o.product));
  if (fillVacancy(factories, alive, empty && !site(route.temple) ? I.reserve : keep))
    r.nextTraining = G.time + I.trainGap[hordeTier()];
}
function surplusWeight(key: FactoryKey, bone: boolean, soul: boolean): number {
  const cost = FACTORIES[key].price;
  const value = (bone ? (cost.bone ?? 0) : 0) + (soul ? (cost.soul ?? 0) : 0);
  return value / (value + 1);
}
function fillVacancy(factories: FactoryKey[], alive: Map<number, number>, keep: number) {
  const w = wallet(H);
  let candidate: Building | undefined;
  let least = Number.POSITIVE_INFINITY;
  const bone = fullness(H, 'bone') >= S.expand;
  const soul = fullness(H, 'soul') >= S.expand;
  for (const k of factories) {
    const b = site(k);
    if (!b?.done || !b.host || worksAt(b.id)) continue;
    const cost = FACTORIES[k].price;
    if (w.essence < keep + (cost.essence ?? 0) || !canPay(H, cost)) continue;
    // Among equally represented roles spend the material closest to overflowing first.
    const n = (alive.get(b.host) ?? 0) - surplusWeight(k, bone, soul);
    if (n < least) {
      candidate = b;
      least = n;
    }
  }
  return candidate && factoryKey(candidate.def.key) && start(candidate, candidate.def.key);
}
function diversify(h: Horde, route: (typeof BRANCHES)[number]) {
  const r = h.industry;
  if (wallet(H).essence < I.reserve * 2) return;
  const other = route.base === 'blood' ? 'armour' : 'blood';
  const options: BuildingKey[] = [
    route.escort,
    'R04',
    'R05',
    'T04',
    'D04',
    'S03',
    'S01',
    'S05',
    'B03',
    'B02',
    'B01',
    'B06',
    'B04',
    'B05',
    'E01',
    'E03',
    'E05',
    'D03',
    'D05',
    'R06',
    'T05',
  ];
  if (!r.tech.includes(other) && site('T03')?.done && study(h, other)) return;
  for (const k of options) if (!site(k) && canPay(H, BDEF[k]) && constructColony(k)) return;
}
export function directIndustry(h: Horde): void {
  if (!G.founded || G.finalSpawned || !h.full || (!site('hive') && !site('nest'))) return;
  reserveCourt(h);
  missionOrders(h);
  const route = choose(h);
  const r = h.industry;
  if (G.time >= r.nextScout && site('R02') && start(site('nest') ?? site('hive'), 'H03'))
    r.nextScout = G.time + I.interval[hordeTier()];
  const nursing = BRANCHES.find((p) => r.jobs.some((o) => o.product === p.temple));
  const acted = !nursing && develop(h, route);
  if (site('T03')?.done && wallet(H).soul < I.reserve && r.nextOffering <= G.time)
    issue({ t: 'horde', op: 'offer', f: H });
  if (!acted) investColony(h);
  spendSurplus(h);
  fortifyNest(h);
  reinforce(h, route);
  if (
    !acted &&
    (r.jobs.some((o) => o.product.startsWith('F')) || (r.live.some(Boolean) && wallet(H).essence > I.reserve * 4))
  )
    diversify(h, nursing ?? route);
  assignHands();
}
function assignHands() {
  if (wallet(H).essence > I.reserve * 2) {
    start(site('hive'), 'H01');
    start(site('R02'), 'H02');
    start(site('T04'), 'H04');
  }
}
