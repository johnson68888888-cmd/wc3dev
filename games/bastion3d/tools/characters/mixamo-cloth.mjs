// Keep distant parts of a folded robe and back appendages out of the hand chains.
import { weights } from './mixamo-source.mjs';

function graph(raw, index, slots) {
  const vertices = new Map();
  const nodes = raw.map(([p], i) => {
    const key = p.join();
    if (!vertices.has(key)) vertices.set(key, { p, rows: new Set(), near: new Set(), value: slots[index[i]] });
    const n = vertices.get(key);
    n.rows.add(index[i]);
    return n;
  });
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    const b = nodes[i % 3 === 2 ? i - 2 : i + 1];
    a.near.add(b);
    b.near.add(a);
  }
  return [...vertices.values()];
}
function split(nodes) {
  const pool = new Set(nodes.filter((n) => n.p[1] < 0.618));
  while (pool.size) {
    const list = connected(pool);
    const bottom = Math.min(...list.map((n) => n.p[1]));
    const back = Math.max(...list.map((n) => n.p[2])) < 0;
    const role = bottom < 0.05 ? 'base' : back || bottom < 0.29 ? 'wing' : 'limb';
    for (const v of list) v.role = role;
  }
}
function forearm(x, y, z) {
  return Math.abs(x) > 0.153 && z > 0.086 && y > 0.408 && y < 0.574;
}
function inWing(v, x, y, z) {
  return v.role !== 'base' && (v.role === 'wing' || (y > 0.61 && z < -0.016 && Math.abs(x) > 0.105));
}
function isolate(v, id) {
  const [x, y, z] = v.p;
  const left = x > 0 ? 'Left' : 'Right';
  const wing = id === '19C';
  const leader = id === '18C';
  if (wing && forearm(x, y, z)) {
    const hand = Math.min(1, Math.max(0, (0.579 - y) * 18));
    v.value = weights([
      [`${left}Hand`, hand],
      [`${left}ForeArm`, 1 - hand],
    ]);
    return;
  }
  if ((wing || leader) && inWing(v, x, y, z)) {
    v.value = [[wing ? (x > 0 ? 'WingL' : 'WingR') : 'Spine2', 1]];
  } else if (v.role === 'base' && y < 0.609 && wing) {
    drape(v, x, y, z, left);
  } else if (v.role === 'base' && ['18C', '17B', '11A'].includes(id)) {
    skirt(v, x, y);
  }
}
export function diffuse(id, raw, index, slots) {
  const nodes = graph(raw, index, slots);
  split(nodes);
  const passes =
    {
      '19C': 13,
      '18C': 8,
      '17B': 5,
      '14B': 6,
      '13A': 7,
      '15B': 8,
      '01A': 6,
      '00C': 4,
      '12C': 5,
      '03C': 5,
      '16C': 5,
      '11A': 3,
      '02C': 2,
    }[id] ?? 0;
  if (!passes) return;
  for (const n of nodes) isolate(n, id);
  for (let i = 0; i < passes; i++) {
    for (const n of nodes) {
      spread(n);
    }
    for (const n of nodes) n.value = n.next;
  }
  relax(nodes, ['16C', '17B', '18C'].includes(id));
  for (const n of nodes) for (const i of n.rows) slots[i] = n.value;
}
function limitJump(a, b, ceremonial) {
  const length = Math.hypot(...a.p.map((v, i) => v - b.p[i]));
  // Prevent stretching at sleeve seams on the larger figures.
  return ceremonial && a.p[1] > 0.22 && a.p[1] < 0.82 ? 0.105 + 3.3 * length : 0.24 + 5 * length;
}
function relax(nodes, ceremonial) {
  for (let pass = 0; pass < 6; pass++) {
    for (const a of nodes)
      for (const b of a.near) {
        const delta = new Map(a.value);
        for (const [j, w] of b.value) delta.set(j, (delta.get(j) ?? 0) - w);
        const jump = [...delta.values()].reduce((t, v) => t + Math.abs(v), 0);
        const max = limitJump(a, b, ceremonial);
        if (jump <= max) continue;
        const gain = 0.46 * (1 - max / jump);
        const blend = (v, t) => v.map(([j, w]) => [j, w * t]);
        const na = weights([...blend(a.value, 1 - gain), ...blend(b.value, gain)]);
        b.value = weights([...blend(b.value, 1 - gain), ...blend(a.value, gain)]);
        a.value = na;
      }
  }
}

function connected(pool) {
  const list = [pool.values().next().value];
  pool.delete(list[0]);
  for (const v of list) for (const p of v.near) if (pool.delete(p)) list.push(p);

  return list;
}

function drape(v, x, y, z, left) {
  const distance = Math.min(1, Math.abs(x) * 8);
  const leg = Math.min(1, Math.max(0, (0.56 - y) * 3.5));
  const influence = distance * leg * Math.min(1, Math.max(0.09, (z + 0.09) * 6)) * (Math.abs(x) > 0.235 ? 0.23 : 0.95);
  const shin = Math.max(0, Math.min(1, (0.39 - y) * 6));
  const foot =
    Math.min(1, Math.max(0, (0.18 - y) * 8)) *
    Math.min(1, Math.max(0, (0.226 - Math.abs(x)) * 17)) *
    Math.min(1, Math.max(0, (z + 0.055) * 12));
  v.value = weights([
    ['Hips', (1 - foot) * (1 - influence)],
    [`${left}UpLeg`, (1 - foot) * influence * (1 - shin)],
    [`${left}Leg`, (1 - foot) * influence * shin],
    ...v.value.map(([k, w]) => [k, w * foot]),
  ]);
}

function skirt(v, x, y) {
  const blend = Math.min(0.83, Math.max(0, (0.105 - Math.abs(x)) * 8)) * (y < 0.05 ? 0.32 : 1);
  const filtered = v.value.filter(([j]) => !/Arm|Hand|Shoulder/.test(j));
  v.value = weights([...filtered.map(([j, w]) => [j, w * (1 - blend)]), ['Hips', blend || Number(!filtered.length)]]);
}

function spread(n) {
  const weight = n.role === 'limb' || n.p[1] < 0.08 ? 0.19 : 0.62;
  const list = n.value.map(([j, w]) => [j, w * (1 - weight)]);
  for (const b of n.near) for (const [j, w] of b.value) list.push([j, (weight * w) / n.near.size]);
  n.next = weights(list);
}
