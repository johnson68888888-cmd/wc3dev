// A toe on one raised boot must not pull a whole shank underground as the other knee buckles.
// Estimate contact from the lowest part of the body alone, then move the costume and all sockets with it.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { balance } from './balance.mjs';
import { positions, store } from './tailor.mjs';

const tools = JSON.parse(read('native/bastion/data/bake/holds.json'));
const decode = Float32Array.from({ length: 65536 }, (_, i) => T.DataUtils.fromHalfFloat(i));

// A corner exactly on the boundary may belong to either square. Classify the entire triangle.
function vertices({ g, name, uv, corners }) {
  const border = name === 'ram' ? 0.5 : tools[name] ? 2 / 3 : 0;
  if (!border) return Uint32Array.from({ length: g.n }, (_, i) => 4 * i + 1);
  const onBody = new Uint8Array(g.n);
  for (let i = 0; i < corners.length; i += 3) {
    const a = corners[i];
    const b = corners[i + 1];
    const c = corners[i + 2];
    const glove = name === 'priest' && Math.min(uv[2 * a + 1], uv[2 * b + 1], uv[2 * c + 1]) > 0.50001;
    if (glove || Math.min(uv[2 * a], uv[2 * b], uv[2 * c]) < border - 1e-6) onBody[a] = onBody[b] = onBody[c] = 1;
  }
  const ids = [];
  for (let i = 0; i < g.n; i++) if (onBody[i]) ids.push(i * 4 + 1);
  return Uint32Array.from(ids);
}
export function heightOf(body) {
  const at = body.stride * 60;
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (const id of vertices(body)) {
    const y = decode[body.vat[at + id]];
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return high - low;
}
function lift({ g, stride, vat, name }, frame, up, ids) {
  const start = stride * frame;
  const shift = (i) => {
    vat[i] = T.DataUtils.toHalfFloat(decode[vat[i]] + up);
  };
  if (name === 'ram') for (const id of ids) shift(start + id);
  else for (let i = start + 1; i < start + 4 * g.n; i += 4) shift(i);
  for (const row of g.swings ?? []) {
    if (row[0] === frame) row[2] += up;
    if (row[0] + 1 === frame) row[5] += up;
  }
  for (const anchor of g.anchors?.[frame] ?? []) anchor[1] = +(anchor[1] + up).toFixed(5);
}

export function ground(body, gear, h) {
  const ids = vertices(body);
  const points = new Float32Array(ids.length);
  const levels = [];
  for (let frame = 40; frame <= 59; frame++) {
    const start = frame * body.stride;
    for (let i = 0; i < ids.length; i++) points[i] = decode[body.vat[start + ids[i]]];
    points.sort();
    const toe = points[Math.floor(points.length * 0.0025)];
    const heel = points[Math.floor(points.length * 0.04)];
    const support = Math.min(-toe - 0.007 * h, 0.062 * h - heel);
    levels.push(Math.min(0.136 * h, Math.max(0, support)));
  }
  const raised = levels.some((t) => t > h * 0.004);
  for (const [index, up] of levels.entries()) {
    const neighbor = ((levels[index - 1] ?? up) + (levels[index + 1] ?? up)) * 0.5;
    const amount = Math.min(up * 0.84 + neighbor * 0.16, up + 0.012 * h);
    if (raised && amount > 0) for (const part of [body, ...gear]) lift(part, 40 + index, amount, ids);
  }
  const rolled = balance(body, gear, h);
  return plant(body, ids, h) || raised || rolled;
}

// Bend the last part of a falling leg around its contact with the floor. Subtract at most half the
// distance to the contact from the lift, retaining the thickness of a boot and the tips of jointed legs.
// Work in model space so split vertices on adjacent charts still meet and rigid gear stays rigid.
function heightAt(contacts, x, y, z) {
  let rise = 0;
  for (const p of contacts) {
    if (p.rise <= rise) continue;
    const dx = x - p.x;
    const dy = y - p.y;
    const dz = z - p.z;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < 4 * (p.rise - rise) ** 2) rise = p.rise - Math.sqrt(d) * 0.5;
  }
  return rise;
}

function pins(ids, poses, h) {
  const low = [];
  for (const y of ids) {
    const i = 3 * ((y - 1) >> 2);
    const rise = -poses[i + 1] - 0.003 * h;
    if (rise > h * 0.004) low.push({ x: poses[i], y: poses[i + 1], z: poses[i + 2], rise });
  }
  low.sort((a, b) => b.rise - a.rise);
  const contacts = [];
  for (const p of low) {
    if (heightAt(contacts, p.x, p.y, p.z) < p.rise - h * 0.003) contacts.push(p);
  }
  return contacts;
}

function plant({ g, stride, vat, corners }, ids, h) {
  const source = new Float32Array(g.n * 3);
  const poses = new Float32Array(source.length);
  let moved = false;
  for (let frame = 40; frame <= 59; frame++) {
    const at = stride * frame;
    positions(vat, at, source);
    const contacts = pins(ids, source, h);
    if (!contacts.length) continue;
    moved = true;
    poses.set(source);
    for (const y of ids) {
      const i = 3 * ((y - 1) >> 2);
      if (source[i + 1] > contacts[0].rise) continue;
      poses[i + 1] += heightAt(contacts, source[i], source[i + 1], source[i + 2]);
    }
    store(vat, at, corners, source, poses);
  }
  return moved;
}
