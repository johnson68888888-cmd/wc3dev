// Paint the deployment chart on the preview worker from the real forest, water, cliff and lane cells.
import { lerp, rng, TAU } from '@wc3dev/core';
import { battleFront, frontRoutes, type MapPoint } from '../data/fronts.ts';
import type { MapSpec } from '../data/map.ts';
import { CAMP, CELL, gBlock, gLevel, HALF, N } from './grid.ts';
import { roadMask } from './terrain-image.ts';

type Pen = OffscreenCanvasRenderingContext2D;
type RGB = readonly [number, number, number];
const ground: Record<number, RGB> = {
  4219: [131, 99, 69],
  3108: [131, 99, 69],
  2026: [99, 117, 70],
  5502: [86, 115, 85],
  8041: [86, 115, 85],
  7304: [67, 106, 64],
  9127: [75, 104, 102],
  11808: [138, 125, 72],
};
function hash(x: number, y: number): number {
  const a = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  const b = Math.imul(a ^ (a >>> 13), 1274126177);
  return ((b ^ (b >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number): number {
  const u = Math.floor(x);
  const v = Math.floor(y);
  return lerp(lerp(hash(u, v), hash(u + 1, v), x - u), lerp(hash(u, v + 1), hash(u + 1, v + 1), x - u), y - v) - 0.5;
}
function slope(h: number, other: number, dark: number, light: number): number {
  if (h === other) return 1;
  return h < other ? dark : light;
}
function paper(c: Pen, n: number, map: MapSpec): void {
  const p = c.createImageData(n, n);
  const levels = new Int8Array(n * n);
  const ice = map.biome === 'snow';
  const grass: RGB = ice ? [163, 187, 196] : (ground[map.seed] ?? ground[2026]);
  const cliff: RGB = ice ? [176, 196, 202] : [112, 96, 83];
  const roads =
    map.start === undefined && map.spawn !== 'pick' ? roadMask(N, map.seed, CAMP.x + HALF, CAMP.z + HALF) : null;
  const trail: RGB = [214, 175, 112];
  const water: RGB = [32, 85, 101];
  const rand = rng(map.seed);
  function tint(i: number): RGB {
    if (gBlock[i] === CELL.water) return water;
    if (gBlock[i] === CELL.cliff) return cliff;
    if (roads?.[i] && gBlock[i] === CELL.free) return trail;
    return grass;
  }
  function pixel(x: number, y: number): void {
    const k = y * n + x;
    const u = (x / n) * 100;
    const v = (y / n) * 100;
    const i = Math.floor((y * N) / n) * N + Math.floor((x * N) / n);
    const a = noise(u * 0.1 + map.seed, v * 0.1);
    const s = noise(u * 0.32, v * 0.32);
    const t = noise(u * 1.8, v * 1.8);
    const h = gBlock[i] === CELL.water ? -1 : gLevel[i];
    levels[k] = h;
    const col = tint(i);
    const near = levels[k - n * 6 - 3] ?? h;
    const up = levels[k - n - 1] ?? h;
    let lum = 0.94 + a * 0.52 + s * 0.36 + t * 0.29 + rand() * 0.11 - (0.3 * ((u - 50) ** 2 + (v - 50) ** 2)) / 5000;
    if (h > 0) lum += 0.08 * h + t * 0.32;
    lum *= slope(h, near, 0.47, 1.2);
    lum *= slope(h, up, 0.7, 1.4);
    if (gBlock[i] === CELL.tree) lum *= 0.66;
    for (let j = 0; j < 3; j++) p.data[k * 4 + j] = col[j] * lum;
    p.data[k * 4 + 3] = 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) pixel(x, y);
  c.putImageData(p, 0, 0);
}
function dot(c: Pen, x: number, y: number, r: number, color: string): void {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = color;
  c.fill();
}
function relief(c: Pen, map: MapSpec): void {
  const ice = map.biome === 'snow';
  const crowns = ice
    ? ['#253741', '#4c646b', '#c9d8db']
    : ['#11231d', '#1d3928', map.seed === 4219 ? '#646137' : '#44623e'];
  const rand = rng(map.seed);
  const zoom = Math.min(2.2, Math.max(0.74, (N / 256) ** 0.56));
  const stride = Math.max(1, Math.floor(N / (126 * zoom)));
  function stamp(x: number, y: number): void {
    if (x >= N || y >= N) return;
    const cell = gBlock[Math.floor(y) * N + Math.floor(x)];
    const u = (x / N) * 100;
    const v = (y / N) * 100;
    const a = (0.35 + rand() * 0.74) / zoom;
    if (cell === CELL.cliff) {
      dot(c, u, v, a, '#0b0b0bb3');
      dot(c, u - 0.14, v - 0.35 / zoom, a * 0.93, ice ? '#bacdd1' : '#a08a74');
      dot(c, u + 0.2, v - 0.1, a * 0.68, ice ? '#788995' : '#69584a');
    }
    if (cell !== CELL.tree) return;
    dot(c, u + a * 0.55, v + 0.35 / zoom, a, '#080d1070');
    for (let j = 0; j < 3; j++) {
      const z = v - j * a * 0.63;
      c.beginPath();
      c.moveTo(u - a * (1 - 0.2 * j), z);
      c.lineTo(u + a * (1 - 0.2 * j), z);
      c.lineTo(u - 0.13, z - a * 1.6);
      c.fillStyle = crowns[j];
      c.fill();
    }
  }
  for (let iz = 0; iz < N; iz += stride)
    for (let ix = 0; ix < N; ix += stride) {
      const x = ix + rand() * stride;
      const y = iz + rand() * stride;
      stamp(x, y);
    }
}
function line(c: Pen, path: MapPoint[], color: string, width: number): void {
  c.beginPath();
  c.moveTo(...path[0]);
  for (let i = 1; i < path.length; i++) c.lineTo(...path[i]);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function route(c: Pen, path: MapPoint[], small: boolean, ice: boolean): void {
  line(c, path, '#22190460', small ? 4 : 2.8);
  line(c, path, ice ? '#d2dbd5ad' : '#c2a573aa', small ? 3 : 2.1);
  line(c, path, '#250902cc', small ? 1.8 : 1);
  if (!small) c.setLineDash([1.2, 0.7]);
  line(c, path, '#ff997a', small ? 1 : 0.5);
  c.setLineDash([]);
  for (let k = 1; k < path.length; k++) {
    const [x, y] = path[k - 1];
    const [a, b] = path[k];
    if (Math.hypot(a - x, b - y) < 12) continue;
    c.save();
    c.translate((a + x) * 0.5, (b + y) * 0.5);
    c.rotate(Math.atan2(b - y, a - x));
    line(
      c,
      [
        [-1.5, -1.4],
        [0.45, 0],
        [-1.5, 1.4],
      ],
      '#ffe3bf',
      small ? 0.92 : 0.64,
    );
    c.restore();
  }
}
export function frontArt(map: MapSpec, small: boolean): ImageData | undefined {
  const f = battleFront(map);

  const n = small ? 360 : Math.max(760, N);
  const c = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true });
  if (!c) return;
  paper(c, n, map);
  c.scale(n / 100, n / 100);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  relief(c, map);
  const shade = c.createRadialGradient(50, 50, 24, 50, 50, 68);
  shade.addColorStop(0, '#0c0b0a08');
  shade.addColorStop(1, '#03040796');
  c.fillStyle = shade;
  c.fillRect(0, 0, 100, 100);
  if (f)
    for (const lane of frontRoutes(map, f)) {
      const points = lane.map(([x, y]): MapPoint => [50 + (x * 100) / N, 50 + (y * 100) / N]);
      route(c, small ? points.slice(0, -1) : points, small, map.biome === 'snow');
    }
  return c.getImageData(0, 0, n, n);
}
