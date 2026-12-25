// Building levels and upgrades (tower 1-3, ballista 1-2, palisade -> stone wall runs).
// A building keeps b.lv, b.st (stats of its level: range / dmg / rate / splash / multi) and b.mhp (max hp).

import { DIRS4 } from '@wc3dev/rts/sim';
import { takeControl } from '../ai/control-state.ts';
import { BDEF, type BuildingKey, type WeaponStats } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { MAX_MAP_EDGE } from '../data/map.ts';
import { isProject, PROJECTS } from '../data/studies.ts';
import { FIRE_STONE, GATE_CONVERT, type LevelDef, UPG, WALL_UP, WINTER_TIME } from '../data/upgrades.ts';
import { t } from '../i18n/t.ts';
import { bldHpMul } from '../meta/tech-bonuses.ts';
import { costText } from '../sim/cost-text.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { canPay, pay } from '../sim/wallet.ts';
import { FLOW, gBld, gFire, inMap, LAYOUT, N } from '../world/grid.ts';
import { BLD, type Building, levelStats } from './buildings.ts';
import { convertGate, gateRun } from './gate.ts';
import { researching } from './research-state.ts';
import { sawClaim } from './sawmill.ts';
import { reqMissing } from './tech.ts';

export function maxLevel(key: BuildingKey): number {
  return 1 + (UPG[key]?.length ?? 0);
}

export { levelStats };
export function statLine(st: WeaponStats): string {
  const multi = (st.multi ?? 1) > 1 ? t` ×${st.multi} 目标` : '';
  const splash = st.splash ? t`，溅射 ${st.splash} 米` : '';
  return t`射程 ${st.minRange ? `${st.minRange}–` : ''}${st.range}，伤害 ${st.dmg}${multi}${splash}，每 ${st.rate} 秒攻击一次`;
}

/** What the U key / upgrade button would do: one level, or a whole palisade run to stone (per-segment cost). */
export interface UpgradeInfo {
  gold: number;
  wood: number;
  label: string;
  tip: string;
  /** reason code of the missing requirement, or '' */
  need: string;
  /** palisade segments to convert; null for a level upgrade */
  run: Building[] | null;
}

export function upgradeTip(key: BuildingKey, lv: number, nx: LevelDef): string {
  const st = levelStats(key, lv);
  const parts: string[] = [];
  if (nx.sawReach) {
    parts.push(t`采集半径 ${nx.sawReach} 米，最多 ${nx.sawTrees} 棵树，每 ${ECO_TICK} 秒上限 +${nx.sawWood} 木`);
  }
  if (nx.ig || nx.iw || nx.pop) {
    const eco = [nx.ig ? t`+${nx.ig} 金` : '', nx.iw ? t`+${nx.iw} 木` : '', nx.pop ? t`+${nx.pop} 人口` : ''].filter(
      Boolean,
    );
    parts.push(t`每 ${ECO_TICK} 秒 ${eco.join(' ')}`);
  }
  if (st.range) parts.push(statLine(st));
  parts.push(t`血量 ${nx.hp}`);
  if (key === 'house') parts.push(t`石质防火，攻破时涌出两只行尸`);
  if (key === 'catapult') parts.push(t`落点留下半径 ${FIRE_STONE.radius} 米的地火，持续 ${FIRE_STONE.duration} 秒`);
  return t`${nx.name ?? BDEF[key].name} ${lv} 级：${parts.join(t`，`)}`;
}

export function upgradeInfo(b: Building | undefined): UpgradeInfo | null {
  if (!b?.alive || !b.done) return null;
  if (b.def.key === 'swall') {
    return {
      ...GATE_CONVERT,
      run: null,
      label: t`改城门`,
      tip: t`将中间与两侧完好石墙改成一座城门，耗时 ${GATE_CONVERT.bt} 秒。我方可过，敌人当墙。`,
      need: reqMissing(b.f, BDEF.gate) || (gateRun(b) ? '' : why('gateWalls')),
    };
  }
  if (b.winter > 0) return null;
  if (b.def.key === 'wall') {
    const run = wallRun(b, (w) => w.def.key === 'wall' && w.done);
    const n = run.length;
    return {
      run,
      gold: WALL_UP.gold,
      wood: WALL_UP.wood,
      need: '',
      label: t`升级为石墙（${n} 段）`,
      tip: t`相连的 ${n} 段木栅栏升级为石墙，每段 ${costText(WALL_UP, true)}；血量 ${BDEF.wall.hp} → ${BDEF.swall.hp}`,
    };
  }
  return nextUpgrade(b);
}

function nextUpgrade(b: Building): UpgradeInfo | null {
  const key = b.def.key;
  const L = UPG[key];
  if (!L || b.lv >= maxLevel(key)) return null;
  const nx = L[b.lv - 1];
  const project = b.f === HUMAN && isProject(key);
  const [gold, wood] = project ? PROJECTS[key][b.lv - 1] : [nx.gold, nx.wood];
  return {
    run: null,
    gold,
    wood,
    need: project && researching(key) ? why(key === 'cc' ? 'mainBusy' : 'techBusy') : reqMissing(b.f, nx),
    label: key === 'frost' ? t`凛冬（12 秒，减速 40%）` : t`升到 ${b.lv + 1} 级`,
    tip: upgradeTip(key, b.lv + 1, nx),
  };
}

/** Why b can't be upgraded now, or ''. Walls need money for at least one segment. */
export function upgradeCheck(b: Building | undefined): string {
  const u = upgradeInfo(b);
  if (!u) return why('cantUpgrade');
  if (u.need) return u.need;
  if (!canPay((b as Building).f, u)) return why('noRes');
  return '';
}

/** Upgrade command (after upgradeCheck): pays and upgrades b, or as much of a wall run as the money covers. */
export function upgradeApply(b: Building): void {
  const u = upgradeInfo(b);
  if (!u) return;
  if (u.run) {
    upgradeWalls(u.run, u);
    return;
  }
  if (b.def.key === 'swall') {
    const run = gateRun(b);
    if (!run || u.need) return;
    pay(b.f, u);
    takeControl(convertGate(run));
    return;
  }
  pay(b.f, u);
  takeControl(b);
  if (b.f === HUMAN && isProject(b.def.key)) {
    const key = b.def.key;
    const seconds = PROJECTS[key][b.lv - 1][2];
    G.research.push({ id: b.id, key, seconds, end: G.time + seconds });
    return;
  }
  if (b.def.key === 'frost') {
    b.winter = WINTER_TIME;
    return;
  }
  finishUpgrade(b, b.lv + 1);
}
export function finishUpgrade(b: Building, level: number): void {
  setLevel(b, level);
  if (!b.done) return;
  if (b.def.key === 'saw') {
    sawClaim(b);
    b.dry = b.woodRate === 0;
    G.dirtyEco = true;
  } else if (b.st.ig || b.st.iw || b.st.pop) {
    G.dirtyEco = true;
  }
  EV.emit(E.upgraded, b.x, 0, b.z, 0, b.id);
}

function upgradeWalls(run: Building[], cost: UpgradeInfo): void {
  let n = 0;
  for (const w of run) {
    if (!canPay(w.f, cost)) break;
    pay(w.f, cost);
    n++;
    takeControl(w);
    w.def = BDEF.swall;
    w.st = w.def;
    setMaxHp(w, Math.round(w.def.hp * bldHpMul()));
    EV.emit(E.upgraded, w.x, 0, w.z, 0, w.id);
  }
  LAYOUT.wallVer++;
  FLOW.dirty = true;
  EV.emit(E.wallsUpgraded, 0, 0, 0, n, run.length);
}

/** Sets b's level and the stats and max hp that go with it. */
export function setLevel(b: Building, lv: number): void {
  const nx = levelStats(b.def.key, lv, b.f, b.def);
  b.lv = lv;
  b.st = nx;
  for (const slots of [b.garU, b.garHp, b.garKills, b.garCd]) {
    while (slots.length < (nx.garrison ?? 0)) slots.push(0);
  }
  if (nx.model === 'house2') {
    b.heat = 0;
    for (const c of b.cells) gFire[c] = 0;
  }
  setMaxHp(b, Math.round(nx.hp * bldHpMul()));
}

/** Changes b's max hp keeping its damage fraction; a running repair still ends at full hp. */
function setMaxHp(b: Building, mhp: number): void {
  b.hp = (b.hp / b.mhp) * mhp;
  b.mhp = mhp;
  if (b.rep > 0) b.rep = Math.max(0, mhp - b.hp);
}

/** Live wall segment on cell (x, z), if any. */
function wallAt(x: number, z: number): Building | null {
  if (!inMap(x, z)) return null;
  const id = gBld[z * N + x];
  const o = id < 0 ? null : BLD[id];
  return o?.alive && o.def.wall ? o : null;
}

// Scratch is shared by quotes and the command, never part of a returned run.
const wallQueue = new Int32Array(MAX_MAP_EDGE ** 2);
const visited = new Uint8Array(wallQueue.length);

/** Connected (4-neighbour) wall segments starting at b, breadth first, filtered by pred. */
export function wallRun(b: Building, pred: (w: Building) => boolean, cap = 400, out: Building[] = []): Building[] {
  let tail = 1;
  let n = 0;
  wallQueue[0] = b.id;
  visited[b.cells[0]] = 1;
  for (let h = 0; h < tail && n < cap; h++) {
    const w = BLD[wallQueue[h]];
    if (pred(w)) out[n++] = w;
    for (const c of w.cells) {
      for (let k = 0; k < DIRS4.length; k++) {
        const dir = DIRS4[k];
        const o = wallAt((c % N) + dir[0], ((c / N) | 0) + dir[1]);
        if (!o || visited[o.cells[0]]) continue;
        visited[o.cells[0]] = 1;
        wallQueue[tail++] = o.id;
      }
    }
  }
  for (let i = 0; i < tail; i++) visited[BLD[wallQueue[i]].cells[0]] = 0;
  out.length = n;
  return out;
}
