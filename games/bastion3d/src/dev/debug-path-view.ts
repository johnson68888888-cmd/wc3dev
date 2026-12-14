// Dev-only pathing overlay (#debug=path): cells around the camera target tinted by kind, the zombie flow field's
// arrows toward the camp, soldier paths, and the hovered cell's cost. main.ts imports and creates it only when the
// hash asks (the module itself allocates nothing); it reads grid / flow / soldier state and never writes sim state.
import { setInstance, showInstances, uploadFirst } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { PATH_DEBUG as P } from '../data/debug.ts';
import { CAM, groundAt, input } from '../render/camera.ts';
import { scene } from '../render/render.ts';
import { SOL } from '../units/units.ts';
import { fDist, flowEnter, fNext } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, FLOW, gBlock, LAYOUT, N } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { arrowSegs, cellKind, cellWindow, costLine, flowArrow, type PathKind } from './debug-path-logic.ts';

const { free: FREE } = CELL;
const SIDE = P.radius * 2 + 1;
const CELLS = SIDE * SIDE;
const VERTS = CELLS * 6 + P.pathPoints * 2;

const kindOf = (c: number): PathKind => cellKind(flowEnter(c), gBlock[c] === FREE, fDist[c]);

function tileMesh(): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(P.tile, P.tile).rotateX(-Math.PI / 2),
    new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: P.alpha, depthWrite: false, fog: false }),
    CELLS,
  );
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CELLS * 3), 3);
  m.frustumCulled = false;
  m.renderOrder = 3;
  showInstances(m, 0);
  return m;
}

function readoutEl(): HTMLPreElement {
  const el = document.createElement('pre');
  el.id = 'path-debug';
  el.style.cssText =
    'position:fixed;left:4px;top:64px;margin:0;padding:4px 6px;z-index:99;pointer-events:none;' +
    'font:11px/1.35 ui-monospace,monospace;color:#9cf;background:#000a;border-radius:4px';
  document.body.append(el);
  return el;
}

/** The overlay: one instanced tile mesh and one line buffer (arrows, then soldier paths). */
export class PathDebug {
  private readonly tiles = tileMesh();
  private readonly pos = new Float32Array(VERTS * 3);
  private readonly col = new Float32Array(VERTS * 3);
  private readonly posAttr = new THREE.BufferAttribute(this.pos, 3);
  private readonly colAttr = new THREE.BufferAttribute(this.col, 3);
  private readonly lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', this.posAttr).setAttribute('color', this.colAttr),
    new THREE.LineBasicNodeMaterial({ vertexColors: true, depthWrite: false, fog: false }),
  );
  private readonly readout = readoutEl();
  private readonly win = new Int32Array(4);
  private readonly dir = new Float32Array(2);
  private readonly seg = new Float32Array(12);
  private readonly hit = new THREE.Vector3();
  /** What the tiles and arrows were built from: rebuilt when any of these changes. */
  private readonly built = { cx: -1, cz: -1, n: -1, ver: -1, map: -1, flow: Number.NaN };
  private arrowVerts = 0;
  private hovered = -2;

  constructor() {
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 4;
    scene.add(this.tiles, this.lines);
  }

  /** Per frame: rebuilds tiles / arrows when the camera cell, layout or flow field changed; paths and readout. */
  frame(): void {
    const b = this.built;
    const cx = Math.floor(CAM.tx);
    const cz = Math.floor(CAM.tz);
    const same = cx === b.cx && cz === b.cz && N === b.n && LAYOUT.ver === b.ver && LAYOUT.mapVer === b.map;
    if (!same || FLOW.last !== b.flow) {
      b.cx = cx;
      b.cz = cz;
      b.n = N;
      b.ver = LAYOUT.ver;
      b.map = LAYOUT.mapVer;
      b.flow = FLOW.last;
      this.buildCells();
      this.hovered = -2;
    }
    const v = this.buildPaths(this.arrowVerts);
    this.lines.geometry.setDrawRange(0, v);
    uploadFirst(this.posAttr, v * 3);
    uploadFirst(this.colAttr, v * 3);
    this.hover();
  }

  private vertex(v: number, x: number, z: number, rgb: readonly number[]): void {
    const k = v * 3;
    this.pos[k] = x;
    this.pos[k + 1] = groundY(x, z) + P.y * 2;
    this.pos[k + 2] = z;
    this.col[k] = rgb[0];
    this.col[k + 1] = rgb[1];
    this.col[k + 2] = rgb[2];
  }

  /** Tiles and flow arrows for the window around the camera target. */
  private buildCells(): void {
    const w = cellWindow(Math.floor(CAM.tx + N / 2), Math.floor(CAM.tz + N / 2), P.radius, N, this.win);
    let t = 0;
    let v = 0;
    for (let iz = w[1]; iz <= w[3]; iz++) {
      for (let ix = w[0]; ix <= w[2]; ix++) {
        const c = iz * N + ix;
        const x = cellX(c);
        const z = cellZ(c);
        const rgb = P.colors[kindOf(c)];
        setInstance(this.tiles, t, x, groundY(x, z) + P.y, z);
        this.tiles.instanceColor?.setXYZ(t++, rgb[0], rgb[1], rgb[2]);
        if (!flowArrow(c, fNext, N, this.dir)) continue;
        arrowSegs(x, z, this.dir[0], this.dir[1], P, this.seg, 0);
        for (let k = 0; k < 12; k += 2) this.vertex(v++, this.seg[k], this.seg[k + 1], P.arrowColor);
      }
    }
    showInstances(this.tiles, t);
    this.arrowVerts = v;
  }

  /** Soldier paths from each one's position through its remaining waypoints; returns the vertex count after them. */
  private buildPaths(v0: number): number {
    let v = v0;
    for (let i = 0; i < SOL.length; i++) {
      const s = SOL[i];
      if (!s?.alive || !s.path) continue;
      let px = s.x;
      let pz = s.z;
      for (let k = s.pi; k < s.path.length && v + 2 <= VERTS; k++) {
        const p = s.path[k];
        this.vertex(v++, px, pz, P.pathColor);
        this.vertex(v++, p[0], p[1], P.pathColor);
        px = p[0];
        pz = p[1];
      }
    }
    return v;
  }

  private hover(): void {
    const p = input.pointer;
    const c = p.inside && groundAt(p.x, p.y, this.hit) ? cellIdx(this.hit.x, this.hit.z) : -1;
    if (c === this.hovered) return;
    this.hovered = c;
    this.readout.textContent = c < 0 ? 'path debug' : costLine(c, kindOf(c), flowEnter(c), fDist[c]);
  }
}
