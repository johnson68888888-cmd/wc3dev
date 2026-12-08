// RTS placement preview: the real model in place with a green / red glowing overlay, plus a footprint grid of cells.
import { opaque, setInstance, showInstances, uRgb } from '@wc3dev/render';
import {
  abs,
  dot,
  float,
  min,
  normalView,
  positionViewDirection,
  positionWorld,
  sin,
  smoothstep,
  uniform,
  uv,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

type Rgb = readonly [number, number, number];
type Time = THREE.Node<'float'>;
type CachedModel = { group: THREE.Group; over: THREE.Mesh[] };
type CachedInst = { base: THREE.InstancedMesh; over: THREE.InstancedMesh; n: number; max: number };

const OK_RGB: Rgb = [0.3, 1.5, 0.4];
const BAD_RGB: Rgb = [1.8, 0.25, 0.15];
const WHITE: Rgb = [1, 1, 1];

/** Additive fresnel + scan-line overlay in `col` (instanced meshes multiply in their instance colour). */
function ghostOverlayMat(time: Time, col: THREE.UniformNode<'color', THREE.Color>): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.blending = THREE.AdditiveBlending;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -2;
  const f = abs(dot(normalView, positionViewDirection)).oneMinus().pow(2);
  const scan = smoothstep(0.75, 1, sin(positionWorld.y.mul(9).sub(time.mul(5))));
  // colour as a uniform: the ok / bad / instanced overlays share one shader program
  m.colorNode = opaque(col.mul(f.mul(0.75).add(0.16).add(scan.mul(0.25))));
  return m;
}

/** Footprint square with a bright border, coloured per instance. */
function cellMaterial(time: Time): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.blending = THREE.AdditiveBlending;
  const u = uv();
  const e = min(min(u.x, u.x.oneMinus()), min(u.y, u.y.oneMinus()));
  const line = smoothstep(0.035, 0.075, e).oneMinus();
  const k = float(0.12)
    .add(sin(time.mul(4)).mul(0.05))
    .add(line.mul(0.75));
  m.colorNode = vec4(k, k, k, 1);
  return m;
}

export type PlacementGhostOpts = {
  /** shared time (seconds) for the scan lines */
  time?: Time;
  maxCells?: number;
  ok?: Rgb;
  bad?: Rgb;
  /** height of the footprint cells above the ground */
  y?: number;
  /** ground height at (x, z); flat y = 0 if not given */
  ground?: (x: number, z: number) => number;
};

/**
 * Each frame while placing: begin(), then model() / inst() / cell() for what is shown, then end().
 * hide() hides everything.
 */
export class PlacementGhost {
  readonly #scene: THREE.Object3D;
  readonly #y: number;
  readonly #ground: (x: number, z: number) => number;
  readonly #maxCells: number;
  readonly #ok: THREE.Color;
  readonly #bad: THREE.Color;
  readonly #okU: THREE.UniformNode<'color', THREE.Color>;
  readonly #badU: THREE.UniformNode<'color', THREE.Color>;
  readonly #overOk: THREE.MeshBasicNodeMaterial;
  readonly #overBad: THREE.MeshBasicNodeMaterial;
  readonly #overInst: THREE.MeshBasicNodeMaterial;
  readonly #cells: THREE.InstancedMesh;
  readonly #models = new Map<string, CachedModel>();
  readonly #insts = new Map<string, CachedInst>();
  // the same entries as plain lists: begin() / end() run per frame and a Map iterator allocates
  readonly #modelList: CachedModel[] = [];
  readonly #instList: CachedInst[] = [];
  #nCells = 0;

  constructor(scene: THREE.Object3D, o: PlacementGhostOpts = {}) {
    const time = o.time ?? uniform(0);
    this.#scene = scene;
    this.#y = o.y ?? 0.05;
    this.#ground = o.ground ?? (() => 0);
    this.#maxCells = o.maxCells ?? 400;
    const ok = o.ok ?? OK_RGB;
    const bad = o.bad ?? BAD_RGB;
    this.#ok = new THREE.Color(...ok);
    this.#bad = new THREE.Color(...bad);
    this.#okU = uRgb(ok);
    this.#badU = uRgb(bad);
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const cells = new THREE.InstancedMesh(plane, cellMaterial(time), this.#maxCells);
    cells.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.#maxCells * 3), 3);
    cells.frustumCulled = false;
    showInstances(cells, 0);
    cells.renderOrder = 5;
    scene.add(cells);
    this.#cells = cells;
    this.#overOk = ghostOverlayMat(time, this.#okU);
    this.#overBad = ghostOverlayMat(time, this.#badU);
    this.#overInst = ghostOverlayMat(time, uRgb(WHITE));
  }

  /** New ok / bad colours (e.g. a colour-vision palette). Cells and instanced rows already drawn keep the old colour
   *  until the next begin() .. end(). */
  setColors(ok: Rgb, bad: Rgb): void {
    this.#ok.setRGB(ok[0], ok[1], ok[2]);
    this.#bad.setRGB(bad[0], bad[1], bad[2]);
    this.#okU.value.copy(this.#ok);
    this.#badU.value.copy(this.#bad);
  }

  begin(): void {
    this.#nCells = 0;
    for (let i = 0; i < this.#modelList.length; i++) this.#modelList[i].group.visible = false;
    for (let i = 0; i < this.#instList.length; i++) this.#instList[i].n = 0;
  }

  /** One footprint square of the given size centred on (x, z). */
  cell(x: number, z: number, size: number, ok: boolean): void {
    if (this.#nCells >= this.#maxCells) return;
    setInstance(this.#cells, this.#nCells, x, this.#ground(x, z) + this.#y, z, 0, size * 0.98, 1, size * 0.98);
    this.#cells.setColorAt(this.#nCells, ok ? this.#ok : this.#bad);
    this.#nCells++;
  }

  /** One cached model; make() runs once per key and returns an Object3D with meshes (real materials). */
  model(key: string, make: () => THREE.Object3D, x: number, z: number, ok: boolean, ry = 0): THREE.Group {
    let m = this.#models.get(key);
    if (!m) {
      m = this.#buildModel(make());
      this.#models.set(key, m);
      this.#modelList.push(m);
      this.#scene.add(m.group);
    }
    m.group.visible = true;
    m.group.position.set(x, this.#ground(x, z), z);
    m.group.rotation.y = ry;
    for (const ov of m.over) ov.material = ok ? this.#overOk : this.#overBad;
    return m.group;
  }

  /** Instanced copies of one geometry (e.g. a row of wall segments while dragging). */
  inst(key: string, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, z: number, ok: boolean, ry = 0): void {
    let v = this.#insts.get(key);
    if (!v) {
      v = this.#buildInst(geo, mat, 400);
      this.#insts.set(key, v);
      this.#instList.push(v);
    }
    if (v.n >= v.max) return;
    const y = this.#ground(x, z);
    setInstance(v.base, v.n, x, y, z, ry);
    setInstance(v.over, v.n, x, y, z, ry);
    v.over.setColorAt(v.n, ok ? this.#ok : this.#bad);
    v.n++;
  }

  end(): void {
    showInstances(this.#cells, this.#nCells);
    for (let i = 0; i < this.#instList.length; i++) {
      const v = this.#instList[i];
      showInstances(v.base, v.n);
      showInstances(v.over, v.n);
    }
  }

  hide(): void {
    this.begin();
    this.end();
  }

  #buildModel(base: THREE.Object3D): CachedModel {
    const group = new THREE.Group();
    const over: THREE.Mesh[] = [];
    base.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      c.castShadow = false;
      c.receiveShadow = true;
    });
    group.add(base);
    base.updateMatrixWorld(true);
    base.traverse((c) => {
      if (!(c instanceof THREE.Mesh) || (c.material as THREE.Material).transparent) return;
      const ov = new THREE.Mesh(c.geometry, this.#overOk);
      ov.matrixAutoUpdate = false;
      ov.matrix.copy(c.matrixWorld);
      ov.renderOrder = 6;
      group.add(ov);
      over.push(ov);
    });
    return { group, over };
  }

  #buildInst(geo: THREE.BufferGeometry, mat: THREE.Material, max: number): CachedInst {
    const base = new THREE.InstancedMesh(geo, mat, max);
    const over = new THREE.InstancedMesh(geo, this.#overInst, max);
    over.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    for (const im of [base, over]) {
      im.frustumCulled = false;
      showInstances(im, 0);
      this.#scene.add(im);
    }
    over.renderOrder = 6;
    base.receiveShadow = true;
    return { base, over, n: 0, max };
  }
}
