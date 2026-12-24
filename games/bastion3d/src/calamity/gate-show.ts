// The citadel's gate: bars and the dark behind them cut out of the model. While he grows the bones of the field crawl
// in through it and it is beaten from inside; his fist throws it flat, his hands take the frame, his shoulders the
// wall.
import { positionLocal, smoothstep, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { BONE, type Brood, CLOD } from './brood.ts';
import { avenue, bonesHome, burstShow, SLAM, strainShow } from './citadel-show.ts';
import { floorY } from './lens.ts';
import { NEST, nestSpot } from './nest.ts';
import { spent } from './show-kit.ts';
import { BREAKOUT, lumpOf, WallBreak } from './wall-break.ts';

/** Metres of the model as it stands, its gate towards +z: half its width, its height, and the bars from the panel. */
const [HALF, TOP, BARS, PANEL] = [3.66, 11.9, 14.05, 13.15];
/** Seconds after the nest opens: the gate gives way, and lies. */
const HINGE = 15.4;
const [GIVES, LIES] = [0.38, 0.72];
const clip = (u: number) => Math.min(1, Math.max(0, u));

/** Takes the triangles of `mesh` that `own` names, by their middle in the model, as meshes of their own. */
export function cutOut(
  mesh: T.Mesh,
  own: (x: number, y: number, z: number) => string | number | undefined,
): Map<string | number, T.Mesh> {
  const ix = mesh.geometry.index as T.BufferAttribute;
  const [v, mid] = [new T.Vector3(), new T.Vector3()];
  const kept: number[] = [];
  const taken = new Map<string | number, number[]>();
  for (let i = 0; i < ix.count; i += 3) {
    const tri = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    mid.set(0, 0, 0);
    for (const q of tri) mid.add(v.fromBufferAttribute(mesh.geometry.attributes.position, q));
    mid.divideScalar(3).applyMatrix4(mesh.matrixWorld);
    const id = own(mid.x, mid.y, mid.z);
    if (id === undefined) kept.push(...tri);
    else {
      const list = taken.get(id) ?? [];
      list.push(...tri);
      taken.set(id, list);
    }
  }
  mesh.geometry.setIndex(kept);
  const parts = new Map<string | number, T.Mesh>();
  for (const [id, index] of taken) {
    const part = new T.BufferGeometry();
    for (const [name, a] of Object.entries(mesh.geometry.attributes)) part.setAttribute(name, a);
    part.setIndex(index);
    const out = new T.Mesh(part, mesh.material);
    out.castShadow = out.receiveShadow = true;
    out.applyMatrix4(mesh.matrixWorld);
    parts.set(id, out);
  }
  return parts;
}
/** The unlit hall behind the gate: walls seen from inside only, darker the deeper. */
function hall(): T.Mesh {
  const geo = new T.BoxGeometry(18.5, 17, 20).translate(0, 8.95, 5);
  const ix = geo.index as T.BufferAttribute;
  // no wall towards the gate: the fifth of its six sides
  geo.setIndex([...ix.array].filter((_, i) => i < 24 || i >= 30));
  const mat = new T.MeshBasicNodeMaterial({ side: T.BackSide, fog: false });
  mat.colorNode = vec3(0.012, 0.009, 0.008).mul(smoothstep(-8, 14, positionLocal.z).mul(1.6).add(0.25));
  return new T.Mesh(geo, mat);
}
export class CitadelGate {
  readonly group = new T.Group();
  private readonly leaf = new T.Group();
  private readonly dark: T.Mesh;
  private readonly wall = new WallBreak();

  constructor(model: T.Object3D) {
    model.updateMatrixWorld(true);
    let body: T.Mesh | undefined;
    model.traverse((o) => {
      if (o instanceof T.Mesh && o.layers.isEnabled(0)) body ??= o;
    });
    if (!body) throw Error('The citadel has no walls');
    const inside = (x: number, y: number) => Math.abs(x) < HALF && y < TOP;
    const parts = cutOut(body, (x, y, z) => {
      if (inside(x, y) && z > BARS && z < 16.15) return 'bars';
      return inside(x, y) && z > PANEL - 0.2 && z <= BARS ? 'dark' : lumpOf(x, y, z);
    });
    const [bars, dark] = [parts.get('bars'), parts.get('dark')];
    if (!bars || !dark) throw Error('The citadel has no gate');
    this.dark = dark;
    for (const [id, mesh] of parts) if (typeof id === 'number') this.wall.add(mesh);
    // it topples over its lower edge
    this.leaf.position.z = HINGE;
    bars.position.z -= HINGE;
    this.leaf.add(bars);
    this.group.add(this.leaf, this.dark, this.wall.group, hall());
  }
  frame(s: Brood, a: number, now: number, force: number): void {
    const out = NEST.state === 'out';
    const b = out ? a - GIVES : -1;
    this.dark.visible = b < 0;
    const u = clip(b / (LIES - GIVES));
    const beat = 1.05;
    const knock = Math.exp(-((now % beat) / beat) * 7) * force * (out ? 0 : 1);
    this.leaf.rotation.x =
      b > 0 ? (Math.PI / 2) * u ** 2.2 + 0.05 * Math.exp(-(b - 0.58) * 9) * (u >= 1 ? 1 : 0) : 0.035 * knock;
    this.leaf.position.y = 0.25 * u;
    this.leaf.position.z = HINGE + 4.5 * spent(Math.max(0, b) * 5);
    const strain = out ? clip((a - 1.1) / 1.5) ** 1.5 : 0.45 * force;
    this.wall.frame(
      now,
      out ? Math.exp(-Math.max(0, b) * 5) * (b > 0 ? 1.4 : 0) : knock,
      strain,
      out ? a - BREAKOUT : -1,
    );
    camShake(0.02 * knock);
    if (out) {
      strainShow(s, a, strain);
      burstShow(s, a - BREAKOUT);
      avenue(s, a - SLAM);
    } else if (NEST.state !== 'off') bonesHome(s, now, force);
    this.beaten(s, now % beat, force * (out ? 0 : 1), now);
    if (b > 0) this.fallen(s, a - LIES, b);
  }
  /** Dust off the bars at every blow from inside, and breath through them. */
  private beaten(s: Brood, b: number, force: number, now: number): void {
    if (force <= 0) return;
    for (let i = 0; i < 22; i++) {
      const j = i + Math.floor(now / 1.05) * 31;
      const y = 0.5 + 9 * dice(j, 1) - 4 * b * b;
      const [x, z] = nestSpot(16.2 + b * (0.6 + 1.6 * dice(j, 2)), (dice(j, 3) - 0.5) * 7);
      if (y > 0.2 && b < 0.9)
        s.dust(x, floorY(x, z) + y, z, 0.6 + b * 1.6, j, 0.1 + b + (1 - force) * 0.3, i % 3 ? CLOD : BONE);
    }
  }
  private fallen(s: Brood, b: number, since: number): void {
    if (since < 1.1)
      for (let i = 0; i < 26; i++) {
        const [x, z] = nestSpot(15.8 + spent(since * 4) * 5 * dice(i, 1), (dice(i, 2) - 0.5) * 6.4);
        s.dust(
          x,
          floorY(x, z) + 0.6 + 8 * dice(i, 3) * (1 - since * 0.5),
          z,
          1.4 + since * 2.6,
          i,
          0.05 + since * 0.8,
          CLOD,
        );
      }
    if (b <= 0 || b > 1.8) return;
    camShake(0.07 * Math.exp(-b * 8) + 0.05 * Math.exp(-since * 9));
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1;
      const [x, z] = nestSpot(
        15.6 + 12 * ((i >> 1) / 20),
        side * (3.6 + 3.6 * spent(b * 5) * (0.6 + 0.6 * dice(i, 4))),
      );
      s.dust(x, floorY(x, z) + 0.5 + b, z, 1.3 + b * 2.3, i, 0.05 + b * 0.5, CLOD);
    }
    const [x, z] = nestSpot(21.5, 0);
    s.hurl(x, z, 3, b, 12, 8, 0.9, 77);
  }
}
