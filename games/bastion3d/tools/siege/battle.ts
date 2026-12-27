// Bundled in isolation by run.ts. Measure the game step only. Keep snapshot IO, counters and
// hashing outside the timing window. The browser receives the same start, without stress rules.
import { SPIRES } from '../../src/arcane/spires.ts';
import { BLD } from '../../src/buildings/buildings.ts';
import { kindred } from '../../src/calamity/war-mind.ts';
import { type LateSiege, lateSiege, lateStep } from '../../src/dev/late-siege-fixture.ts';
import { loadGame, type Save, saveGame } from '../../src/save/save.ts';
import { packBinary, unpackBinary } from '../../src/save/save-pack.ts';
import { stateHash } from '../../src/save/state-hash.ts';
import { E, EV } from '../../src/sim/events.ts';
import { G } from '../../src/sim/game-state.ts';
import { SIM_HZ } from '../../src/sim/sim.ts';
import { gridNow } from '../../src/sky/grid.ts';
import { TOWERS } from '../../src/sky/roster.ts';
import { fortShot, P, PERCH_SOURCE } from '../../src/units/proj-store.ts';
import { SOL } from '../../src/units/units.ts';
import { Z, ZS, ZSTATE } from '../../src/zombies/zombies.ts';

interface Fixture {
  bytes: Uint8Array;
  activeFlag: number;
  map: typeof G.map;
  simHz: number;
  hash: string;
  start: {
    step: number;
    army: number;
    enemies: number;
    bosses: string[];
    buildings: number;
    mechanisms: number;
    magic: number;
    power: ReturnType<typeof gridNow>;
  };
}

export function prepareSiege(o: LateSiege): Fixture {
  lateSiege(o);
  const army = SOL.filter((s) => s.alive).length;
  let attackers = 0;
  for (let i = Math.max(0, Z.n - o.enemies); i < Z.n; i++) if (Z.state[i] === ZSTATE.active) attackers++;
  if (army !== o.soldiers || attackers !== o.enemies || (o.five && kindred().length !== 5))
    throw Error(`Incomplete fixture with ${army} soldiers, ${attackers} attackers and ${kindred().length} calamities`);
  return {
    activeFlag: ZSTATE.active,
    bytes: packBinary(saveGame()),
    map: G.map,
    simHz: SIM_HZ,
    hash: stateHash(),
    start: {
      step: G.step,
      army,
      enemies: ZS.active,
      bosses: kindred().map((b) => b.form),
      buildings: BLD.length,
      mechanisms: TOWERS.length,
      magic: SPIRES.length,
      power: { ...gridNow() },
    },
  };
}

class Census {
  readonly times: number[] = [];
  readonly events = new Uint32Array(Math.max(...Object.values(E)) + 1);
  readonly fort: Record<string, number> = { D03: 0, D04: 0, D05: 0 };
  defences = 0;
  readonly clips = new Set<string>();
  readonly guns = new Set<string>();
  readonly spells = new Set<string>();
  readonly peak = { bodies: 0, shots: 0, queue: 0, events: 0, shields: 0, grown: 0 };
  fewest = Number.POSITIVE_INFINITY;
  reserves = 0;
  tick(hold: boolean, reserve: number): void {
    const t = performance.now();
    const n = lateStep(hold, reserve);
    this.times.push(performance.now() - t);
    this.reserves += n;
    const p = this.peak;
    this.fewest = Math.min(this.fewest, ZS.active);
    p.bodies = Math.max(p.bodies, Z.n);
    p.shots = Math.max(p.shots, P.n);
    p.queue = Math.max(p.queue, G.troopWar.queue.length);
    p.events = Math.max(p.events, EV.n);
    this.recordShots();
    for (const b of kindred()) this.clips.add(`${b.form}-${b.clip}`);
    for (const gun of TOWERS) if (gun.shots || gun.t >= 0) this.guns.add(gun.id);
    for (const m of SPIRES) if (m.t >= 0) this.spells.add(m.id);
    if (this.times.length % SIM_HZ === 0) this.soldiers();
  }
  recordShots(): void {
    for (let j = 0; j < EV.n; j++) {
      const kind = EV.kind[j];
      this.events[kind]++;
      if (kind !== E.projFired) continue;
      const source = EV.id[j];
      if (fortShot(source))
        this.fort[source === PERCH_SOURCE.D03 ? 'D03' : source === PERCH_SOURCE.D04 ? 'D04' : 'D05']++;
      if (source === -1 || source === PERCH_SOURCE.frost || source === PERCH_SOURCE.winter) this.defences++;
    }
  }
  soldiers(): void {
    let shields = 0;
    let grown = 0;
    for (const s of SOL) {
      if (!s.alive) continue;
      if (!Number.isFinite(s.hp + s.x + s.z)) throw Error('Invalid soldier state');
      if (s.battle?.shield) shields++;
      if (s.battle?.stacks) grown++;
    }
    this.peak.shields = Math.max(this.peak.shields, shields);
    this.peak.grown = Math.max(this.peak.grown, grown);
  }
  summary() {
    this.soldiers();
    const events = Object.fromEntries(
      Object.entries(E)
        .filter(([, i]) => this.events[i])
        .map(([k, i]) => [k, this.events[i]]),
    );
    return {
      hash: stateHash(),
      events,
      fort: this.fort,
      defences: this.defences,
      clips: [...this.clips],
      guns: [...this.guns],
      spells: [...this.spells],
      totalEvents: this.events.reduce((a, b) => a + b, 0),
      peak: this.peak,
      minActive: this.fewest,
      reserves: this.reserves,
      end: {
        step: G.step,
        active: ZS.active,
        kills: G.kills,
        troops: SOL.filter((s) => s.alive).length,
        buildings: BLD.filter((b) => b.alive).length,
      },
    };
  }
}

function restore(bytes: Uint8Array): void {
  const save = unpackBinary<Save>(bytes);
  if (!save) throw Error('Cannot unpack the battle');
  loadGame(save);
}

type Sample = ReturnType<Census['summary']> & { times: number[] };

export function simulate(bytes: Uint8Array, steps: number, hold: boolean, reserve: number, compare: boolean): Sample {
  restore(bytes);
  const a = new Census();
  const split = Math.floor(steps / 2);
  for (let k = 0; k < split; k++) a.tick(hold, reserve);
  a.soldiers();
  const checkpoint = compare ? packBinary(saveGame()) : undefined;
  const after = new Census();
  for (let k = split; k < steps; k++) after.tick(hold, reserve);
  after.soldiers();
  if (checkpoint) {
    const ref = after.summary();
    restore(checkpoint);
    const resumed = new Census();
    for (let k = split; k < steps; k++) resumed.tick(hold, reserve);
    const r = resumed.summary();
    if (JSON.stringify(r) !== JSON.stringify(ref))
      throw Error(`Divergent checkpoint at step ${split}: ${r.hash} vs ${ref.hash}`);
  }
  for (let k = 0; k < a.events.length; k++) a.events[k] += after.events[k];
  for (const k of Object.keys(a.peak) as (keyof typeof a.peak)[]) a.peak[k] = Math.max(a.peak[k], after.peak[k]);
  for (const bag of ['clips', 'guns', 'spells'] as const) for (const key of after[bag]) a[bag].add(key);
  a.defences += after.defences;
  for (const k of Object.keys(a.fort)) a.fort[k] += after.fort[k];
  a.reserves += after.reserves;
  a.fewest = Math.min(a.fewest, after.fewest);
  return { times: a.times.concat(after.times), ...a.summary() };
}
