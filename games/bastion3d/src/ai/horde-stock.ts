// Reserve the next unpaid research, temple, incubation and escorts against a minute of reliable production.
import { BLD } from '../buildings/buildings.ts';
import { BDEF, type Cost } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { BRANCHES, DISCIPLINES, HORDE_REFINE, INDUSTRY as I, REFINE_PRICE } from '../data/horde-industry.ts';
import { FACTORIES } from '../data/horde-sites.ts';
import { TECH_KEYS } from '../data/research.ts';
import { STORAGE as S } from '../data/storage.ts';
import { G, wallet } from '../sim/game-state.ts';
import { fullness } from '../sim/storage.ts';
import { canPay } from '../sim/wallet.ts';
import type { Horde } from './faction-state.ts';
import { constructColony } from './horde-layout.ts';
import { rebirthCost, worksAt } from './horde-orders.ts';
import { HORDE_F as H, hordeTier } from './horde-state.ts';
import { issue } from './issue.ts';
import { worthTrading } from './trade.ts';

const goods = ['essence', 'bone', 'soul'] as const;
const works = ['R01', 'R02', 'R03'] as const;
export function colonySurplus(): boolean {
  const flesh = fullness(H, 'essence');
  return (
    (flesh >= S.invest && fullness(H, 'bone') >= S.crisis) ||
    (flesh >= I.spare && (fullness(H, 'bone') >= S.expand || fullness(H, 'soul') >= S.expand))
  );
}
const standingKeys = (): Set<string> => new Set(BLD.filter((b) => b.alive && b.f === H).map((b) => b.def.key));
function forecast(h: Horde, standing: Set<string>): number[] {
  const r = h.industry;
  const route = BRANCHES[r.route];
  const need = [I.reserve, 0, 0];
  function add(cost: Cost, n = 1) {
    for (const [j, k] of goods.entries()) need[j] += (cost[k] ?? 0) * n;
  }
  const queued = (key: string) => r.jobs.some((o) => o.product === key);
  if (!r.live[r.route] && !queued(route.temple) && r.until[r.route] <= G.time + I.outlook) {
    if (!r.tech.includes(route.rite) && !queued(route.rite)) {
      add(DISCIPLINES[route.rite].cost);
      if (!standing.has(route.support)) add(BDEF[route.support]);
    }
    if (!standing.has(route.temple)) add(BDEF[route.temple]);
    add(FACTORIES[route.temple].price, rebirthCost(h, route.temple));
  }
  add(FACTORIES[standing.has(route.escort) ? route.escort : route.opening].price, I.escortOrders);
  return need;
}
export function industryShortfall(h: Horde): (typeof works)[number] | undefined {
  const count = [0, 0, 0];
  const standing = new Set<string>();
  for (const b of BLD) {
    if (!b.alive || b.f !== H) continue;
    standing.add(b.def.key);
    const j = (works as readonly string[]).indexOf(b.def.key);
    if (j < 0) continue;
    if (!b.done) return;
    count[j]++;
  }
  return shortfall(count, forecast(h, standing));
}
function shortfall(count: number[], need: number[]): (typeof works)[number] | undefined {
  const ticks = ((I.outlook / ECO_TICK) * I.rate[hordeTier()]) / 100;
  let best = 0;
  let key: (typeof works)[number] | undefined;
  for (const [j, k] of goods.entries()) {
    if (!count[j]) return works[j];
    if (count[j] >= I.worksLimit[j] || fullness(H, k) >= S.invest) continue;
    const deficit = need[j] - wallet(H)[k] - G.income[H][k] * ticks;
    const gain = deficit / (I.yield[j] * ticks);
    if (gain > best) {
      best = gain;
      key = works[j];
    }
  }
  return key;
}
export function investColony(h: Horde): void {
  if (!h.industry.tech.length || G.factions[H].mem.thinks % S.pulse) return;
  const key = industryShortfall(h);
  if (key && canPay(H, BDEF[key])) {
    const rebuild = !BLD.some((b) => b.f === H && b.alive && b.def.key === key);
    const budget = wallet(H).essence - (BDEF[key].essence ?? 0);
    // Slow economies secure their first support factory before funding duplicate works.
    const reserve =
      I.rate[hordeTier()] < 100 && !h.industry.tech.includes(BRANCHES[h.industry.route].rite)
        ? I.campaignReserve[hordeTier()]
        : I.stock[hordeTier()];
    if ((rebuild || budget >= reserve) && constructColony(key, !rebuild)) return;
  }
  extendStores();
}
function extendStores(): void {
  if (wallet(H).essence < I.reserve * 2 || !canPay(H, BDEF.R04)) return;
  const ratios = goods.map((k) => fullness(H, k));
  const high = Math.max(...ratios);
  if (high < S.expand || (high < S.full && Math.min(...ratios) < S.low)) return;
  const stores = BLD.filter((b) => b.alive && b.f === H && b.def.key === 'R04');
  if (stores.length < S.stores && stores.every((b) => b.done)) constructColony('R04', true);
}

/** What the plan does not need goes on: one overflowing good is traded for the scarcest, then a level of the least
 *  refined track is bought, like the deputy's refine (ai/city-verbs.ts). */
export function spendSurplus(h: Horde): void {
  const ratios = goods.map((k) => fullness(H, k));
  const from = ratios.indexOf(Math.max(...ratios));
  const to = ratios.indexOf(Math.min(...ratios));
  if (worthTrading(ratios[from], ratios[to])) issue({ t: 'barter', from: goods[from], to: goods[to], f: H });
  if (!colonySurplus()) return;
  const need = forecast(h, standingKeys());
  const w = wallet(H);
  const done = h.industry.refined;
  for (const key of [...TECH_KEYS].sort((a, b) => done[a] - done[b])) {
    const rate = rebirthCost(h, key);
    if (goods.some((k, j) => w[k] < need[j] + (REFINE_PRICE[k] ?? 0) * rate)) return;
    const lab = BLD.find(
      (b) => b.f === H && b.alive && b.done && b.def.key === HORDE_REFINE[key].lab && !worksAt(b.id),
    );
    if (lab && !issue({ t: 'horde', op: 'work', f: H, site: lab.id, product: key })) return;
  }
}
