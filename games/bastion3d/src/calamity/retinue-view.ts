// The widow's retinue on screen: the three men with what they fight with, their coffins with lids that swing open, and
// the star the warlock gathers over his head.
import * as T from 'three/webgpu';
import type { ServantId } from '../data/calamity.ts';
import { COFFIN, SUMMON } from '../data/calamity-widow.ts';
import { hpPush } from '../fx/bars.ts';
import { ARENA } from './arena.ts';
import { ROSE } from './blood-kit.ts';
import { bloodSilk } from './blood-silk.ts';
import type { Brood } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { jut, unit } from './crags.ts';
import { calamityModel } from './files.ts';
import { floorY, LENS, worldX, worldZ } from './lens.ts';
import type { Coffin, Retinue } from './retinue.ts';
import type { Servant } from './servant.ts';
import { bloodStar } from './servant-show.ts';
import { TAU } from './show-kit.ts';

const skin = (src: T.MeshStandardMaterial): T.Material => bloodSilk(src, {});
interface Place {
  body: CalamityBody;
  arm?: T.Object3D;
  owner?: Servant;
}
/** More than that are never on their feet or falling at once; what each holds. */
const PLACES = { R21: 3, R22: 2, R25: 3 } as const satisfies Record<ServantId, number>;
const ARMS: Partial<Record<ServantId, string>> = { R21: 'R24', R25: 'R26' };
const HIGH = 8.2;
/** Metres from the middle of a coffin to the edge its lid turns on: to its left and ahead. */
const HINGE = [1.75, 0.86] as const;
/** The scythe grows in his hand as he steps out: when, and how fast. */
const FORGED = [0.42, 0.3] as const;
interface Box {
  root: T.Object3D;
  lid: T.Object3D;
}
export class RetinueView {
  readonly group = new T.Group();
  private readonly places: Record<ServantId, Place[]>;
  private readonly boxes: Box[];

  constructor() {
    const make = (id: ServantId): Place[] =>
      Array.from({ length: PLACES[id] }, () => {
        const body = new CalamityBody(id, skin);
        const held = ARMS[id];
        const arm = held ? piece(held) : undefined;
        if (arm) arm.matrixAutoUpdate = false;
        this.group.add(body.root, ...(arm ? [arm] : []));
        return { body, arm };
      });
    this.places = { R21: make('R21'), R22: make('R22'), R25: make('R25') };
    this.boxes = SUMMON.who.map(() => {
      const [root, lid] = [new T.Group(), new T.Group()];
      const leaf = piece('C23');
      leaf.position.set(-HINGE[0], 0, -HINGE[1]);
      lid.position.set(HINGE[0], 0, HINGE[1]);
      lid.add(leaf);
      root.add(piece('R23'), lid);
      this.group.add(root);
      return { root, lid };
    });
  }
  private get all(): Place[] {
    return Object.values(this.places).flat();
  }
  hide(): void {
    for (const { root } of this.boxes) root.visible = false;
    for (const p of this.all) {
      p.body.root.visible = false;
      if (p.arm) p.arm.visible = false;
    }
  }
  show(r: Retinue, dt: number, a: number, lag: number): void {
    for (const p of this.all) if (p.owner && !r.servants.includes(p.owner)) p.owner = undefined;
    for (const s of r.servants) {
      const list = this.places[s.id];
      const p = list.find((q) => q.owner === s) ?? list.find((q) => !q.owner);
      if (!p) continue;
      p.owner = s;
      this.stand(p, s, dt, a, lag);
    }
    for (const [i, c] of r.coffins.entries()) this.coffin(this.boxes[i], c, lag);
  }
  private stand(p: Place, s: Servant, dt: number, a: number, lag: number): void {
    const { body, arm } = p;
    const shown = { ...pick(s), buried: false, high: s.high - 9 * sunk(s) ** 2, clipOf: () => s.clipOf() };
    body.show(shown, dt, a, lag);
    if (!s.down && !s.buried) lifeAt(s, HIGH, 1.2, Math.max(0, s.hp / s.full));
    const bone = arm && body.root.getObjectByName('Held');
    if (!arm || !bone) return;
    const grown = s.id === 'R25' && s.clip === 'Emerge' ? unit((s.t - FORGED[0]) / FORGED[1]) : 1;
    arm.visible = grown > 0;
    arm.matrix.copy(bone.matrixWorld);
    const size = new T.Vector3().setFromMatrixScale(arm.matrix);
    const own = Math.max(0.02, grown);
    arm.matrix.scale(size.set(own / size.x, own / size.y, own / size.z));
    arm.updateMatrixWorld(true);
  }
  private coffin(box: Box, c: Coffin, lag: number): void {
    if (c.down) return;
    const { root, lid } = box;
    const t = ARENA.time - lag - c.born;
    const up = jut(t / (SUMMON.stand * 1.6));
    root.visible = t > 0;
    root.position.set(c.x, floorY(c.x, c.z) - 0.25 - 9 * (1 - up), c.z);
    root.rotation.set(0.03 * Math.sin(t * 40) * Math.exp(-t * 5), c.yaw, 0);
    // thrown open, against its stop, and back a little
    const b = t - SUMMON.lids;
    lid.rotation.y = b > 0 ? 2.15 * (1 - Math.exp(-b * 16) * Math.cos(b * 19)) : 0;
    if (!c.buried) lifeAt(c, 9.8, 1.2, unit(c.hp / COFFIN.hp));
  }
  breathe(s: Brood, r: Retinue, now: number): void {
    for (const c of r.coffins) {
      const b = ARENA.time - c.born - SUMMON.lids;
      if (c.down || b < 0) continue;
      const k = 0.12 + 0.35 * Math.exp(-b * 2.5);
      s.air.glow(c.x, floorY(c.x, c.z) + 4.6, c.z, 4.2, ROSE, k);
    }
    for (const p of r.servants) {
      if (p.down) s.sang.spill(p.x, p.z, 2.6, 7, 0.02 + unit(p.t / 3.4) * 0.9);
      else if (p.id === 'R22' && p.clip === 'Feat' && p.t < (p.clipOf().hits?.[0] ?? 1)) this.gather(s, p, now);
    }
  }
  /** Blood runs up out of the ground into the star over his hands. */
  private gather(s: Brood, p: Servant, now: number): void {
    const grown = unit((p.t - 0.22) / 0.6);
    if (grown <= 0) return;
    const at = [p.x, floorY(p.x, p.z) + 10.5, p.z] as const;
    bloodStar(s, at, grown, now, 5);
    for (let i = 0; i < 6; i++) {
      const w = (i / 6) * TAU + now * 1.6;
      const [x, z] = [p.x + Math.sin(w) * 4, p.z + Math.cos(w) * 4];
      s.sang.strand([x, floorY(x, z), z], [at[0], at[1] - 0.8, at[2]], 0.8 * grown, i, 0.6);
    }
  }
}
function piece(id: string): T.Object3D {
  const own = calamityModel(id).scene.clone(true);
  own.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) o.material = skin(o.material);
  });
  return own;
}
/** The dead go down into their own blood. */
const sunk = (s: Servant): number => (s.down ? unit((s.t - s.clipOf().seconds) / 1.2) : 0);
const pick = ({ x, z, yaw, px, pz, pyaw, clip, t, rate, walked }: Servant) => ({
  x,
  z,
  yaw,
  px,
  pz,
  pyaw,
  clip,
  t,
  rate,
  walked,
});
/** A life bar `high` of its own metres above p, `wide` in the world. */
function lifeAt(p: { x: number; z: number }, high: number, wide: number, share: number): void {
  hpPush(worldX(p.x), (floorY(p.x, p.z) + high) * LENS.k, worldZ(p.z), wide, share);
}
