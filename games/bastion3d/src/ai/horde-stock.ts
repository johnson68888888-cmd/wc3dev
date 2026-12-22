// Industrial surplus is spent after the current research or incubation order.
import { BLD } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { STORAGE as S } from '../data/storage.ts';
import { G, wallet } from '../sim/game-state.ts';
import { fullness } from '../sim/storage.ts';
import { canPay } from '../sim/wallet.ts';
import { constructColony } from './horde-layout.ts';
import { HORDE_F as H } from './horde-state.ts';

const goods = ['essence', 'bone', 'soul'] as const;
const works = ['R01', 'R02', 'R03'] as const;
export function colonySurplus(): boolean {
  return fullness(H, 'essence') >= S.invest && fullness(H, 'bone') >= S.crisis;
}
export function investColony(): void {
  const h = G.factions[H].horde;
  if (!h?.industry.tech.length || G.factions[H].mem.thinks % S.pulse) return;
  const ratios = goods.map((k) => fullness(H, k));
  const low = Math.min(...ratios);
  const high = Math.max(...ratios);
  const stores = BLD.filter((b) => b.alive && b.f === H && b.def.key === 'R04');
  if (stores.some((b) => !b.done) || wallet(H).essence < I.reserve) return;
  const key = works[ratios.indexOf(low)];
  if (low < S.crisis && high >= S.low && canPay(H, BDEF[key])) {
    const count = BLD.filter((b) => b.alive && b.f === H && b.def.key === key).length;
    if (count === 1 && constructColony(key, true)) return;
  }
  if (wallet(H).essence < I.reserve * 2 || high < S.expand || stores.length >= S.stores || !canPay(H, BDEF.R04)) return;
  if (high >= S.full || low >= S.low) constructColony('R04', true);
}
