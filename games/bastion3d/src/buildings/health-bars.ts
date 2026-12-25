// Visible building health, research and construction bars.

import { PREFS } from '../app/prefs.ts';
import { inspectable } from '../buildings/scout.ts';
import { ownShow } from '../data/def-shape.ts';
import { garrisonPerch, perchScale } from '../data/garrison-slots.ts';
import { colonySite } from '../data/horde-sites.ts';
import { BUILDING_FX } from '../data/view.ts';
import { UNIT_VIEW } from '../data/view-units.ts';
import { hpPush } from '../fx/bars.ts';
import { sel } from '../input/selection.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { modelTop } from './building-models.ts';
import { bldView } from './building-view.ts';
import { BLD, type Building } from './buildings.ts';
import { researchAt, researchProgress } from './research-state.ts';
import { cocoonScale, isHordeModel, siteCut } from './site-logic.ts';
import { turretHeight } from './turret-view.ts';

const modelKey = (b: Building): string => colonySite(b.def.key)?.preview ?? b.st.model ?? b.def.key;
function barShown(b: Building): boolean {
  if (sel.bs.has(b) || PREFS.hpBars === 'always') return true;
  return PREFS.hpBars === 'hurt' && b.hp < b.mhp && (G.time - b.hitT < BUILDING_FX.bar.hitT || !b.done || b.rep > 0);
}
function barBase(b: Building): number {
  const v = bldView(b);
  const g = v?.y ?? groundY(b.x, b.z);
  if (ownShow(b.def)) return g + b.def.h * b.prog;
  if (b.def.wall || b.def.key === 'D01') return g + b.def.h;
  if (!b.done && isHordeModel(modelKey(b))) return g + b.def.w * 0.68 * cocoonScale(b.prog);
  if (!b.done) return siteCut(modelTop(modelKey(b)), g, b.prog) + BUILDING_FX.site.above;
  if (colonySite(b.def.key)) return g + b.def.h;
  const top = modelTop(modelKey(b));
  let height = turretHeight(b, top);
  for (let i = 0; i < b.garN; i++) {
    const p = garrisonPerch(b.def.key, i, b.lv);
    height = Math.max(height, p.y + UNIT_VIEW.barY * perchScale(b.def.key));
  }
  return g + height;
}
export function bRenderBars(): void {
  const bar = BUILDING_FX.bar;
  for (const b of BLD) {
    if (!b.alive || !inspectable(b)) continue;
    const hp = barShown(b);
    const job = G.research.length ? researchAt(b.id) : undefined;
    if (!hp && b.done && !job) continue;
    const y = barBase(b) + bar.y;
    const w = Math.min(bar.max, bar.size + b.def.w * bar.perW);
    if (hp) hpPush(b.x, y, b.z, w, b.hp / b.mhp);
    if (job) hpPush(b.x, y - bar.buildGap, b.z, w, researchProgress(job), true);
    if (!b.done) hpPush(b.x, y - bar.buildGap, b.z, w, b.prog, true);
  }
}
