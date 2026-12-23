// The widow's retinue on screen: guards with their swords, the warlock, the coffin, and the red splinters that circle
// whoever is under a ward.
import * as T from 'three/webgpu';
import { COFFIN } from '../data/calamity-widow.ts';
import { hpPush } from '../fx/bars.ts';
import { ARENA } from './arena.ts';
import { bloodSilk } from './blood-silk.ts';
import type { Brood } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { jut, unit } from './crags.ts';
import { calamityModel } from './files.ts';
import { floorY, LENS, worldX, worldZ } from './lens.ts';
import type { Retinue } from './retinue.ts';
import type { Servant } from './servant.ts';
import { TAU } from './show-kit.ts';

const skin = (src: T.MeshStandardMaterial): T.Material => bloodSilk(src, {});
interface Place {
  body: CalamityBody;
  sword?: T.Object3D;
  owner?: Servant;
}
/** More than that are never on their feet or falling at once. */
const PLACES = { R21: 5, R22: 3 } as const;
const HIGH = 8.2;
export class RetinueView {
  readonly group = new T.Group();
  private readonly places: Record<keyof typeof PLACES, Place[]>;
  private readonly box = calamityModel('R23').scene;

  constructor() {
    const make = (id: keyof typeof PLACES): Place[] =>
      Array.from({ length: PLACES[id] }, () => {
        const body = new CalamityBody(id, skin);
        const sword = id === 'R21' ? calamityModel('R24').scene.clone(true) : undefined;
        if (sword) sword.matrixAutoUpdate = false;
        this.group.add(body.root, ...(sword ? [sword] : []));
        return { body, sword };
      });
    this.places = { R21: make('R21'), R22: make('R22') };
    this.group.add(this.box);
  }
  hide(): void {
    this.box.visible = false;
    for (const p of [...this.places.R21, ...this.places.R22]) {
      p.body.root.visible = false;
      if (p.sword) p.sword.visible = false;
    }
  }
  private placeOf(s: Servant): Place | undefined {
    const list = this.places[s.id];
    return list.find((p) => p.owner === s);
  }
  show(r: Retinue, dt: number, a: number, lag: number): void {
    for (const p of [...this.places.R21, ...this.places.R22])
      if (p.owner && !r.servants.includes(p.owner)) p.owner = undefined;
    for (const s of r.servants) {
      const p = this.placeOf(s) ?? this.places[s.id].find((q) => !q.owner);
      if (!p) continue;
      p.owner = s;
      this.stand(p, s, dt, a, lag);
    }
    this.coffin(r, lag);
  }
  private stand(p: Place, s: Servant, dt: number, a: number, lag: number): void {
    const { body, sword } = p;
    const shown = { ...pick(s), buried: false, high: s.high - 9 * sunk(s) ** 2, clipOf: () => s.clipOf() };
    body.show(shown, dt, a, lag);
    if (!s.down && !s.buried) lifeAt(s, HIGH, 1.2, Math.max(0, s.hp / s.full));
    if (!sword) return;
    const bone = body.root.getObjectByName('Held');
    if (!bone) return;
    sword.visible = true;
    sword.matrix.copy(bone.matrixWorld);
    const size = new T.Vector3().setFromMatrixScale(sword.matrix);
    sword.matrix.scale(size.set(1 / size.x, 1 / size.y, 1 / size.z));
    sword.updateMatrixWorld(true);
  }
  private coffin(r: Retinue, lag: number): void {
    const { box } = this;
    const c = r.coffin;
    if (!c || c.down) return;
    const t = ARENA.time - lag - c.born;
    const up = jut(t / (COFFIN.rises * 2));
    box.visible = t > 0;
    box.position.set(c.x, floorY(c.x, c.z) - 0.25 - 8.6 * (1 - up), c.z);
    box.rotation.set(0.03 * Math.sin(t * 40) * Math.exp(-t * 3), c.yaw, 0);
    if (!c.buried) lifeAt(c, 9.6, 1.4, unit(c.hp / COFFIN.hp));
  }
  breathe(s: Brood, r: Retinue, now: number): void {
    const all = r.coffin && !r.coffin.down ? [...r.servants, r.coffin] : r.servants;
    for (const p of all) {
      if (p.ward <= 0) continue;
      for (let i = 0; i < 9; i++) {
        const turn = (i / 9) * TAU + now * 2.4;
        const y = floorY(p.x, p.z) + 3.6 + 1.6 * Math.sin(i * 2.4 + now * 1.5);
        const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
        s.sang.glass.put('shard', [p.x + dx * 2.3, y, p.z + dz * 2.3], [dx * 0.2, 1, dz * 0.2], turn, 1.9, 1.5, 0.5, 0);
      }
    }
    for (const p of r.servants) if (p.down) s.sang.spill(p.x, p.z, 2.6, 7, 0.02 + unit(p.t / 3.4) * 0.9);
  }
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
