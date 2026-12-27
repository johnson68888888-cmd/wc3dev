// Simulation -> picture only. The view never advances or saves a projection.
// Keep large numeric populations in a transferable, and much smaller named registries as data.
import { refreshMutations } from '../ai/horde-economy.ts';
import { BOSS } from '../boss/boss-state.ts';
import { RUN } from '../meta/run-stats.ts';
import { EV } from '../sim/events.ts';
import { DEV, G } from '../sim/game-state.ts';
import { P } from '../units/proj-store.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { SOL, SOL_IDS } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { Z, Z_IDS, zCount, zIndex, zReindexIds } from '../zombies/zombies.ts';
import { Posts, readPosts } from './forts.ts';
import { readTerrain, TerrainChanges } from './ground.ts';
import { readRanks, writeRanks } from './ranks.ts';
import { RealmsWriter, readRealms } from './realms.ts';
import { BattleTape, liveColumns } from './tape.ts';
import { readWarnings, writeWarnings } from './warnings.ts';

const horde = liveColumns(Z, Z.cap);
const shots = liveColumns(P, P.cap);
function batch(t: BattleTape, write: boolean): void {
  horde(t, Z.n, write);
  shots(t, P.n, write);
  t.copy(RUN, RUN.length, write);
  t.copy(EV.kind, EV.n, write);
  t.copy(EV.id, EV.n, write);
  t.copy(EV.x, EV.n, write);
  t.copy(EV.y, EV.n, write);
  t.copy(EV.z, EV.n, write);
  t.copy(EV.v, EV.n, write);
}
function viewState() {
  const { rules: _rules, map: _map, unitBoosts: _boosts, spawnQ, troopWar, ...world } = G;
  return {
    ...world,
    waiting: spawnQ.length,
    shared: troopWar.shared,
  };
}
export class BattleWriter {
  private readonly terrain = new TerrainChanges();
  private readonly realms = new RealmsWriter();
  private readonly posts = new Posts();
  private boosts: typeof G.unitBoosts | undefined;
  write(reuse?: ArrayBuffer) {
    const t = new BattleTape(reuse);
    batch(t, true);
    writeRanks(t);
    const buildings = this.posts.write(t);
    const ground = this.terrain.write(t);
    const boosts = this.boosts === G.unitBoosts ? undefined : G.unitBoosts;
    this.boosts = G.unitBoosts;
    return {
      buildings,
      queue: G.troopWar.queue.length,
      warnings: writeWarnings(t),
      ground,
      boosts,
      world: viewState(),
      boss: BOSS,
      realms: this.realms.write(),
      zn: Z.n,
      pn: P.n,
      sn: SOL.length,
      events: EV.n,
      god: DEV.god,
      zid: Z_IDS.next,
      sid: SOL_IDS.next,
      bytes: t.buffer,
      used: t.used,
    };
  }
}
export type BattleFrame = ReturnType<BattleWriter['write']>;

function applyWorld(f: BattleFrame) {
  const merlon = G.doctrines.merlon !== f.world.doctrines.merlon;
  const { waiting, shared, ...world } = f.world;
  for (const id in world.cohorts) {
    const old = G.cohorts[id];
    if (old) world.cohorts[id] = Object.assign(old, world.cohorts[id]);
  }
  Object.assign(G, world);
  G.troopWar.shared = shared;
  G.spawnQ.length = waiting;
  if (f.boosts) G.unitBoosts = f.boosts;
  Object.assign(BOSS, f.boss);
  DEV.god = f.god;
  CAMP.x = G.campX;
  CAMP.z = G.campZ;
  refreshMutations();
  return merlon;
}
/** Install one step at the frame boundary. Only entries up to the live counts are present. */
export function receiveFrame(f: BattleFrame): void {
  const t = new BattleTape(f.bytes);
  const merlon = applyWorld(f);
  Z.n = f.zn;
  Z_IDS.next = f.zid;
  SOL_IDS.next = f.sid;
  P.n = f.pn;
  EV.resize(f.events);
  batch(t, false);
  readRanks(t, f.sn);
  readPosts(t, f.buildings, merlon);
  readTerrain(t, f.ground);
  readWarnings(t, f.warnings);
  if (t.used !== f.used) throw new Error('Battle column mismatch');
  zReindexIds();
  zIndex();
  zCount();
  solIndex();
  readRealms(f.realms);
}
