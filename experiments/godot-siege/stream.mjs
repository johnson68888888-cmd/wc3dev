// One local simulation supplies 20 Hz MultiMesh buffers. The standalone viewer can replay the same buffers offline.

import { spawn } from 'node:child_process';
import { closeSync, openSync, readFileSync as read, writeFileSync as write, writeSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import * as sim from '../../shots/duel/fight.mjs';

const dir = 'shots/duel/';
const data = `${dir}data/`;
const save = read(`${dir}battle.bin`);
const scenario = JSON.parse(read(`${data}scenario.json`));
const { Z, SOL, ZS, ARENA } = sim;
const names = ['walker-a', 'walker-b', 'runner', 'fatty', 'guardsman', 'hammer-guard', 'ranger-unit', 'sniper'];
const channels = names.map(() => []);
function setup() {
  if (sim.reset(save) !== scenario.hash) throw Error('Initial state');
  for (const c of channels) c.length = 0;
  for (let i = 0; i < 10000; i++) channels[Z.type[i] ? Z.type[i] + 1 : +(Z.vr[i] > 0.5)].push(i);
  for (let i = 0; i < 4000; i++) channels[4 + (i % 4)].push(i);
}
setup();
const spec = names.map((name, i) => ({ name, n: channels[i].length }));
console.log(spec);

import { lines } from './contact.mjs';
import { observe } from './cpu.mjs';

const bytes = (14096 * 16 + 4) * 4;
const slots = Array.from({ length: 4 }, () => new Float32Array(bytes / 4));
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => {
  const v = clamp(x);
  return v * v * (3 - 2 * v);
};
const { sin, cos, PI, min, max, hypot } = Math;
function lift(s, age, slab, jaws) {
  let up = sim.airOf(s, ARENA.time);
  if (slab && age > 1.3 && age < 2.87) {
    const x = s.x - slab.x * 0.68;
    const z = s.z - slab.z * 0.68;
    if (
      Math.abs(x * cos(slab.yaw) - z * sin(slab.yaw)) < 3.128 &&
      Math.abs(x * sin(slab.yaw) + z * cos(slab.yaw)) < 5.712
    )
      up = max(up, 0.68 * (0.42 * smooth((age - 1.35) / 0.8) + 7.08 * (1 - Math.exp(-max(0, age - 2.26) * 13))));
  }
  if (jaws && age < 3.07) {
    const r = hypot(s.x - jaws.x * 0.6, s.z - jaws.z * 0.6);
    if (r < 3.96) up -= 0.63 * smooth((age - 1.67) / 1.21) * (1 - 0.5 * (r / 3.96) ** 2);
  }
  return up;
}
function fill(a, p, x, y, z, yaw, sc, mode, phase, prevX, prevZ, flash) {
  const c = cos(yaw) * sc;
  const s = sin(yaw) * sc;
  a[p] = c;
  a[p + 2] = s;
  a[p + 3] = x;
  a[p + 5] = sc;
  a[p + 7] = y;
  a[p + 8] = -s;
  a[p + 10] = c;
  a[p + 11] = z;
  a[p + 12] = 20 * mode + 19 * clamp(phase);
  a[p + 13] = prevX - x;
  a[p + 14] = prevZ - z;
  a[p + 15] = flash;
}
function walker(a, p, j, i, t) {
  const x = Z.x[j];
  const z = Z.z[j];
  const m = Z.mode[j];
  const phase = m === 0 ? Z.ph[j] / (2 * PI) : m === 1 ? Z.mt[j] / 1.1 + Z.vr[j] : t / 3 + Z.vr[j];
  fill(
    a,
    p,
    x,
    sim.groundY(x, z),
    z,
    Z.yaw[j],
    Z.sc[j],
    m,
    phase % 1,
    i ? Z.px[j] : x,
    i ? Z.pz[j] : z,
    max(0, 1 - (sim.G.time - Z.hitT[j]) / 0.16),
  );
}
function guard(a, p, j, k, i, t, slab, jaws) {
  const s = SOL[j];
  const m = s.mode;
  const age = s.shotT;
  const phase =
    m === 0 ? s.ph / (2 * PI) : m === 1 ? min(0.999, age / max(0.001, age + max(0, s.cd))) + 0.55 : t / 6 + s.vr;
  fill(
    a,
    p,
    s.x,
    sim.groundY(s.x, s.z) + lift(s, t, slab, jaws),
    s.z,
    s.yaw - (k === 5 ? PI / 2 : 0),
    s.def.sc,
    m,
    phase % 1,
    i ? s.px : s.x,
    i ? s.pz : s.z,
    0,
  );
  return +s.alive;
}
function packet(i, cost) {
  const a = slots[i % 4];
  const t = i / 20;
  const slab = ARENA.omens.find((o) => o.kind === 'uproot');
  const jaws = ARENA.omens.find((o) => o.kind === 'jaws');
  let p = 4;
  let alive = 0;
  for (let k = 0; k < 8; k++) {
    for (const j of channels[k]) {
      if (k < 4) {
        walker(a, p, j, i, t);
      } else {
        alive += guard(a, p, j, k, i, t, slab, jaws);
      }
      p += 16;
    }
  }
  if (alive !== 4000 || ZS.active < 10000) throw Error('Insufficient troops');
  lines(a, p, i);
  let ordinary = 0;
  for (let j = 0; j < Z.n; j++) if (Z.rank[j] === 0 && Z.state[j] === 1) ordinary++;
  if (ordinary !== 10000) throw Error(`Ordinary population changed ${ordinary}`);
  a[0] = i;
  a[1] = cost;
  a[2] = ordinary;
  a[3] = alive;
  return Buffer.from(a.buffer);
}
function verify() {
  if (sim.info().hash !== scenario.six.hash) throw Error('Invalid finish');
}
function offline() {
  const file = openSync(`${data}units.bin`, 'w');
  write(`${data}groups.json`, JSON.stringify(spec));
  for (let i = 0; i <= 120; i++) {
    if (i) sim.advance();
    const data = packet(i, 0);
    if (!slots[i % 4].every(Number.isFinite)) throw Error(`Nonfinite buffer ${i}`);
    writeSync(file, data);
  }
  closeSync(file);
  verify();
  console.log('120 steps', sim.info());
}
function preheat() {
  for (let i = 0; i < 120; i++) {
    sim.advance();
    packet(i + 1, 0);
  }
  verify();
  setup();
}
async function bench(name, order) {
  const records = [];
  preheat();
  const server = createServer({ allowHalfOpen: false }, (sock) => {
    sock.setNoDelay(true);
    let pending = false;
    sock.on('data', (command) => {
      if (command[0] === 82) {
        setup();
        sock.write(packet(0, 0));
        return;
      }
      if (command[0] !== 71 || pending) throw Error('Unexpected trial');
      pending = true;
      const start = performance.now();
      const times = [];
      const done = observe();
      const run = () => {
        const step = times.length + 1;
        const t = performance.now();
        sim.advance();
        const ms = performance.now() - t;
        sock.write(packet(step, ms));
        times.push([ms, performance.now() - t, ZS.active]);
        if (step < 120) setTimeout(run, max(0, start + (step + 1) * 50 - performance.now()));
        else {
          pending = false;
          verify();
          records.push({ times, end: sim.info(), load: done() });
          write(`${dir + name}-sim.json`, JSON.stringify(records));
        }
      };
      setTimeout(run, 50);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const child = spawn(
    'godot_console.exe',
    [
      '--path',
      path.resolve('experiments/godot-siege/game'),
      '--disable-vsync',
      '--',
      'live',
      path.resolve(dir),
      name,
      order,
      String(server.address().port),
    ],
    { windowsHide: true, stdio: 'inherit' },
  );
  const code = await new Promise((r) => child.on('exit', r));
  server.close();
  if (code !== 0 || records.length !== order.length) throw Error('Incomplete measurement');
}
if (process.argv[2]) await bench(process.argv[2], process.argv[3] || '101');
else offline();
