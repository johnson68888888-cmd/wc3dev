// Building IDs never move. Send each footprint once and keep the same object under the
// model, selection and gate/ritual animation. Skip empty garrisons and queues.
import { BLD, type Building, levelStats } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { oriented } from '../data/footprint.ts';
import type { Save } from '../save/save.ts';
import { gClaim } from '../world/grid.ts';
import type { BattleTape } from './tape.ts';

type Structure = Save['bld'][number];
const WIDTH = 20;
type Extra = Pick<Building, 'id' | 'trees' | 'queue' | 'rally' | 'garU' | 'garHp' | 'garKills' | 'garCd' | 'garCrew'>;
const extra = (b: Building): Extra => ({
  id: b.id,
  trees: b.trees,
  queue: b.queue,
  rally: b.rally,
  garU: b.garU,
  garHp: b.garHp,
  garKills: b.garKills,
  garCd: b.garCd,
  garCrew: b.garCrew,
});

export class Posts {
  private known = BLD.length;
  write(t: BattleTape) {
    const born: Structure[] = [];
    const crews: Extra[] = [];
    let k = t.position();
    const v = t.reserve(BLD.length * WIDTH);
    for (let j = 0; j < BLD.length; j++) {
      const b = BLD[j];
      if (j >= this.known) {
        const { def, st: _st, ...raw } = b;
        born.push({ ...raw, def: def.key });
      }
      if (b.trees.length || b.queue.length || b.rally || b.garN) crews.push(extra(b));
      k = sendBuilding(v, k, b);
    }
    t.seek(k);
    this.known = BLD.length;
    return { born, crews, n: BLD.length };
  }
}
function sendBuilding(v: Float64Array, from: number, b: Building): number {
  let k = from;
  v[k++] = +b.ai | (+b.alive << 1) | (+b.done << 2) | (+b.dry << 3) | (+b.seen << 4) | (+(b.def.key === 'swall') << 5);
  v[k++] = b.hp;
  v[k++] = b.mhp;
  v[k++] = b.lv;
  v[k++] = b.rep;
  v[k++] = b.prog;
  v[k++] = b.winter;
  v[k++] = b.cd;
  v[k++] = b.hitT;
  v[k++] = b.woodRate;
  v[k++] = b.qt;
  v[k++] = b.rallyUnit ?? -1;
  v[k++] = b.castAt ?? Number.NaN;
  v[k++] = b.aimYaw;
  v[k++] = b.shotT;
  v[k++] = b.hpAtDone;
  v[k++] = b.heat;
  v[k++] = b.garN;
  v[k++] = b.claim;
  v[k++] = b.host ?? -1;
  return k;
}

function receiveBuilding(v: Float64Array, from: number, b: Building, merlon: boolean): number {
  let k = from;
  const flags = v[k++];
  b.ai = !!(flags & 1);
  b.alive = !!(flags & 2);
  b.done = !!(flags & 4);
  b.dry = !!(flags & 8);
  b.seen = !!(flags & 16);
  if (flags & 32) b.def = b.st = BDEF.swall;
  b.hp = v[k++];
  b.mhp = v[k++];
  const level = v[k++];
  if (b.lv !== level || (merlon && b.def.key === 'tower')) b.st = levelStats(b.def.key, level, b.f, b.def);
  b.lv = level;
  b.rep = v[k++];
  b.prog = v[k++];
  b.winter = v[k++];
  b.cd = v[k++];
  b.hitT = v[k++];
  b.woodRate = v[k++];
  b.qt = v[k++];
  const unit = v[k++];
  b.rallyUnit = unit < 0 ? null : (unit as Building['rallyUnit']);
  const at = v[k++];
  b.castAt = Number.isNaN(at) ? undefined : at;
  b.aimYaw = v[k++];
  b.shotT = v[k++];
  b.hpAtDone = v[k++];
  b.heat = v[k++];
  b.garN = v[k++];
  b.claim = v[k++];
  const host = v[k++];
  b.host = host < 0 ? undefined : host;
  return k;
}
export function readPosts(t: BattleTape, p: ReturnType<Posts['write']>, merlon: boolean): void {
  let k = t.position();
  const v = t.reserve(0);
  for (const row of p.born) {
    const def = oriented(row.def, row.cells.length > 1 && row.cells[1] !== row.cells[0] + 1);
    BLD[row.id] = { ...row, def, st: levelStats(row.def, row.lv, row.f, def) };
  }
  let i = 0;
  for (let j = 0; j < p.n; j++) {
    const b = BLD[j];
    k = receiveBuilding(v, k, b, merlon);
    const c = p.crews[i];
    if (c?.id === j) {
      i++;
      Object.assign(b, c);
      if (b.alive) for (const cell of b.trees) gClaim[cell] = b.id;
    } else {
      b.queue.length = b.trees.length = 0;
      b.rally = null;
    }
  }
  BLD.length = p.n;
  t.seek(k);
}
