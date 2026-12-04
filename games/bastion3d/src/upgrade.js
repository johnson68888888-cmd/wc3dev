// building upgrades (tower 1-3, ballista 1-2, palisade -> stone wall) and repairs.
// A building keeps b.lv, b.st (stats of its level: range / dmg / rate / splash / multi) and b.mhp (max hp).
import './buildings.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import { gBld, inMap, LAYOUT, N } from './grid.ts';
import { FLOW } from './flow.js';
import { BLD } from './buildings.js';
import { BDEF, REPAIR_BASE, UPG, WALL_UP } from './data/buildings.ts';
import { G } from './game.js';
import { costText } from './cost-text.ts';
import { E, EV } from './events.ts';

export function maxLevel(key) {
  return 1 + (UPG[key] ? UPG[key].length : 0);
}
function levelStats(key, lv) {
  const d = BDEF[key];
  return lv <= 1 ? d : Object.assign({}, d, UPG[key][lv - 2]);
}
export function statLine(st) {
  return `射程 ${st.range}，伤害 ${st.dmg}${st.multi > 1 ? ` ×${st.multi} 目标` : ''}${st.splash ? `，溅射 ${st.splash} 米` : ''}，每 ${st.rate} 秒`;
}

// ---------------------------------------------------------------- upgrades
// what the U key / upgrade button would do for b, or null
export function upgradeInfo(b) {
  if (!b || !b.alive || !b.done) return null;
  if (b.def.key === 'wall') {
    const run = wallRun(b, (w) => w.def.key === 'wall' && w.done),
      n = run.length;
    return {
      wall: true,
      run,
      gold: WALL_UP.gold,
      wood: WALL_UP.wood,
      label: `升级为石墙（${n} 段）`,
      tip: `相连的 ${n} 段木栅栏升级为石墙，每段 ${costText(WALL_UP, true)}；血量 ${BDEF.wall.hp} → ${BDEF.swall.hp}`,
    };
  }
  const L = UPG[b.def.key];
  if (!L || b.lv >= maxLevel(b.def.key)) return null;
  const nx = L[b.lv - 1];
  return {
    gold: nx.gold,
    wood: nx.wood,
    label: `升到 ${b.lv + 1} 级`,
    tip: `${b.def.name} ${b.lv + 1} 级：${statLine(levelStats(b.def.key, b.lv + 1))}，血量 ${nx.hp}`,
  };
}
/** Why b can't be upgraded now, or ''. Walls need money for at least one segment. */
export function upgradeCheck(b) {
  const u = upgradeInfo(b);
  if (!u) return '无法升级';
  if (G.gold < u.gold || G.wood < u.wood) return '资源不足';
  return '';
}
/** Upgrade command (after upgradeCheck): pays and upgrades b, or as much of a wall run as the money covers. */
export function upgradeApply(b) {
  const u = upgradeInfo(b);
  if (u.wall) {
    let n = 0;
    for (const w of u.run) {
      if (G.gold < u.gold || G.wood < u.wood) break;
      G.gold -= u.gold;
      G.wood -= u.wood;
      n++;
      const f = w.hp / w.mhp;
      w.def = BDEF.swall;
      w.st = w.def;
      w.mhp = w.def.hp;
      w.hp = w.mhp * f;
      EV.emit(E.upgraded, w.x, 0, w.z, 0, w.id);
    }
    LAYOUT.wallVer++;
    FLOW.dirty = true;
    EV.emit(E.wallsUpgraded, 0, 0, 0, n, u.run.length);
    return;
  }
  G.gold -= u.gold;
  G.wood -= u.wood;
  setLevel(b, b.lv + 1);
  EV.emit(E.upgraded, b.x, 0, b.z, 0, b.id);
}
export function setLevel(b, lv) {
  const key = b.def.key,
    f = b.hp / b.mhp,
    nx = levelStats(key, lv);
  b.lv = lv;
  b.st = nx;
  b.mhp = nx.hp;
  b.hp = b.mhp * f; // keeps the damage fraction
  if (b.rep > 0) b.rep = Math.max(0, b.mhp - b.hp);
}

// connected (4-neighbour) wall segments starting at b, breadth first, filtered by pred
function wallRun(b, pred, cap = 400) {
  const out = [],
    seen = new Set([b.id]),
    q = [b];
  while (q.length && out.length < cap) {
    const w = q.shift();
    if (pred(w)) out.push(w);
    const c = w.cells[0],
      x = c % N,
      z = (c / N) | 0;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (!inMap(x + dx, z + dz)) continue;
      const id = gBld[(z + dz) * N + x + dx];
      if (id < 0 || seen.has(id)) continue;
      const o = BLD[id];
      if (!o.alive || !o.def.wall) continue;
      seen.add(id);
      q.push(o);
    }
  }
  return out;
}

// ---------------------------------------------------------------- repairs
// cost to bring b back to full: half the (build + upgrade) cost, scaled by missing hp
export function investedCost(b) {
  const base = REPAIR_BASE[b.def.key] || b.def;
  let gold = base.gold,
    wood = base.wood;
  for (let l = 2; l <= b.lv; l++) {
    gold += UPG[b.def.key][l - 2].gold;
    wood += UPG[b.def.key][l - 2].wood;
  }
  return { gold, wood };
}
export function repairCost(b) {
  if (!b || !b.alive || !b.done || b.rep > 0) return null;
  const miss = 1 - b.hp / b.mhp;
  if (miss < 0.01) return null;
  const c = investedCost(b),
    gold = Math.ceil(c.gold * 0.5 * miss),
    wood = Math.ceil(c.wood * 0.5 * miss);
  return { gold, wood: gold + wood ? wood : 1 };
}
// repair targets for one command: a wall repairs its whole connected run, anything else itself
export function repairTargets(b) {
  return b.def.wall ? wallRun(b, (w) => !!repairCost(w)) : repairCost(b) ? [b] : [];
}
export function repairQuote(list) {
  let gold = 0,
    wood = 0;
  for (const b of list) {
    const c = repairCost(b);
    gold += c.gold;
    wood += c.wood;
  }
  return { gold, wood, n: list.length };
}
// pay and start repairs, most damaged first, as far as the money goes. Returns how many started.
function startRepairs(list) {
  list = list.slice().sort((a, b) => a.hp / a.mhp - b.hp / b.mhp);
  let n = 0;
  for (const b of list) {
    const c = repairCost(b);
    if (!c) continue;
    if (G.gold < c.gold || G.wood < c.wood) continue;
    G.gold -= c.gold;
    G.wood -= c.wood;
    b.rep = b.mhp - b.hp;
    n++;
  }
  return n;
}
export function damagedBuildings() {
  return BLD.filter((b) => repairCost(b));
}
/** Why none of `list` can be repaired now, or ''. */
export function repairCheck(list) {
  if (!list.length) return '没有需要修理的建筑';
  for (const b of list) {
    const c = repairCost(b);
    if (c && G.gold >= c.gold && G.wood >= c.wood) return '';
  }
  if (!list.every((b) => repairCost(b))) return '无法修理';
  return `资源不足（需要 ${costText(repairQuote(list), true)}）`;
}
/** Repair command (after repairCheck): pays and starts repairs, most damaged first, as far as the money goes. */
export function repairApply(list) {
  const n = startRepairs(list);
  EV.emit(E.repairsStarted, 0, 0, 0, n, list.length);
}
// per frame while b.rep > 0 (called from bUpdate). Full repair takes max(5, build time) seconds; half speed while under attack.
export function repairStep(b, dt) {
  const rate = (b.mhp / Math.max(5, b.def.bt)) * (G.time - b.hitT < 1.5 ? 0.5 : 1),
    amt = Math.min(b.rep, rate * dt);
  b.hp = Math.min(b.mhp, b.hp + amt);
  b.rep -= amt;
  if (b.hp >= b.mhp - 1e-3 || b.rep <= 1e-3) {
    b.hp = Math.min(b.mhp, b.hp);
    b.rep = 0;
  }
  if (b.def.wall) {
    LAYOUT.wallVer++;
    FLOW.soft = true;
  }
}
