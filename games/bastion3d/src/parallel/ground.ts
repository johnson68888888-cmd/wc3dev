// Changes since the last packet. Terrain generation and path fields never cross the port.
// A wall hit only needs an entry in the dirty ring, not a rebuild of the wall instances.
import { E, EV } from '../sim/events.ts';
import {
  gBld,
  gBlock,
  gClaim,
  gCut,
  gFire,
  gGate,
  LAYOUT,
  removePine,
  TREE_FELLS,
  type Tree,
  terrData,
  treeIdxOf,
  trees,
  WALL_TOUCHED,
  wallTouched,
} from '../world/grid.ts';
import { vExplored, visionReceived, visionVer, vVisible } from '../world/vision.ts';
import type { BattleTape } from './tape.ts';

interface Delta {
  grid: boolean;
  control: boolean;
  harvest: boolean;
  walls: boolean;
  vision: boolean;
  damaged: number[];
  grown: Tree[];
}
function move(t: BattleTape, d: Delta, write: boolean): void {
  t.copy(gFire, gFire.length, write);
  if (d.harvest) t.copy(gCut, gCut.length, write);
  if (d.grid) {
    t.copy(gBlock, gBlock.length, write);
    t.copy(gBld, gBld.length, write);
    t.copy(gGate, gGate.length, write);
    t.copy(gClaim, gClaim.length, write);
  }
  if (d.control) t.copy(terrData, terrData.length, write);
  if (d.vision) {
    t.copy(vExplored, vExplored.length, write);
    t.copy(vVisible, vVisible.length, write);
  }
}
export class TerrainChanges {
  private grid = -1;
  private control = -1;
  private harvest = -1;
  private walls = -1;
  private vision = -1;
  private hits = 0;
  write(t: BattleTape): Delta {
    const { ids, n } = WALL_TOUCHED;
    const d: Delta = {
      grid: LAYOUT.ver !== this.grid,
      control: LAYOUT.terrVer !== this.control,
      harvest: LAYOUT.cutVer !== this.harvest,
      walls: LAYOUT.wallVer !== this.walls || n - this.hits > ids.length,
      vision: visionVer !== this.vision,
      damaged: [],
      grown: [],
    };
    this.grid = LAYOUT.ver;
    this.control = LAYOUT.terrVer;
    this.harvest = LAYOUT.cutVer;
    this.walls = LAYOUT.wallVer;
    this.vision = visionVer;
    if (!d.walls) for (let i = this.hits; i < n; i++) d.damaged.push(ids[i % ids.length]);
    this.hits = n;
    for (let i = 0; i < EV.n; i++)
      if (EV.kind[i] === E.treeRegrow && EV.v[i] === 0) {
        const tree = trees[treeIdxOf(EV.id[i])];
        if (tree) d.grown.push(tree);
      }
    move(t, d, true);
    return d;
  }
}

export function readTerrain(t: BattleTape, d: Delta): void {
  move(t, d, false);
  if (d.grid) LAYOUT.ver++;
  if (d.control) LAYOUT.terrVer++;
  if (d.harvest) LAYOUT.cutVer++;
  if (d.walls) LAYOUT.wallVer++;
  if (d.vision) visionReceived();
  for (const id of d.damaged) wallTouched(id);
  for (let i = 0; i < EV.n; i++)
    if (EV.kind[i] === E.treeFelled) {
      TREE_FELLS.felled++;
      removePine(EV.id[i]);
    }
  for (const tree of d.grown) trees.push(tree);
}
