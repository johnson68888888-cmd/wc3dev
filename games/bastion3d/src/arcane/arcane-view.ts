// The court's whole picture, once a frame from the step's records.
import * as T from 'three/webgpu';
import { CAM } from '../render/camera.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { ARCHMAGE_SIGNS } from './archmage-show.ts';
import { drawAura, drawHexes } from './aura-show.ts';
import { BEAST_SIGNS } from './beast-show.ts';
import { CARD_SIGNS } from './card-show.ts';
import { CODEX_SIGNS } from './codex-show.ts';
import { EMPRESS_SIGNS } from './empress-show.ts';
import { FIVE_SIGNS } from './five-show.ts';
import { FUSION_SIGNS } from './fusion-show.ts';
import { drawGear } from './gear.ts';
import { hearCourt } from './hear.ts';
import { drawHeld } from './held-card.ts';
import { HIT_SIGNS } from './impact-show.ts';
import { JUDGE_SIGNS } from './judge-show.ts';
import { Loom } from './loom.ts';
import { Company } from './mage-view.ts';
import { MOMENT_SIGNS } from './moment-show.ts';
import { PAGE_SIGNS } from './page-show.ts';
import { RANK_SIGNS } from './rank-show.ts';
import { REALM } from './realm.ts';
import { drawShots } from './shot-show.ts';
import { SIEGE_SIGNS } from './siege-show.ts';
import type { SignShow } from './spells.ts';
import { drawSpires, SPIRE_SIGNS } from './spire-show.ts';
import { STARFALL_SIGNS } from './starfall-show.ts';
import { SUN_SIGNS } from './sun-show.ts';
import { TRAP_SIGNS } from './trap-show.ts';
import { Phantoms } from './trio-view.ts';
import { TURNING_SIGNS } from './turning-show.ts';
import { UPHEAVAL_SIGNS } from './upheaval-show.ts';
import { VOLLEY_SIGNS } from './volley-show.ts';
import { Walls } from './ward-view.ts';
import { COURT_SIGNS } from './weaver-show.ts';

const SIGN_SHOWS: Readonly<Record<string, SignShow>> = {
  ...HIT_SIGNS,
  ...TURNING_SIGNS,
  ...CARD_SIGNS,
  ...TRAP_SIGNS,
  ...BEAST_SIGNS,
  ...FIVE_SIGNS,
  ...PAGE_SIGNS,
  ...CODEX_SIGNS,
  ...EMPRESS_SIGNS,
  ...FUSION_SIGNS,
  ...SUN_SIGNS,
  ...VOLLEY_SIGNS,
  ...MOMENT_SIGNS,
  ...ARCHMAGE_SIGNS,
  ...JUDGE_SIGNS,
  ...COURT_SIGNS,
  ...RANK_SIGNS,
  ...SPIRE_SIGNS,
  ...SIEGE_SIGNS,
  ...STARFALL_SIGNS,
  ...UPHEAVAL_SIGNS,
};
/** The widest of its spells reaches so far from its middle (m). */
const FAR_SIGN = 24;
export class ArcaneCourtView {
  readonly group = new T.Group();
  readonly loom = new Loom();
  readonly company = new Company();
  readonly phantoms = new Phantoms();
  /** What of the field the player sees: the middle of something and its radius. */
  set sees(see: Company['sees']) {
    this.company.sees = see;
  }
  /** Effects may be left out to measure them. */
  effects = true;
  private readonly walls = new Walls();
  /** More to draw into the same pools: the halls at work. */
  more: (l: Loom) => void = () => {};

  constructor() {
    this.group.add(this.loom.group, this.company.group, this.phantoms.group, this.walls.group);
  }
  frame(gdt: number, a: number): void {
    const { loom } = this;
    const lag = (1 - a) / SIM_HZ;
    const now = Math.max(0, REALM.time - lag);
    this.company.frame(gdt, a, lag);
    const { sees } = this.company;
    hearCourt(lag, sees);
    loom.begin(now, gdt, CAM.tx, CAM.tz);
    this.phantoms.frame(loom, this.company.bodies, now, gdt);
    for (const [m, b] of this.company.bodies) {
      if (!b.shown) continue;
      drawGear(loom, m, b, Math.max(0, m.t - lag), gdt);
      drawHeld(loom, m, b, Math.max(0, m.t - lag));
    }
    if (this.effects) {
      for (const [m, b] of this.company.bodies) if (b.shown) drawAura(loom, m, b, Math.max(0, m.t - lag));
      drawHexes(loom);
      for (const s of REALM.signs)
        if (now >= s.at && sees(s.x, s.z, FAR_SIGN)) SIGN_SHOWS[s.kind]?.(loom, s, now - s.at);
      drawSpires(loom, lag, sees);
      this.more(loom);
    }
    drawShots(loom, lag);
    this.walls.draw(now);
    this.walls.group.visible = this.effects;
    loom.end();
  }
}
