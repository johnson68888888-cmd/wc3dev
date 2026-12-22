// Rebuild the flow that was in use at the save boundary, including deferred tree edits and stale wall costs.
import { BLD } from '../buildings/buildings.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { SOL } from '../units/units.ts';
import { computeFlow, flowGridEdited, flowSignatures, nearestFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, FLOW, gBld, gBlock, gClaim, gGate, TREE_FELLS } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';

interface Inputs {
  state: typeof FLOW;
  signatures: number[];
  changed: number[];
  released: number[];
}

export function saveGridInputs(): Inputs {
  // A regrown tree loses its claim even if the old sawmill still lists it.
  const released: number[] = [];
  for (const b of BLD) for (const c of b.trees) if (gClaim[c] !== b.id) released.push(c, gClaim[c]);
  return { state: { ...FLOW }, signatures: flowSignatures(), changed: TREE_FELLS.cells.slice(), released };
}

function indexBuildings(): void {
  gBld.fill(-1);
  gGate.fill(0);
  for (const b of BLD)
    if (b.alive)
      for (const c of b.cells) {
        gBlock[c] = CELL.building;
        gBld[c] = b.id;
        if (b.def.key === 'gate' && isAlly(HUMAN, b.f)) gGate[c] = 1;
        if (b.def.key === 'D02') gGate[c] = 2;
      }
}

export function restoreGrids(flow: Inputs, block: Uint8Array): void {
  const { signatures, changed, released } = flow;
  gBlock.set(block);
  const rows = BLD.slice();
  restoreClaims(released);
  for (const b of rows) if (b.alive) for (const c of b.cells) gBlock[c] = CELL.free;
  // Each pending tree change toggled a tree cell once. Undo those toggles before restoring old footprints.
  for (const c of changed) gBlock[c] = gBlock[c] === CELL.tree ? CELL.free : CELL.tree;
  BLD.length = signatures.length;
  for (let i = 0; i < signatures.length; i++) {
    const b = rows[i];
    const sig = signatures[i];
    BLD[i] = { ...b, alive: sig !== -2, hp: sig >= 0 ? sig : b.hp };
  }
  indexBuildings();
  flowGridEdited();
  computeFlow();
  for (let i = 0; i < rows.length; i++) BLD[i] = rows[i];
  indexBuildings();
  gBlock.set(block);
  for (const c of changed) TREE_FELLS.cells.push(c);
  Object.assign(FLOW, flow.state);
  clearSiteInteriors();
}

/** Saves made before landmarks were solid can have units standing inside them. */
function clearSiteInteriors(): void {
  for (const s of SOL) {
    const c = cellIdx(s.x, s.z);
    if (!s.alive || gBlock[c] !== CELL.site) continue;
    const j = nearestFree(c);
    if (j < 0) continue;
    s.x = s.px = s.postX = cellX(j);
    s.z = s.pz = s.postZ = cellZ(j);
  }
  for (let i = 0; i < Z.n; i++) {
    const c = cellIdx(Z.x[i], Z.z[i]);
    if (gBlock[c] !== CELL.site) continue;
    const j = nearestFree(c);
    if (j < 0) continue;
    Z.x[i] = Z.px[i] = cellX(j);
    Z.z[i] = Z.pz[i] = cellZ(j);
  }
}

function restoreClaims(released: number[]): void {
  gClaim.fill(-1);
  for (const b of BLD) for (const c of b.trees) gClaim[c] = b.id;
  for (let i = 0; i < released.length; i += 2) gClaim[released[i]] = released[i + 1];
}
