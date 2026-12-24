// Heavy liquid with a body (lava, blood): torn curtains thrown up from the floor, and the gobs that break off them. One
// curtain is a closed wall round (x, z); wide it is a wave, thin and tall it is a jet, stretched it lines a cut.
import { fbm, showInstances, snoise, uploadFirst } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  cos,
  cross,
  Discard,
  dFdx,
  dFdy,
  Fn,
  float,
  normalize,
  positionGeometry,
  positionWorld,
  sin,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { cornerHeight, type Relief } from '../world/corner-tex.ts';

type F = T.Node<'float'>;
const AROUND = 288;
const UP = 14;

/** Radii (m), height (m), how far the lip is thrown out (m), age (s), the share of its life spent rising (s), hang (s)
 *  and fall (s). `run` delays the far end of a stretched wall (s). */
export interface Curtain {
  x: number;
  z: number;
  yaw: number;
  rx: number;
  rz: number;
  high: number;
  out: number;
  age: number;
  rise: number;
  hang: number;
  fall: number;
  run: number;
  seed: number;
}

/** Colour of the liquid from its heat 0..1 (fresh to spent), a broad and a fine noise. */
export type LiquidSkin = (heat: F, flow: F, fine: F) => T.Node<'vec3'>;

/** A sheet as its material sees it: `at` is its foot (x, y), height 0..1 (z) and lift; `body` its age, how far it has
 *  fallen 0..1, its seed and its height in metres. */
export interface Sheet {
  at: T.Node<'vec4'>;
  body: T.Node<'vec4'>;
}
/** Materials of its own for a liquid that is not drawn as glowing ink. `calm` 0..1 evens out the lip, `curl` 0..1 rolls
 *  it over outwards like a breaker. */
export interface LiquidBody {
  calm: number;
  curl?: number;
  wall(time: F, s: Sheet): T.Material;
  gob(hot: F): T.Material;
}

/** How squarely the sheet faces the sky, and how edge-on it stands to the camera, both 0..1. */
export function liquidFacing(): { up: F; edge: F } {
  const face = normalize(cross(dFdx(positionWorld), dFdy(positionWorld)));
  const view = normalize(cameraPosition.sub(positionWorld));
  return { up: face.y.abs(), edge: face.dot(view).abs().oneMinus() };
}

/** Where a curtain's vertex stands, and what its material needs to know. */
function curtain(time: F, calm: number, curl: number, ground: Relief): Sheet & { spot: T.Node<'vec3'> } {
  const place = attribute<'vec3'>('aPlace', 'vec3');
  const shape = attribute<'vec4'>('aShape', 'vec4');
  const life = attribute<'vec4'>('aLife', 'vec4');
  const extra = attribute<'vec2'>('aExtra', 'vec2');
  const turn = positionGeometry.x;
  const v = positionGeometry.y;
  const seed = extra.y;
  const round = vec2(sin(turn), cos(turn));
  // a breaker is never a true circle: it runs ahead here and lags there
  const stray = snoise(vec3(round.mul(1.7), extra.y))
    .mul(0.16)
    .add(snoise(vec3(round.mul(5), extra.y)).mul(0.05));
  const foot = round.mul(shape.xy).mul(stray.mul(curl).add(1));
  const age = life.x.sub(extra.x.mul(round.y.mul(0.5).add(0.5)));
  // thrown up fast, held, then pulled down harder and harder
  const drop = age.sub(life.y).sub(life.z).max(0).div(life.w);
  const up = age.div(life.y).clamp(0, 1);
  const lift = up.oneMinus().pow(3).oneMinus().mul(drop.mul(drop).oneMinus().max(0));
  const broad = snoise(vec3(foot.mul(0.33).add(round.mul(0.8)), seed));
  const finger = snoise(vec3(foot.mul(1.5).add(round.mul(2.6)), seed.add(age.mul(0.5))));
  const lump = broad.mul(0.75 - 0.5 * calm).add(finger.mul(0.42 - 0.32 * calm));
  const tall = lump.add(0.62 + 0.3 * calm).clamp(0.1, 1.5);
  const high = shape.z.mul(tall).mul(lift);
  const thrown = age.max(0).div(life.y.add(life.z).add(life.w)).min(1);
  const wobble = snoise(vec3(foot.mul(0.9), v.mul(2.2).sub(time.mul(1.7)).add(seed))).mul(0.3);
  const out = v.pow(1.7).mul(shape.w).mul(thrown.mul(0.8).add(0.35)).mul(tall);
  const swell = v.oneMinus().pow(3).mul(high).mul(0.16);
  const flat = foot.add(round.mul(out.add(swell).add(wobble.mul(v).mul(high.min(1.4)))));
  const c = cos(place.z);
  const s = sin(place.z);
  const spot = vec2(place.x.add(flat.x.mul(c)).add(flat.y.mul(s)), place.y.add(flat.y.mul(c)).sub(flat.x.mul(s)));
  // every stretch of the wall stands on its own ground, so a wide wave climbs slopes
  const crest = v.pow(4).mul(curl).oneMinus();
  const rise = v.mul(crest).mul(high.add(0.25)).add(wobble.mul(high).mul(0.12)).sub(0.25);
  return {
    spot: vec3(spot.x, ground(spot).add(rise), spot.y),
    at: vec4(foot, v, lift).toVarying(),
    body: vec4(age, drop, seed, high).toVarying(),
  };
}
function curtainSkin(time: F, { at, body }: Sheet, ink: LiquidSkin): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false });
  m.colorNode = Fn(() => {
    const p = vec3(at.x, at.z.mul(body.w).mul(0.55).sub(time.mul(1.2)), at.y).add(body.z);
    const flow = fbm(p.mul(vec3(1.5, 0.75, 1.5)));
    const fine = snoise(p.mul(vec3(5.2, 1.7, 5.2)));
    // the sheet thins towards its lip and tears into strings, and all over as it falls
    const thin = at.z.mul(at.z).mul(0.72).add(body.y.mul(0.75)).sub(0.38);
    Discard(flow.mul(0.6).add(fine.mul(0.38)).add(0.3).lessThan(thin).or(body.w.lessThan(0.05)));
    const heat = float(1.02).sub(at.z.mul(0.36)).sub(body.x.max(0).mul(0.24)).sub(body.y.mul(0.2));
    return vec4(ink(heat, flow, fine), 1);
  })();
  return m;
}

function gobSkin(hot: F, ink: LiquidSkin): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ fog: false });
  const p = positionGeometry;
  m.colorNode = ink(hot, fbm(p.mul(1.6)), snoise(p.mul(4.2)));
  return m;
}

/** A lumpy ball one metre across. The lumps are in the mesh: a `positionNode` runs after three has placed the instance
 *  and would put every gob back at the world's origin. */
function lumpyBall(calm: number): T.BufferGeometry {
  const ball = new T.IcosahedronGeometry(0.5, 2);
  const at = ball.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const k = 1 + 0.17 * (1 - calm) * (Math.sin(6 * x + 4 * y) + Math.sin(7 * z - 5 * y + 1));
    at.setXYZ(i, x * k, y * k, z * k);
  }
  return ball;
}

/** An empty instanced mesh whose material reads its own attributes. */
function instanced(geo: T.BufferGeometry, mat: T.Material, max: number): T.InstancedMesh {
  const mesh = new T.InstancedMesh(geo, mat, max);
  mesh.frustumCulled = false;
  showInstances(mesh, 0);
  return mesh;
}

const slot = (max: number, size: number) => new T.InstancedBufferAttribute(new Float32Array(max * size), size);

export class Melt {
  readonly group = new T.Group();
  private readonly walls: T.InstancedMesh;
  private readonly gobs: T.InstancedMesh;
  private readonly place: T.InstancedBufferAttribute;
  private readonly shape: T.InstancedBufferAttribute;
  private readonly life: T.InstancedBufferAttribute;
  private readonly extra: T.InstancedBufferAttribute;
  private readonly heat: T.InstancedBufferAttribute;
  private readonly piece = new T.Object3D();
  private readonly way = new T.Vector3();
  private wallCount = 0;
  private gobCount = 0;

  constructor(time: F, walls: number, gobs: number, look: LiquidSkin | LiquidBody, ground: Relief = cornerHeight) {
    const own = typeof look === 'function' ? undefined : look;
    const place = curtain(time, own?.calm ?? 0, own?.curl ?? 0, ground);
    const wall = typeof look === 'function' ? curtainSkin(time, place, look) : look.wall(time, place);
    (wall as T.NodeMaterial).positionNode = place.spot;
    const hot = attribute<'float'>('aHeat', 'float');
    const drop = typeof look === 'function' ? gobSkin(hot, look) : look.gob(hot);
    const sheet = new T.PlaneGeometry(Math.PI * 2, 1, AROUND, UP).translate(0, 0.5, 0);
    this.place = slot(walls, 3);
    this.shape = slot(walls, 4);
    this.life = slot(walls, 4);
    this.extra = slot(walls, 2);
    sheet.setAttribute('aPlace', this.place).setAttribute('aShape', this.shape);
    sheet.setAttribute('aLife', this.life).setAttribute('aExtra', this.extra);
    this.walls = instanced(sheet, wall, walls);
    const ball = lumpyBall(own?.calm ?? 0);
    this.heat = slot(gobs, 1);
    ball.setAttribute('aHeat', this.heat);
    this.gobs = instanced(ball, drop, gobs);
    this.group.add(this.walls, this.gobs);
  }

  curtain(c: Curtain): void {
    if (c.age <= 0 || c.age >= c.rise + c.hang + c.fall + c.run || this.wallCount >= this.place.count) return;
    const i = this.wallCount++;
    this.place.setXYZ(i, c.x, c.z, c.yaw);
    this.shape.setXYZW(i, c.rx, c.rz, c.high, c.out);
    this.life.setXYZW(i, c.age, c.rise, c.hang, c.fall);
    this.extra.setXY(i, c.run, c.seed);
  }

  /** A gob `size` metres wide at (x, y, z), drawn out along its velocity (m/s). */
  gob(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, heat: number): void {
    if (size < 0.02 || this.gobCount >= this.heat.count) return;
    const { piece, way } = this;
    const speed = way.set(vx, vy, vz).length();
    piece.position.set(x, y, z);
    piece.quaternion.setFromUnitVectors(
      T.Object3D.DEFAULT_UP,
      speed > 0.01 ? way.divideScalar(speed) : way.set(0, 1, 0),
    );
    const long = 1 + Math.min(1.6, speed * 0.11);
    piece.scale.set(size / Math.sqrt(long), size * long, size / Math.sqrt(long));
    piece.updateMatrix();
    piece.matrix.toArray(this.gobs.instanceMatrix.array, this.gobCount * 16);
    this.heat.setX(this.gobCount++, heat);
  }

  end(): void {
    showInstances(this.walls, this.wallCount);
    showInstances(this.gobs, this.gobCount);
    for (const a of [this.place, this.shape, this.life, this.extra]) uploadFirst(a, this.wallCount * a.itemSize);
    uploadFirst(this.heat, this.gobCount);
    this.wallCount = this.gobCount = 0;
  }
}
