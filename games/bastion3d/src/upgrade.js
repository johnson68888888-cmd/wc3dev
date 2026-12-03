// building upgrades (tower 1-3, ballista 1-2, palisade -> stone wall) and repairs.
// A building keeps b.lv, b.st (stats of its level: range / dmg / rate / splash / multi) and b.mhp (max hp).
import './buildings.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import { scene } from './render.js';
import { gBld, inMap, N } from './world.js';
import { FLOW } from './flow.js';
import { addFlame, fxDust, fxSparks, R, Snd } from './fx.js';
import { inView } from './zombies.js';
import { BDEF, BLD, modelFor, WALLS } from './buildings.js';
import { G } from './game.js';
import { costText, msg } from './ui.js';

// levels 2.. of each upgradable building; cost is what that step costs
const UPG = {
  tower: [
    { gold: 70, wood: 40, hp: 650, range: 17, dmg: 20, rate: 0.62, model: 'tower2' },
    { gold: 120, wood: 60, hp: 850, range: 19, dmg: 26, rate: 0.5, multi: 2, model: 'tower3' },
  ],
  ballista: [{ gold: 160, wood: 80, hp: 900, range: 21, dmg: 50, rate: 1.8, splash: 3.3, model: 'ballista2' }],
};
const REPAIR_BASE = { cc: { gold: 150, wood: 100 } }; // buildings with no build cost
export const WALL_UP = { gold: BDEF.swall.gold - BDEF.wall.gold, wood: BDEF.swall.wood - BDEF.wall.wood };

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
// returns '' on success, else the reason
export function upgradeBuilding(b) {
  const u = upgradeInfo(b);
  if (!u) return '无法升级';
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
      if (n <= 40 && inView(w.x, 1, w.z, 2)) fxDust(w.x, w.z, 3, 0.8, 0.45);
    }
    if (!n) return '资源不足';
    WALLS.dirty = true;
    FLOW.dirty = true;
    Snd.thump(0.25);
    if (n < u.run.length) msg(`资源不足，只升级了 ${n} / ${u.run.length} 段`);
    return '';
  }
  if (G.gold < u.gold || G.wood < u.wood) return '资源不足';
  G.gold -= u.gold;
  G.wood -= u.wood;
  setLevel(b, b.lv + 1);
  fxDust(b.x, b.z, 16, 1.4, 0.9);
  fxSparks(b.x, b.def.h * 0.8, b.z, 24, 5);
  Snd.thump(0.35);
  return '';
}
export function setLevel(b, lv) {
  const key = b.def.key,
    f = b.hp / b.mhp,
    nx = levelStats(key, lv);
  b.lv = lv;
  b.st = nx;
  b.mhp = nx.hp;
  b.hp = b.mhp * f; // keeps the damage fraction
  if (b.group && nx.model) {
    // swap the model, keep the turret and flames
    const g = modelFor(nx.model);
    g.position.copy(b.group.position);
    if (b.top) g.add(b.top);
    scene.remove(b.group);
    b.group = g;
    scene.add(g);
    b.fire = null;
    if (key === 'tower') addFlame(g, 0.75, 5.7, 0.75, 0.45, false);
  }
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
  if (n) Snd.thump(0.2);
  return n;
}
export function damagedBuildings() {
  return BLD.filter((b) => repairCost(b));
}
export function repairCmd(list) {
  if (!list.length) return '没有需要修理的建筑';
  const q = repairQuote(list),
    n = startRepairs(list);
  if (!n) return `资源不足（需要 ${costText(q, true)}）`;
  if (n < list.length) msg(`资源不足，先修理了 ${n} / ${list.length} 处`);
  return '';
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
    WALLS.dirty = true;
    FLOW.soft = true;
  }
  if (b.fire && b.hp / b.mhp > 0.45) {
    // put the fire out
    b.fire.mesh.removeFromParent();
    if (b.fire.light) b.fire.light.removeFromParent();
    b.fire = null;
  }
  if (R() < dt * (b.def.wall ? 1.5 : 5) && inView(b.x, 1, b.z, b.def.w)) {
    const h = b.def.wall ? 1.4 : b.def.h * (0.3 + R() * 0.5);
    fxSparks(b.x + (R() - 0.5) * b.def.w * 0.8, h, b.z + (R() - 0.5) * b.def.w * 0.8, 3, 2.5);
  }
}
