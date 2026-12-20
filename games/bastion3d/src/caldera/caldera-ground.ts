// Draw the fracture once. Reveal it from the contact point without stretching the cracks as the shock travels.
import { fbm, sstep, voronoiEdge } from '@wc3dev/render';
import { mix, positionGeometry, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { BOLIDE, NOVA, RIFT } from '../data/caldera.ts';
import type { FurnaceInk } from './caldera-ink.ts';

// Keep the Tripo stone's real normals and silhouette. Only the cracks are hot.
export function meteorSkin(src: T.MeshStandardMaterial, hot: boolean): T.MeshStandardNodeMaterial {
  const mat = new T.MeshStandardNodeMaterial();
  mat.map = src.map;
  mat.normalMap = src.normalMap;
  if (hot) mat.color.setHex(0x712a14);
  else mat.color.copy(src.color).multiplyScalar(0.24);
  const p = positionGeometry.mul(31);
  const seam = voronoiEdge(p.xy.add(p.z.mul(0.51)).add(fbm(p.mul(2)).mul(0.32)));
  const k = sstep(0.148, 0, seam);
  const lava = vec3(2.6, 0.16, 0.002)
    .mul(k)
    .add(vec3(2.1, 1.05, 0.09).mul(k.pow(4)));
  mat.emissiveNode = mix(vec3(0.051, 0.0052, 0.0024), lava, uniform(hot ? 1 : 0));
  return mat;
}

function molten(c: CanvasRenderingContext2D, width: number) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.shadowColor = '#ff4500';
  c.shadowBlur = width * 2;
  c.lineWidth = width;
  c.strokeStyle = '#b32104';
  c.stroke();
  c.shadowBlur = width;
  c.lineWidth = width * 0.6;
  c.strokeStyle = '#ff710d';
  c.stroke();
  c.shadowBlur = 0;
  c.lineWidth = width * 0.18;
  c.strokeStyle = '#fff1ac';
  c.stroke();
}

function cleft(c: CanvasRenderingContext2D) {
  // Uneven tributaries split from the main fault. Fade the edges so the decal has no visible rectangular outline.
  let seed = 1973;
  const jitter = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  };
  c.scale(1, 3);
  c.beginPath();
  c.moveTo(256, 0);
  const path = new Path2D();
  path.moveTo(256, 0);
  for (let i = 1; i <= 64; i++) {
    const x = 256 + Math.sin(i * 0.47) * 46 + jitter() * 63;
    const y = i * 8;
    path.lineTo(x, y);
    if (jitter() < 0.17) continue;
    let tip = x;
    let depth = y;
    const dir = jitter() < 0 ? -1 : 1;
    c.moveTo(tip, depth);
    for (let j = 0; j < 7; j++) {
      tip += dir * (23 + jitter() * 30);
      depth += 4 + jitter() * 17;
      c.lineTo(tip, depth);
    }
  }
  molten(c, 7);
  c.beginPath();
  c.strokeStyle = '#4c1008';
  c.lineWidth = 42;
  c.stroke(path);
  c.shadowColor = '#f33a03';
  c.shadowBlur = 23;
  c.lineWidth = 21;
  c.strokeStyle = '#ff5404';
  c.stroke(path);
  c.strokeStyle = '#ffd64f';
  c.lineWidth = 8;
  c.stroke(path);
  c.globalCompositeOperation = 'destination-in';
  c.shadowBlur = 0;
  feather(c, 512, 0);
  feather(c, 0, 512);
}

function feather(c: CanvasRenderingContext2D, x: number, y: number) {
  const fade = c.createLinearGradient(0, 0, x, y);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(0.09, '#fff');
  fade.addColorStop(0.9, '#fff');
  fade.addColorStop(1, 'transparent');
  c.fillStyle = fade;
  c.fillRect(0, 0, 512, 512);
}

function crater(c: CanvasRenderingContext2D, nova = false) {
  const g = c.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, nova ? '#55110526' : '#ff803e9b');
  g.addColorStop(0.44, '#74110637');
  g.addColorStop(0.9, '#97140588');
  g.addColorStop(0.99, '#fa4b0cb6');
  g.addColorStop(1, '#ff601000');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  c.beginPath();
  c.arc(0, 0, 250, 0, Math.PI * 2);
  molten(c, nova ? 2 : 7);
  const count = nova ? 16 : 6;
  for (let i = 0; i < count; i++) {
    c.rotate((Math.PI * 2) / count);
    c.beginPath();
    c.moveTo(235, 0);
    c.arc(0, 0, 235, 0, (Math.PI * 1.64) / count);
    c.lineTo(222 * Math.cos((Math.PI * 1.69) / count), 222 * Math.sin((Math.PI * 1.69) / count));
    c.arc(0, 0, 222, (Math.PI * 1.69) / count, (Math.PI * 0.17) / count, true);
    c.lineTo(nova ? 190 : 157, 3);
    c.closePath();
    c.fillStyle = '#451003aa';
    c.fill();
    molten(c, nova ? 2.5 : 6);
    c.beginPath();
    c.moveTo(230, -5);
    c.lineTo(205, -17);
    c.lineTo(178, -7);
    c.lineTo(202, 0);
    c.closePath();
    molten(c, nova ? 2 : 4);
    if (!nova) {
      c.beginPath();
      c.moveTo(2, 0);
      for (let j = 1; j <= 11; j++) c.lineTo(j * 16, Math.sin(i * 34 + j * 71) * (1 + j));
      molten(c, 3);
    }
  }
}

function decal(ink: FurnaceInk, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = paint === cleft ? 1536 : 512;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Lava texture needs Canvas 2D');
  paint(c);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = ink.surface(new T.PlaneGeometry(1, 1, 1, 128), 'ground', 1, map);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function calderaRift(ink: FurnaceInk): ReturnType<typeof decal> {
  const mesh = decal(ink, cleft);
  mesh.renderOrder = 2;
  mesh.position.set(RIFT.x, 0.012, RIFT.z + RIFT.length / 2);
  mesh.scale.set(2 * RIFT.halfWidth, RIFT.length, 1);
  return mesh;
}

export function dangerZone(ink: FurnaceInk, x: number, z: number, nova = false): ReturnType<typeof decal> {
  const mesh = decal(ink, (c) => crater(c, nova));
  mesh.position.set(x, 0.009, z);
  mesh.renderOrder = 2;
  mesh.scale.setScalar(2 * (nova ? NOVA.radius : BOLIDE.radius));
  return mesh;
}
