// Building sim: placement, construction, towers, sawmills, territory, damage, destruction. No three / DOM.
import './zombies.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import { gBld, gBlock, gClaim, HALF, inMap, LAYOUT, N, terrData } from './grid.ts';
import { BDEF } from './data/buildings.ts';
import { FLOW } from './flow.js';
import { fireProj } from './projectiles.ts';
import { SR } from './sim-rng.ts';
import { E, EV } from './events.ts';
import { Z, zEach, zNearest, zNearestExcept, zSpawn } from './zombies.js';
import { repairStep } from './upgrade.js';
import { G, gameOver } from './game.js';
export const BLD = []; // index = building id; destroyed buildings stay as {alive:false}

// ---------------------------------------------------------------- placement
export function footprint(def, x, z) {
  // x,z = world center; returns top-left cell + cells
  const w = def.w,
    ix0 = Math.round(x + HALF - w / 2),
    iz0 = Math.round(z + HALF - w / 2),
    cells = [];
  for (let dz = 0; dz < w; dz++)
    for (let dx = 0; dx < w; dx++) cells.push(inMap(ix0 + dx, iz0 + dz) ? (iz0 + dz) * N + ix0 + dx : -1);
  return { ix0, iz0, cells, cx: ix0 - HALF + w / 2, cz: iz0 - HALF + w / 2 };
}
export function canAfford(def, n = 1) {
  return G.gold >= def.gold * n && G.wood >= def.wood * n;
}
// returns '' if ok, else a reason
export function placeCheck(def, fp, ignoreCost = false) {
  for (const c of fp.cells) {
    if (c < 0) return '超出地图';
    if (gBlock[c] === 1) return '有树木';
    if (gBlock[c] === 2) return '被占用';
    if (def.key !== 'cc' && !terrData[c]) return '不在领地内';
  }
  // no zombies standing on it
  let blocked = false;
  zEach(fp.cx, fp.cz, def.w * 0.75 + 0.5, (i) => {
    if (Z.state[i] < 2 && Math.abs(Z.x[i] - fp.cx) < def.w / 2 + 0.3 && Math.abs(Z.z[i] - fp.cz) < def.w / 2 + 0.3)
      blocked = true;
  });
  if (blocked) return '有僵尸';
  if (!ignoreCost && !canAfford(def)) return '资源不足';
  return '';
}
export function placeBuilding(key, x, z, instant = false) {
  const def = BDEF[key],
    fp = footprint(def, x, z);
  const b = {
    id: BLD.length,
    def,
    x: fp.cx,
    z: fp.cz,
    cells: fp.cells,
    hp: instant ? def.hp : Math.max(1, def.hp * 0.1),
    mhp: def.hp,
    lv: 1,
    st: def,
    rep: 0,
    alive: true,
    done: instant,
    prog: instant ? 1 : 0,
    cd: 0,
    hitT: -99,
    trees: [],
    woodRate: 0,
    queue: [],
    qt: 0,
    rally: null,
    aimYaw: 0,
    shotT: -99,
  };
  BLD.push(b);
  for (const c of fp.cells) {
    gBlock[c] = 2;
    gBld[c] = b.id;
  }
  LAYOUT.ver++;
  if (def.wall) LAYOUT.wallVer++;
  if (!instant) EV.emit(E.placed, b.x, 0, b.z, 0, b.id);
  else onBuildingDone(b);
  FLOW.dirty = true;
  return b;
}
function onBuildingDone(b) {
  b.done = true;
  b.prog = 1;
  b.hp = Math.max(b.hp, b.mhp * (b.hpAtDone ?? 1));
  if (b.def.wall) LAYOUT.wallVer++;
  if (b.def.key === 'saw') sawClaim(b);
  if (b.def.terr) territoryUpdate();
  G.dirtyEco = true;
}
export function sawPreview(x, z, ignore = -1) {
  // trees in range not claimed by another sawmill
  let n = 0;
  const ix = Math.floor(x + HALF),
    iz = Math.floor(z + HALF);
  for (let dz = -9; dz <= 9; dz++)
    for (let dx = -9; dx <= 9; dx++) {
      if (dx * dx + dz * dz > 81 || !inMap(ix + dx, iz + dz)) continue;
      const c = (iz + dz) * N + ix + dx;
      if (gBlock[c] === 1 && (gClaim[c] < 0 || gClaim[c] === ignore)) n++;
    }
  return n;
}
function sawClaim(b) {
  const ix = Math.floor(b.x + HALF),
    iz = Math.floor(b.z + HALF);
  b.trees = [];
  for (let dz = -9; dz <= 9; dz++)
    for (let dx = -9; dx <= 9; dx++) {
      if (dx * dx + dz * dz > 81 || !inMap(ix + dx, iz + dz)) continue;
      const c = (iz + dz) * N + ix + dx;
      if (gBlock[c] === 1 && gClaim[c] < 0 && b.trees.length < 32) {
        gClaim[c] = b.id;
        b.trees.push(c);
      }
    }
  b.woodRate = Math.min(8, Math.floor(b.trees.length / 4));
}
export function territoryUpdate() {
  terrData.fill(0);
  for (const b of BLD) {
    if (!b.alive || !b.done || !b.def.terr) continue;
    const r = b.def.terr + b.def.w / 2,
      ix = Math.floor(b.x + HALF),
      iz = Math.floor(b.z + HALF),
      R2 = r * r;
    for (let dz = -Math.ceil(r); dz <= r; dz++)
      for (let dx = -Math.ceil(r); dx <= r; dx++) {
        if (dx * dx + dz * dz > R2 || !inMap(ix + dx, iz + dz)) continue;
        terrData[(iz + dz) * N + ix + dx] = 255;
      }
  }
  LAYOUT.terrVer++;
}

// ---------------------------------------------------------------- damage / destruction
export function bDamage(b, dmg) {
  if (!b.alive) return;
  b.hp -= dmg;
  b.hitT = G.time;
  if (b.def.wall) LAYOUT.wallVer++;
  EV.emit(E.bldHit, b.x, 0, b.z, dmg, b.id);
  if (b.def.wall && b.mhp - b.hp > 0) FLOW.soft = true; // wall cost depends on hp
  if (b.hp <= 0) bDestroy(b);
}
export function bDestroy(b, quiet = false) {
  if (!b.alive) return;
  b.alive = false;
  b.hp = 0;
  for (const c of b.cells) {
    gBlock[c] = 0;
    gBld[c] = -1;
  }
  LAYOUT.ver++;
  for (const c of b.trees) if (gClaim[c] === b.id) gClaim[c] = -1;
  b.trees = [];
  if (b.def.wall) LAYOUT.wallVer++;
  FLOW.dirty = true;
  if (b.done && b.def.terr) territoryUpdate();
  G.dirtyEco = true;
  if (quiet) return;
  EV.emit(E.bldDestroyed, b.x, 0, b.z, 0, b.id);
  if (b.def.key === 'house') {
    for (let k = 0; k < 4; k++) zSpawn(0, b.x + (SR.buildings() - 0.5) * 2.4, b.z + (SR.buildings() - 0.5) * 2.4, true);
    G.infected += 4;
  } else if (b.def.key === 'cc') gameOver(false);
}

// ---------------------------------------------------------------- per-frame update
export function bUpdate(dt) {
  for (const b of BLD) {
    if (!b.alive) continue;
    const def = b.def;
    if (!b.done) {
      b.prog = Math.min(1, b.prog + dt / def.bt);
      b.hp = Math.min(b.mhp, b.hp + (b.mhp * 0.9 * dt) / def.bt);
      if (def.wall) LAYOUT.wallVer++;
      if (b.prog >= 1) {
        b.hpAtDone = b.hp / b.mhp;
        onBuildingDone(b);
      }
      continue;
    }
    if (b.rep > 0) repairStep(b, dt);
    // weapons (b.st = stats of the current upgrade level, see 07b_upgrade.js)
    const st = b.st;
    if (st.range) {
      b.cd -= dt;
      if (b.cd <= 0) {
        const zi = zNearest(b.x, b.z, st.range);
        if (zi >= 0) {
          b.cd = st.rate;
          if (def.key === 'tower') {
            fireProj(b.x, 5.4, b.z, zi, st.dmg, { spd: 40 });
            if (st.multi > 1) {
              const z2 = zNearestExcept(b.x, b.z, st.range, zi);
              if (z2 >= 0) fireProj(b.x + 0.3, 5.4, b.z - 0.3, z2, st.dmg, { spd: 40 });
            }
          } else {
            b.aimYaw = Math.atan2(Z.x[zi] - b.x, Z.z[zi] - b.z);
            fireProj(b.x + Math.sin(b.aimYaw) * 1.3, 2.1, b.z + Math.cos(b.aimYaw) * 1.3, zi, st.dmg, {
              spd: 30,
              splash: st.splash,
              scale: 2.4,
              arc: 1.2,
            });
            b.shotT = G.time;
          }
        } else b.cd = 0.15;
      }
    }
  }
  if (FLOW.soft) {
    FLOW.softT += dt;
    if (FLOW.softT > 2) {
      FLOW.softT = 0;
      FLOW.soft = false;
      FLOW.dirty = true;
    }
  }
}
export function wallLine(ax, az, bx, bz) {
  const out = [[ax, az]],
    dx = Math.abs(bx - ax),
    dz = Math.abs(bz - az),
    sx = Math.sign(bx - ax),
    sz = Math.sign(bz - az);
  let x = ax,
    z = az,
    ix = 0,
    iz = 0;
  while ((ix < dx || iz < dz) && out.length < 200) {
    if (iz >= dz || (ix < dx && (0.5 + ix) / dx < (0.5 + iz) / dz)) {
      x += sx;
      ix++;
    } else {
      z += sz;
      iz++;
    }
    out.push([x, z]);
  }
  return out;
}
