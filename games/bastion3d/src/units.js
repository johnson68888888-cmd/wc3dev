// soldiers: orders, A* movement, shooting, death and infection, barracks training.
import './upgrade.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { angDiff, TAU } from '@wc3dev/core';
import { crowdMat } from './util.js';
import { scene } from './render.js';
import { blockedAt, cellIdx, cx2w, N } from './grid.ts';
import { astar, nearestFree } from './flow.js';
import { Crowd, rangerGeo, sniperGeo, SPIV } from './models.js';
import { _dummy, blobPush, hpPush } from './fx.js';
import { fireProj } from './projectiles.ts';
import { SR } from './sim-rng.ts';
import { E, EV } from './events.ts';
import { inView, Z, zEach, zNearest, zSpawn, ZT } from './zombies.js';
import { BLD } from './buildings.js';
import { G } from './game.js';
export const UDEF = {
  ranger: {
    key: 'ranger',
    name: '游侠',
    hk: 'Z',
    gold: 40,
    wood: 0,
    pop: 1,
    hp: 120,
    range: 12,
    dmg: 10,
    rate: 0.9,
    spd: 3.6,
    bt: 6,
    desc: '射程 12，伤害 10，每 0.9 秒一箭。',
    tint: [1.1, 1.1, 1.1],
    sc: 1.15,
  },
  sniper: {
    key: 'sniper',
    name: '狙击手',
    hk: 'X',
    gold: 80,
    wood: 20,
    pop: 2,
    hp: 90,
    range: 20,
    dmg: 45,
    rate: 2.2,
    spd: 3.2,
    bt: 9,
    desc: '射程 20，伤害 45，每 2.2 秒一发。',
    tint: [1.1, 1.1, 1.1],
    sc: 1.18,
  },
};
/** Unit kinds in UDEF order (event payloads carry the index). */
export const UNIT_KEYS = Object.keys(UDEF);
export const SOL = []; // slots are reused; zombies keep slot indices as targets
let solNextId = 1;
/** Removes every soldier and restarts ids (new game). */
export function uClear() {
  SOL.length = 0;
  sel.units.clear();
  sel.b = null;
  solNextId = 1;
}
export const sel = { units: new Set(), b: null };
export function uSpawn(key, x, z) {
  let k = SOL.findIndex((s) => !s.alive && !s.dying);
  const def = UDEF[key];
  const s = {
    id: solNextId++,
    def,
    x,
    z,
    yaw: Math.PI,
    hp: def.hp,
    alive: true,
    dying: false,
    path: null,
    pi: 0,
    cd: SR.units() * 0.5,
    mode: 3,
    mt: 0,
    ph: SR.units() * TAU,
    vr: SR.units(),
    shotT: 9,
    hitT: -99,
    vx: 0,
    vz: 0,
    tid: -1,
    tzi: -1,
    stuck: 0,
    gx: x,
    gz: z,
  };
  if (k < 0) {
    k = SOL.length;
    SOL.push(s);
  } else SOL[k] = s;
  s.slot = k;
  return s;
}
export function popUsed() {
  let n = 0;
  for (const s of SOL) if (s.alive) n += s.def.pop;
  for (const b of BLD) if (b.alive) for (const q of b.queue) n += UDEF[q].pop;
  return n;
}
export function uDamage(s, dmg) {
  if (!s.alive) return;
  s.hp -= dmg;
  s.hitT = G.time;
  EV.emit(E.soldierHit, s.x, 1.2, s.z);
  if (s.hp <= 0) {
    s.alive = false;
    s.dying = true;
    s.mt = 0;
    s.mode = 2;
    sel.units.delete(s);
    G.deaths++;
  }
}
// order a group to move (attack-move) to (x,z) in a loose grid formation
export function uOrder(units, x, z) {
  const list = [...units].filter((s) => s.alive);
  if (!list.length) return;
  const n = list.length,
    cols = Math.ceil(Math.sqrt(n)),
    sp = 1.3;
  // average facing from group centre to target, formation perpendicular to it
  let mx = 0,
    mz = 0;
  for (const s of list) {
    mx += s.x;
    mz += s.z;
  }
  mx /= n;
  mz /= n;
  const a = Math.atan2(x - mx, z - mz),
    ca = Math.cos(a),
    sa = Math.sin(a);
  // sort soldiers by their lateral position so paths cross less
  list.sort((p, q) => (p.x - mx) * ca - (p.z - mz) * sa - ((q.x - mx) * ca - (q.z - mz) * sa));
  list.forEach((s, i) => {
    const r = Math.floor(i / cols),
      c = i % cols,
      ox = (c - (cols - 1) / 2) * sp,
      oz = -r * sp;
    let tx = x + ox * ca + oz * sa,
      tz = z - ox * sa + oz * ca;
    if (blockedAt(tx, tz)) {
      const c2 = cellIdx(tx, tz),
        f = c2 >= 0 ? nearestFree(c2) : -1;
      if (f >= 0) {
        tx = cx2w(f % N);
        tz = cx2w((f / N) | 0);
      } else {
        tx = x;
        tz = z;
      }
    }
    s.path = astar(s.x, s.z, tx, tz);
    s.pi = 0;
    s.gx = tx;
    s.gz = tz;
    s.tid = -1;
    s.stuck = 0;
  });
}
let markerT = 9;
const marker = new THREE.Mesh(
  new THREE.RingGeometry(0.55, 0.75, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.2, 0.5), transparent: true, depthWrite: false }),
);
marker.visible = false;
scene.add(marker);
export function fxMarker(x, z) {
  marker.position.set(x, 0.08, z);
  markerT = 0;
  marker.visible = true;
}

export function uUpdate(dt) {
  for (const s of SOL) {
    if (s.dying) {
      s.mt += dt;
      if (s.mt > 2.2) {
        // infection: the body rises as a walker
        s.dying = false;
        zSpawn(0, s.x, s.z, true);
        G.infected++;
        EV.emit(E.soldierRise, s.x, 0.5, s.z);
      }
      continue;
    }
    if (!s.alive) continue;
    const def = s.def;
    s.cd -= dt;
    s.shotT += dt;
    // target: keep the current one while valid and in range, else nearest in range
    let zi = -1;
    if (s.tid > 0) {
      const i = s.tzi < Z.n && Z.id[s.tzi] === s.tid ? s.tzi : -1;
      if (i >= 0 && Z.state[i] < 2 && Math.hypot(Z.x[i] - s.x, Z.z[i] - s.z) <= def.range + ZT[Z.type[i]].rad) zi = i;
    }
    if (zi < 0 && (s.cd <= 0 || !s.path)) {
      zi = zNearest(s.x, s.z, def.range);
      s.tid = zi >= 0 ? Z.id[zi] : -1;
      s.tzi = zi;
    }
    const moving = s.path && s.pi < s.path.length;
    if (zi >= 0) {
      // stop and shoot (attack-move)
      const ex = Z.x[zi] - s.x,
        ez = Z.z[zi] - s.z,
        want = Math.atan2(ex, ez);
      s.yaw += angDiff(s.yaw, want) * Math.min(1, dt * 10);
      s.vx *= 0.6;
      s.vz *= 0.6;
      if (s.cd <= 0 && Math.abs(angDiff(s.yaw, want)) < 0.35) {
        s.cd = def.rate;
        s.shotT = 0;
        fireProj(
          s.x + Math.sin(s.yaw) * 0.4,
          1.35,
          s.z + Math.cos(s.yaw) * 0.4,
          zi,
          def.dmg,
          def.key === 'sniper' ? { spd: 70, arc: 0.3, scale: 1.3 } : { spd: 45 },
        );
        if (def.key === 'sniper') EV.emit(E.sniperShot, s.x + Math.sin(s.yaw) * 0.7, 1.35, s.z + Math.cos(s.yaw) * 0.7);
      }
      s.mode = 1;
    } else if (moving) {
      const [wx, wz] = s.path[s.pi];
      let dx = wx - s.x,
        dz = wz - s.z;
      const d = Math.hypot(dx, dz);
      if (d < (s.pi === s.path.length - 1 ? 0.15 : 0.5)) {
        s.pi++;
        s.stuck = 0;
      } else {
        dx /= d;
        dz /= d;
        const sp = Math.min(def.spd, d * 4 + 0.5),
          a = Math.min(1, dt * 10);
        s.vx += (dx * sp - s.vx) * a;
        s.vz += (dz * sp - s.vz) * a;
        s.yaw += angDiff(s.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
      }
      s.mode = 0;
    } else {
      s.vx *= 0.5;
      s.vz *= 0.5;
      s.mode = 3;
      s.path = null;
    }
    // separation from other soldiers, then sliding collision
    let px = 0,
      pz = 0;
    for (const o of SOL) {
      if (o === s || !o.alive) continue;
      const dx = s.x - o.x,
        dz = s.z - o.z,
        d2 = dx * dx + dz * dz;
      if (d2 < 0.49 && d2 > 1e-6) {
        const d = Math.sqrt(d2),
          p = ((0.7 - d) / d) * 0.5;
        px += dx * p;
        pz += dz * p;
      }
    }
    // zombies push soldiers a little (and soldiers can't walk through crowds)
    zEach(s.x, s.z, 1.2, (j, d2) => {
      if (Z.state[j] === 2) return;
      const rr = 0.3 + ZT[Z.type[j]].rad;
      if (d2 < rr * rr && d2 > 1e-6) {
        const d = Math.sqrt(d2),
          p = ((rr - d) / d) * 0.5;
        px += (s.x - Z.x[j]) * p;
        pz += (s.z - Z.z[j]) * p;
      }
    });
    const pl = Math.hypot(px, pz),
      pm = 2.5 * dt + 0.02;
    if (pl > pm) {
      px *= pm / pl;
      pz *= pm / pl;
    }
    const ox = s.x,
      oz = s.z,
      mx = s.vx * dt + px,
      mz = s.vz * dt + pz,
      r = 0.28;
    let nx = s.x + mx;
    if (blockedAt(nx + Math.sign(mx) * r, s.z + r * 0.7) || blockedAt(nx + Math.sign(mx) * r, s.z - r * 0.7)) nx = s.x;
    let nz = s.z + mz;
    if (blockedAt(nx + r * 0.7, nz + Math.sign(mz) * r) || blockedAt(nx - r * 0.7, nz + Math.sign(mz) * r)) nz = s.z;
    if (blockedAt(nx, nz) && !blockedAt(ox, oz)) {
      nx = ox;
      nz = oz;
    }
    if (blockedAt(nx, nz)) {
      const c = cellIdx(nx, nz),
        f = c >= 0 ? nearestFree(c) : -1;
      if (f >= 0) {
        nx = cx2w(f % N);
        nz = cx2w((f / N) | 0);
      }
    }
    s.x = nx;
    s.z = nz;
    const mv = Math.hypot(nx - ox, nz - oz);
    s.ph += (mv * TAU) / 1.6;
    if (moving && s.mode === 0) {
      if (mv < def.spd * dt * 0.15) {
        s.stuck += dt;
        if (s.stuck > 1.5) {
          s.path = astar(s.x, s.z, s.gx, s.gz);
          s.pi = 0;
          s.stuck = 0;
          if (!s.path) s.path = null;
        }
      } else s.stuck = 0;
    }
  }
  // barracks training
  for (const b of BLD) {
    if (!b.alive || !b.done || !b.queue.length) continue;
    const def = UDEF[b.queue[0]];
    b.qt += dt;
    if (b.qt >= def.bt) {
      b.qt = 0;
      b.queue.shift();
      const s = uSpawn(def.key, b.x, b.z + b.def.w / 2 + 0.8);
      const rx = b.rally ? b.rally[0] : b.x + (SR.units() - 0.5) * 3,
        rz = b.rally ? b.rally[1] : b.z + b.def.w / 2 + 2.5 + SR.units() * 1.5;
      s.path = astar(s.x, s.z, rx, rz);
      s.pi = 0;
      s.gx = rx;
      s.gz = rz;
      EV.emit(E.trained, s.x, 0, s.z, 0, UNIT_KEYS.indexOf(def.key));
    }
  }
  if (markerT < 1) {
    markerT += dt * 1.6;
    marker.scale.setScalar(1 + markerT * 0.6);
    marker.material.opacity = 1 - markerT;
  } else marker.visible = false;
}
/** Why barracks b can't train a `key` unit now, or ''. */
export function trainCheck(b, key) {
  const def = UDEF[key];
  if (!def || !b || !b.alive || !b.done || b.def.key !== 'barracks') return '无法训练';
  if (b.queue.length >= 6) return '队列已满';
  if (G.gold < def.gold || G.wood < def.wood) return '资源不足';
  if (popUsed() + def.pop > G.popCap) return '人口不足，请建造民居';
  return '';
}
export function trainApply(b, key) {
  const def = UDEF[key];
  G.gold -= def.gold;
  G.wood -= def.wood;
  b.queue.push(key);
}

// ---------------------------------------------------------------- rendering
const solMat = crowdMat({
  kind: 1,
  piv: SPIV,
  atk: 0.9,
  ns: 9,
  bump: 0.002,
  vary: 0.4,
  veins: false,
  rim: [0.14, 0.11, 0.06],
});
const solCrowds = { ranger: new Crowd(rangerGeo, solMat, 400), sniper: new Crowd(sniperGeo, solMat, 400) };
const ringMax = 400;
const ringMesh = new THREE.InstancedMesh(
  new THREE.RingGeometry(0.42, 0.52, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.5, 2.0, 0.45),
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  }),
  ringMax,
);
ringMesh.frustumCulled = false;
ringMesh.count = 0;
ringMesh.renderOrder = 3;
scene.add(ringMesh);
export function uRender() {
  for (const k in solCrowds) solCrowds[k].begin();
  let rn = 0;
  for (const s of SOL) {
    if (!s.alive && !s.dying) continue;
    if (!inView(s.x, 1, s.z, 2)) continue;
    const t = s.def.tint,
      mt = s.mode === 1 ? Math.min(s.shotT, 0.85) : s.mt;
    blobPush(s.x, s.z, 0.5);
    solCrowds[s.def.key].push(
      s.x,
      0,
      s.z,
      s.yaw,
      s.def.sc,
      s.ph,
      s.mode,
      mt,
      s.mode === 1 ? 0 : s.vr,
      t[0],
      t[1],
      t[2],
    );
    if (s.alive) {
      if (s.hp < s.def.hp) hpPush(s.x, 2.05, s.z, 0.8, s.hp / s.def.hp);
      if (sel.units.has(s) && rn < ringMax) {
        _dummy.position.set(s.x, 0.06, s.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        ringMesh.setMatrixAt(rn++, _dummy.matrix);
      }
    }
  }
  if (sel.b && sel.b.alive && rn < ringMax) {
    const w = sel.b.def.w;
    _dummy.position.set(sel.b.x, 0.06, sel.b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(w * 0.95 + 0.4);
    _dummy.updateMatrix();
    ringMesh.setMatrixAt(rn++, _dummy.matrix);
  }
  ringMesh.count = rn;
  ringMesh.instanceMatrix.needsUpdate = true;
  for (const k in solCrowds) solCrowds[k].end();
}
