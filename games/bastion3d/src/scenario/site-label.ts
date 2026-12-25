// Extruded Ma Shan Zheng (English names: Cinzel capitals), one mesh per name with a dark sloped edge for bright
// terrain.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import outlines from '../assets/fonts/landmarks.txt?raw';
import { MAP_LOOK } from '../data/map-layer.ts';
import { currentLang } from '../i18n/t.ts';

const L = MAP_LOOK.label;
const LATIN = /[\x21-\x7e]/;
const paths: Record<string, number[][][]> = JSON.parse(outlines);
const ink = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
const white = new THREE.Color(0xffffff);
const base = new THREE.Color();
const shade = new THREE.Color();

function glyph(char: string): THREE.BufferGeometry {
  const path = new THREE.ShapePath();
  for (const contour of paths[char]) {
    path.moveTo(contour[0][0], contour[0][1]);
    for (let j = 1; j < contour.length; j++) {
      const p = contour[j];
      if (p.length === 2) path.lineTo(p[0], p[1]);
      else path.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    }
    path.currentPath?.closePath();
  }
  const geo = new THREE.ExtrudeGeometry(path.toShapes(), {
    depth: L.depth,
    bevelEnabled: false,
    curveSegments: L.segments,
  });
  if (!LATIN.test(char)) return geo.center();
  geo.computeBoundingBox();
  const b = geo.boundingBox as THREE.Box3;
  return geo.translate(-(b.min.x + b.max.x) / 2, -L.capMid, -L.depth / 2);
}

function lettering(name: string): THREE.BufferGeometry {
  let width = 0;
  const parts: THREE.BufferGeometry[] = [];
  for (const char of currentLang() === 'zh' ? name : name.toUpperCase()) {
    if (char === ' ') {
      width += L.space;
      continue;
    }
    const part = glyph(char);
    const bounds = part.boundingBox as THREE.Box3;
    const w = bounds.max.x - bounds.min.x;
    part.translate(width + w / 2, 0, 0);
    parts.push(part);
    width += w + L.gap;
  }
  const geo = mergeGeometries(parts).center();
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    if (p.getZ(i) < 0) p.setXY(i, p.getX(i) + L.shadow / 2, p.getY(i) - L.shadow);
  }
  geo.deleteAttribute('uv');
  geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(p.count * 3), 3, true));
  return geo;
}

/** Stands in for the letters, laid out as they are, so that the shader compiles with it. */
const blank = new THREE.BufferGeometry()
  .setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3))
  .setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3))
  .setAttribute('color', new THREE.BufferAttribute(new Uint8Array(9), 3, true));

/** When the last name was cut: one a frame, as each takes 5-10 ms. */
let cutAt = Number.NEGATIVE_INFINITY;
const CUT_GAP_MS = 8;

/** Its letters are cut when the name first shows: most of a map's names are still unexplored. */
export class SiteLabel extends THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  private last = 0;
  private readonly text: string;
  constructor(text: string) {
    super(blank, ink);
    this.text = text;
    this.visible = false;
  }

  /** Place a screen-facing name with a constant screen-up gap, including in overhead views. */
  anchor(camera: THREE.Camera, x: number, top: number, z: number): void {
    this.position.set(x, top, z);
    const size = THREE.MathUtils.clamp(
      camera.position.distanceTo(this.position) * L.distanceScale,
      L.minSize,
      L.maxSize,
    );
    this.scale.setScalar(size);
    this.quaternion.copy(camera.quaternion);
    this.translateY(L.clearance + size / 2);
  }

  paint(color: number): void {
    this.visible = !!color;
    if (!color || this.last === color) return;
    if (!this.last) {
      if (performance.now() - cutAt < CUT_GAP_MS) {
        this.visible = false;
        return;
      }
      this.geometry = lettering(this.text);
      cutAt = performance.now();
    }
    this.last = color;
    base.setHex(color);
    const pos = this.geometry.getAttribute('position');
    const normal = this.geometry.getAttribute('normal');
    const colors = this.geometry.getAttribute('color');
    for (let i = 0; i < pos.count; i++) {
      const t = THREE.MathUtils.clamp(pos.getY(i) + 0.5, 0, 1);
      shade.copy(base);
      if (normal.getZ(i) < 0.5) shade.multiplyScalar(L.side);
      else if (t < L.middle) shade.multiplyScalar(THREE.MathUtils.lerp(L.base, 1, t / L.middle));
      else shade.lerp(white, (L.highlight * (t - L.middle)) / (1 - L.middle));
      colors.setXYZ(i, shade.r, shade.g, shade.b);
    }
    colors.needsUpdate = true;
  }
}
