// RTS placement preview: the real model in place with a green / red glowing overlay, plus a footprint grid of cells.
import * as THREE from 'three';

type Rgb = readonly [number, number, number];
type TimeUniform = { value: number };
type CachedModel = { group: THREE.Group; over: THREE.Mesh[] };
type CachedInst = { base: THREE.InstancedMesh; over: THREE.InstancedMesh; n: number; max: number };

const OK_RGB: Rgb = [0.3, 1.5, 0.4];
const BAD_RGB: Rgb = [1.8, 0.25, 0.15];

/** Additive fresnel + scan-line overlay, tinted by uCol or the instance colour. */
export function ghostOverlayMat(time: TimeUniform, col: Rgb = OK_RGB): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time, uCol: { value: new THREE.Color(...col) } },
    vertexShader: /* glsl */ `
      uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vY;
      void main() {
        vec4 p = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vec4 w = modelMatrix * p; vY = w.y; vec4 mv = viewMatrix * w; vV = -mv.xyz;
        vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * n);
        vC = uCol;
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vY;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float scan = smoothstep(0.75, 1.0, sin(vY * 9.0 - uTime * 5.0));
        gl_FragColor = vec4(vC * (0.16 + 0.75 * f + 0.25 * scan), 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

/** Footprint square with a bright border, coloured per instance. */
function cellMaterial(time: TimeUniform): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vC;
      void main() { vUv = uv; vC = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vUv; varying vec3 vC;
      void main() { float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float line = 1.0 - smoothstep(0.035, 0.075, e);
        gl_FragColor = vec4(vC * (0.12 + 0.05 * sin(uTime * 4.0) + 0.75 * line), 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export type PlacementGhostOpts = {
  /** shared time uniform for the scan lines */
  time?: TimeUniform;
  maxCells?: number;
  ok?: Rgb;
  bad?: Rgb;
  /** height of the footprint cells */
  y?: number;
};

/**
 * Each frame while placing: begin(), then model() / inst() / cell() for what is shown, then end().
 * hide() hides everything.
 */
export class PlacementGhost {
  readonly #scene: THREE.Object3D;
  readonly #y: number;
  readonly #maxCells: number;
  readonly #ok: THREE.Color;
  readonly #bad: THREE.Color;
  readonly #overOk: THREE.ShaderMaterial;
  readonly #overBad: THREE.ShaderMaterial;
  readonly #cells: THREE.InstancedMesh;
  readonly #dummy = new THREE.Object3D();
  readonly #models = new Map<string, CachedModel>();
  readonly #insts = new Map<string, CachedInst>();
  #nCells = 0;

  constructor(scene: THREE.Object3D, o: PlacementGhostOpts = {}) {
    const time = o.time ?? { value: 0 };
    this.#scene = scene;
    this.#y = o.y ?? 0.05;
    this.#maxCells = o.maxCells ?? 400;
    this.#ok = new THREE.Color(...(o.ok ?? OK_RGB));
    this.#bad = new THREE.Color(...(o.bad ?? BAD_RGB));
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const cells = new THREE.InstancedMesh(plane, cellMaterial(time), this.#maxCells);
    cells.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.#maxCells * 3), 3);
    cells.frustumCulled = false;
    cells.count = 0;
    cells.renderOrder = 5;
    scene.add(cells);
    this.#cells = cells;
    this.#overOk = ghostOverlayMat(time, o.ok);
    this.#overBad = ghostOverlayMat(time, o.bad ?? BAD_RGB);
  }

  begin(): void {
    this.#nCells = 0;
    for (const m of this.#models.values()) m.group.visible = false;
    for (const v of this.#insts.values()) v.n = 0;
  }

  /** One footprint square of the given size centred on (x, z). */
  cell(x: number, z: number, size: number, ok: boolean): void {
    if (this.#nCells >= this.#maxCells) return;
    const d = this.#dummy;
    d.position.set(x, this.#y, z);
    d.rotation.set(0, 0, 0);
    d.scale.set(size * 0.98, 1, size * 0.98);
    d.updateMatrix();
    this.#cells.setMatrixAt(this.#nCells, d.matrix);
    this.#cells.setColorAt(this.#nCells, ok ? this.#ok : this.#bad);
    this.#nCells++;
  }

  /** One cached model; make() runs once per key and returns an Object3D with meshes (real materials). */
  model(key: string, make: () => THREE.Object3D, x: number, z: number, ok: boolean, ry = 0): THREE.Group {
    let m = this.#models.get(key);
    if (!m) {
      m = this.#buildModel(make());
      this.#models.set(key, m);
      this.#scene.add(m.group);
    }
    m.group.visible = true;
    m.group.position.set(x, 0, z);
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
    }
    if (v.n >= v.max) return;
    const d = this.#dummy;
    d.position.set(x, 0, z);
    d.rotation.set(0, ry, 0);
    d.scale.setScalar(1);
    d.updateMatrix();
    v.base.setMatrixAt(v.n, d.matrix);
    v.over.setMatrixAt(v.n, d.matrix);
    v.over.setColorAt(v.n, ok ? this.#ok : this.#bad);
    v.n++;
  }

  end(): void {
    const cells = this.#cells;
    cells.count = this.#nCells;
    cells.instanceMatrix.needsUpdate = true;
    if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
    for (const v of this.#insts.values())
      for (const im of [v.base, v.over]) {
        im.count = v.n;
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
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
    const over = new THREE.InstancedMesh(geo, this.#overOk, max);
    over.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    for (const im of [base, over]) {
      im.frustumCulled = false;
      im.count = 0;
      this.#scene.add(im);
    }
    over.renderOrder = 6;
    base.receiveShadow = true;
    return { base, over, n: 0, max };
  }
}
