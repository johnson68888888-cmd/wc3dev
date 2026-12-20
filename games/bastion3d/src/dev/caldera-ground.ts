// Draw the fracture once. Reveal it from the contact point without stretching the cracks as the shock travels.
import * as T from 'three/webgpu';
import { BOLIDE, NOVA, RIFT } from '../data/caldera.ts';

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

function crater(c: CanvasRenderingContext2D) {
  const g = c.createRadialGradient(256, 256, 10, 256, 256, 253);
  g.addColorStop(0, '#f3511670');
  g.addColorStop(0.76, '#e6350c45');
  g.addColorStop(0.92, '#e72a0b88');
  g.addColorStop(1, '#ff601000');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  c.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    c.moveTo(245 * Math.cos(a), 245 * Math.sin(a));
    c.arc(0, 0, 245, a, a + 0.485);
    c.moveTo(236 * Math.cos(a), 236 * Math.sin(a));
    c.lineTo(204 * Math.cos(a + 0.05), 204 * Math.sin(a + 0.05));
    c.lineTo(153 * Math.cos(a), 153 * Math.sin(a));
  }
  molten(c, 11);
}

function decal(paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = paint === cleft ? 1536 : 512;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Lava texture needs Canvas 2D');
  paint(c);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1, 1, 128), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function calderaRift(): T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> {
  const mesh = decal(cleft);
  mesh.position.set(RIFT.x, 0.012, RIFT.z + RIFT.length / 2);
  mesh.scale.set(2 * RIFT.halfWidth, RIFT.length, 1);
  return mesh;
}

export function dangerZone(x: number, z: number, nova = false): T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> {
  const mesh = decal(crater);
  mesh.position.set(x, 0.009, z);
  mesh.scale.setScalar(2 * (nova ? NOVA.radius : BOLIDE.radius));
  return mesh;
}
