// Optional recruitment after a real capture or victory. Spend only funds released by the commander.

import { BLD } from '../buildings/buildings.ts';
import { contracts } from '../buildings/contracts.ts';
import { pactLimit, trainCheck } from '../buildings/train.ts';
import { CITY } from '../data/ai.ts';
import { ARCANE_LORD } from '../data/arcane-wild.ts';
import { BDEF, type Cost } from '../data/buildings.ts';
import { CALDERA } from '../data/caldera.ts';
import { EMPRESS } from '../data/court-wild.ts';
import { isHire, WARDENS } from '../data/frontier.ts';
import { STAG } from '../data/lords.ts';
import { HIRE_PLAN } from '../data/recon.ts';
import { SKY_EMPEROR } from '../data/sky-wild.ts';
import { UDEF, type UnitKey } from '../data/units.ts';
import type { Cmd } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { city, counts } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { available } from './deputy-recruit.ts';
import { fixedSite } from './deputy-sites.ts';
import { issue } from './issue.ts';
import { OWN } from './own-view.ts';

// Contracts may share the two ordinary purses. Never spend the hero share or the player's reserve.
function combined() {
  const a = playerDeputy().army;
  return { gold: OWN.gold + (a?.recruit.gold ?? 0), wood: OWN.wood + (a?.recruit.wood ?? 0) };
}
function afford(d: Cost, buffer = 0) {
  const funds = combined();
  return funds.gold >= d.gold && funds.wood >= d.wood + buffer;
}
function pay(cmd: Cmd) {
  const a = playerDeputy().army;
  const funds = combined();
  if (!a || issue(cmd, funds)) return false;
  for (const k of ['gold', 'wood'] as const) {
    const spent = combined()[k] - funds[k];
    const city = Math.min(spent, a.city[k]);
    a.city[k] -= city;
    a.recruit[k] -= spent - city;
  }
  return true;
}
type Hall = 'mercenaryCamp' | 'lordAltar';
// These halls need a large, clear door. Try opposite corners in turn and keep the main roads free.
function found(key: Hall): boolean {
  const def = BDEF[key];
  if ((city.wave && !city.attacked && key !== 'mercenaryCamp') || !afford(def, CITY.wallBuffer)) return false;
  const phase = playerDeputy().army?.thinks ?? playerDeputy().cursor;
  const rings = HIRE_PLAN.hallRings;
  if (key === 'mercenaryCamp' && (findLot(key, rings[1], CITY.gap + 1) || findLot(key, rings[0], CITY.gap + 1)))
    return true;
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = rings[(phase + attempt) % rings.length];
    const flank = (Math.floor(phase / rings.length) % (r - CITY.gap)) + CITY.gap + 1;
    if (findLot(key, r, flank)) return true;
  }
  return false;
}
function findLot(key: Hall, r: number, flank: number) {
  for (const [dx, dz] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ]) {
    for (const u of [r, flank]) {
      const x = OWN.homeX + dx * u;
      const z = OWN.homeZ + dz * (r + flank - u);
      if (!fixedSite(BDEF[key], x, z)) continue;
      if (pay({ t: 'build', key, x, z, f: HUMAN })) return true;
    }
  }
  return false;
}

function deploy(key: Hall, list: readonly UnitKey[]): boolean {
  if (!list.length) return false;
  if (!counts[key]) return found(key);
  const hall = BLD.find((b) => b.f === HUMAN && b.def.key === key && available(b));
  if (!hall) return false;
  const reserve = G.hero.summoned ? 0 : UDEF.hero.pop;
  for (const unit of list) {
    const d = UDEF[unit];
    if (OWN.popFree < d.pop + reserve || !afford(d) || trainCheck(hall, unit)) continue;
    if (pay({ t: 'train', id: hall.id, f: HUMAN, unit })) return true;
  }
  return false;
}

const LORDS: readonly UnitKey[] = [CALDERA, STAG, EMPRESS, SKY_EMPEROR, ARCANE_LORD];
const priority = (key: UnitKey) => (LORDS.includes(key) ? 0 : 1);
const ward = (k: UnitKey) => Number(WARDENS.some((v) => v === k));
function mercenaries(): boolean {
  if (!G.scn.mercenaries) return false;
  const roster = contracts(HUMAN, 'mercenaryCamp');
  const hires = SOL.filter((s) => s.alive && s.f === HUMAN && isHire(s.def.key));
  if (hires.length >= HIRE_PLAN.company) return false;
  if (roster.some(ward) && hires.some((s) => ward(s.def.key)) && (!counts.frost || counts.gate < CITY.firstTowers))
    return false;
  const count = (key: UnitKey) => hires.filter((s) => s.def.key === key).length;
  return deploy(
    'mercenaryCamp',
    [...roster].sort((u, v) => count(u) - count(v) || ward(v) - ward(u)),
  );
}

export function commission(): boolean {
  const a = playerDeputy().army;
  if (!a || a.breach >= 0 || !counts.barracks || counts.tower < CITY.firstTowers) return false;
  const fallen = contracts(HUMAN, 'lordAltar').filter((k) => !pactLimit(k));
  if (
    fallen.length &&
    deploy(
      'lordAltar',
      fallen.sort((u, v) => priority(u) - priority(v)),
    )
  )
    return true;
  return mercenaries();
}

function guarded() {
  return SOL.filter((s) => s.alive && s.f === HUMAN && !s.def.hero).length >= HIRE_PLAN.contractGuard;
}
// A short purchasing window prevents repeated small orders consuming the entire income.
export function saveForPost(): boolean {
  const a = playerDeputy().army;
  if (!a || a.breach >= 0 || !counts.barracks || counts.tower < CITY.firstTowers || city.attacked || !G.scn.mercenaries)
    return false;
  if ((G.time + HIRE_PLAN.contractWindow / 2) % HIRE_PLAN.contractCycle >= HIRE_PLAN.contractWindow) return false;
  const list = contracts(HUMAN, 'mercenaryCamp');
  if (!list.length || (!list.some(ward) && !guarded())) return false;
  if (!counts.mercenaryCamp) return !afford(BDEF.mercenaryCamp, CITY.wallBuffer);
  if (OWN.popFree < 2 || !BLD.some((b) => b.def.key === 'mercenaryCamp' && b.f === HUMAN && available(b))) return false;
  return !SOL.some((s) => s.alive && s.f === HUMAN && isHire(s.def.key)) && !list.some((k) => afford(UDEF[k]));
}
