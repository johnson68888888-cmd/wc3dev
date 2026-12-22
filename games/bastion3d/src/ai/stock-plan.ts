// Invest a surplus without drawing on the hero or the commander's reserves.
import { DIRS4 } from '@wc3dev/rts/sim';
import { BLD, type Building } from '../buildings/buildings.ts';
import { CITY } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { STORAGE as S } from '../data/storage.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { fullness, stockLimit } from '../sim/storage.ts';
import { projectedStock } from './city-economy.ts';
import { build, city, counts, upgrade } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { fixedSite } from './deputy-sites.ts';
import { issue } from './issue.ts';
import { OWN, ownAffords } from './own-view.ts';
import { worthTrading } from './trade.ts';

type Site = 'warehouse' | 'tower' | 'frost' | 'barracks';
function place(key: Site, x: number, z: number) {
  const d = BDEF[key];
  return (
    ownAffords(d.gold, d.wood + CITY.wallBuffer) && fixedSite(d, x, z) && !issue({ t: 'build', key, x, z, f: HUMAN })
  );
}
function establish(turn: number) {
  const front = playerDeputy().army?.front ?? 0;
  for (let i = 0; i < CITY.sector; i++) {
    const j = turn + i;
    const [dx, dz] = DIRS4[(front + Math.floor(j / 2)) % 4];
    const flank = S.offsets[j % S.offsets.length] * (j % 2 ? 1 : -1);
    const depth = S.posts[(turn + Math.floor(i / 2)) % S.posts.length];
    if (place('warehouse', OWN.homeX + dx * depth + dz * flank, OWN.homeZ + dz * depth + dx * flank)) return true;
  }
  return build('warehouse', CITY.sector * 2);
}
function guardPost(b: Building): Site | undefined {
  const near = BLD.filter((p) => p.alive && p.f === HUMAN && Math.hypot(b.x - p.x, b.z - p.z) <= b.def.terr);
  const guns = near.filter((p) => p.def.range).length;
  const next = guns % 2 ? 'frost' : 'tower';
  if (guns < S.annexes) return next;
  if (!near.some((p) => p.def.key === 'barracks')) return 'barracks';
  // Each depot grows into a gun zone of its own while the treasury overflows.
  return guns < S.annexes + S.zone && fullness(HUMAN, 'gold') >= S.expand ? next : undefined;
}
function escort(b: Building, turn: number) {
  const key = guardPost(b);
  if (!key) return false;
  for (let i = 0; i < 4; i++) {
    const [dx, dz] = DIRS4[(turn + i) % 4];
    const r = S.offsets[0] - (turn % 3);
    if (place(key, b.x + dx * r + dz * 2, b.z + dz * r + dx * 2)) return true;
  }
  return false;
}
function pressure(k: 'wood' | 'gold') {
  const stock = fullness(HUMAN, k);
  if (stock >= S.full) return stock;
  return Math.min(projectedStock(k) / stockLimit(HUMAN, k), stock + S.expand - S.invest);
}
export function investStock(): boolean {
  const d = playerDeputy();
  if (!d.army || G.wave < 3 || G.factions[HUMAN].mem.thinks % S.pulse) return false;
  const gold = pressure('gold');
  const wood = pressure('wood');
  const turn = Math.floor(G.factions[HUMAN].mem.thinks / S.pulse);
  const high = Math.max(gold, wood);
  const low = Math.min(gold, wood);
  if (counts.warehouse && high >= S.low && low >= S.crisis && guard(turn)) return true;
  if (high < S.invest) return false;
  if (low < S.crisis) return wood < gold && upgrade('saw', true);
  if (high >= S.expand && counts.warehouse < S.stores && extend(turn, high, low)) return true;
  return upgrade('tower');
}
function guard(turn: number) {
  for (const b of BLD) {
    if (b.alive && b.done && b.ai && b.def.key === 'warehouse' && b.f === HUMAN && escort(b, turn)) return true;
  }
  return false;
}
function extend(turn: number, high: number, low: number) {
  if (counts.warehouse && BLD.some((b) => b.alive && !b.done && b.f === HUMAN && b.def.key === 'warehouse'))
    return false;
  if (city.attacked && high < S.full) return false;
  if (low < S.low && high < S.full) return false;
  return ownAffords(BDEF.warehouse.gold, BDEF.warehouse.wood + CITY.wallBuffer) && establish(turn);
}

/** Trades a good the store is filling up with for the one that holds the city back, on top of the think's own work.
 *  Homes waiting for timber may dip deeper into the gold. */
export function balanceStock(homeless: boolean): void {
  const gold = fullness(HUMAN, 'gold');
  const wood = fullness(HUMAN, 'wood');
  if (worthTrading(gold, wood) || (homeless && gold >= S.low && wood < S.crisis))
    issue({ t: 'barter', from: 'gold', to: 'wood', f: HUMAN });
  else if (worthTrading(wood, gold)) issue({ t: 'barter', from: 'wood', to: 'gold', f: HUMAN });
}
