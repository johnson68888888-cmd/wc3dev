// Save / load: a structured-clone snapshot of the whole sim; a loaded game continues exactly like the original.
import type { Recorded } from '@wc3dev/core';
import { BLD, type Building } from './buildings.ts';
import { BOSS } from './boss-state.ts';
import { type Cmd, CMD } from './commands.ts';
import { BDEF, type BuildingKey } from './data/buildings.ts';
import { UDEF, type UnitKey } from './data/units.ts';
import { EV } from './events.ts';
import { fDist, fNext } from './flow.ts';
import { FLOW } from './grid.ts';
import { G } from './game-state.ts';
import { gBld, gBlock, gClaim, LAYOUT, terrData } from './grid.ts';
import { type Proj, projs } from './projectiles.ts';
import { rngStates, setRngStates } from './sim-rng.ts';
import { SOL, SOL_IDS, type Soldier } from './units.ts';
import { levelStats } from './upgrade.ts';
import { MAXZ, Z } from './zombies.ts';

const SAVE_VERSION = 3; // 2: buildings carry hpAtDone; 3: 20 Hz steps, previous-step poses

type ZCol = Exclude<keyof typeof Z, 'n' | 'nextId'>;
type ZArray = (typeof Z)[ZCol];
const Z_COLS = Object.keys(Z).filter((k) => k !== 'n' && k !== 'nextId') as ZCol[];

type SavedBuilding = Omit<Building, 'def' | 'st'> & { def: BuildingKey };
type SavedSoldier = Omit<Soldier, 'def'> & { def: UnitKey };

/** Plain data and typed arrays only: store it with IndexedDB or postMessage as is. */
export interface Save {
  v: number;
  g: typeof G;
  rng: number[];
  log: Recorded<Cmd>[];
  z: { n: number; nextId: number; cols: Partial<Record<ZCol, ZArray>> };
  sol: { next: number; list: SavedSoldier[] };
  bld: SavedBuilding[];
  projs: Proj[];
  boss: typeof BOSS;
  flow: { state: typeof FLOW; dist: Float32Array; next: Int32Array };
  grid: { block: Uint8Array; bld: Int32Array; claim: Int32Array; terr: Uint8Array };
}

/** Snapshot of the current game (between steps). */
export function saveGame(): Save {
  const cols: Partial<Record<ZCol, ZArray>> = {};
  for (const c of Z_COLS) cols[c] = Z[c].slice(0, Z.n * (Z[c].length / MAXZ)) as ZArray;
  return structuredClone({
    v: SAVE_VERSION,
    g: G,
    rng: rngStates(),
    log: [...CMD.log],
    z: { n: Z.n, nextId: Z.nextId, cols },
    sol: { next: SOL_IDS.next, list: SOL.map((s) => ({ ...s, def: s.def.key as UnitKey })) },
    bld: BLD.map(({ def, st: _st, ...b }) => ({ ...b, def: def.key as BuildingKey })),
    projs,
    boss: BOSS,
    flow: { state: FLOW, dist: fDist, next: fNext },
    grid: { block: gBlock, bld: gBld, claim: gClaim, terr: terrData },
  });
}

/** Replaces the running game with `save`. Throws on a save from another version. */
export function loadGame(save: Save): void {
  if (save.v !== SAVE_VERSION) throw new Error(`save version ${save.v}, expected ${SAVE_VERSION}`);
  const s = structuredClone(save);
  Object.assign(G, s.g, { speed: G.speed });
  setRngStates(s.rng);
  CMD.restore(s.log);
  EV.clear();
  Z.n = s.z.n;
  Z.nextId = s.z.nextId;
  for (const c of Z_COLS) Z[c].set(s.z.cols[c] ?? []);
  SOL.length = 0;
  for (const u of s.sol.list) SOL.push({ ...u, def: UDEF[u.def] });
  SOL_IDS.next = s.sol.next;
  BLD.length = 0;
  for (const b of s.bld) BLD.push({ ...b, def: BDEF[b.def], st: levelStats(b.def, b.lv) });
  projs.length = 0;
  projs.push(...s.projs);
  Object.assign(BOSS, s.boss);
  Object.assign(FLOW, s.flow.state);
  fDist.set(s.flow.dist);
  fNext.set(s.flow.next);
  gBlock.set(s.grid.block);
  gBld.set(s.grid.bld);
  gClaim.set(s.grid.claim);
  terrData.set(s.grid.terr);
  LAYOUT.ver++;
  LAYOUT.terrVer++;
  LAYOUT.wallVer++;
}
