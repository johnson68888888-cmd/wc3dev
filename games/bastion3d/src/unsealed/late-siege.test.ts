// Check real targeting, concurrent spells, projectiles and the packed save under late-game load.
import { expect, test } from 'vitest';
import { SPIRES } from '../arcane/spires.ts';
import { kindred } from '../calamity/war-mind.ts';
import { lateSiege, lateStep } from '../dev/late-siege-fixture.ts';
import { loadGame, type Save, saveGame } from '../save/save.ts';
import { packBinary, unpackBinary } from '../save/save-pack.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { gridNow } from '../sky/grid.ts';
import { TOWERS } from '../sky/roster.ts';
import { fortShot, PERCH_SOURCE } from '../units/proj-store.ts';
import { SOL } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';

function attacks(bosses: Set<number>, guns: Set<string>, spells: Set<string>): void {
  for (const b of kindred()) if (!['Walk', 'Idle', 'Hurt'].includes(b.clip)) bosses.add(b.who);
  for (const t of TOWERS) if (t.shots || t.t >= 0) guns.add(t.id);
  for (const s of SPIRES) if (s.t >= 0) spells.add(s.id);
}

function fight(
  steps: number,
  reserves = 0,
): {
  added: number;
  forts: Set<number>;
  hash: string;
  events: Uint32Array;
  bosses: Set<number>;
  guns: Set<string>;
  spells: Set<string>;
} {
  const forts = new Set<number>();
  let added = 0;
  const events = new Uint32Array(256);
  const bosses = new Set<number>();
  const guns = new Set<string>();
  const spells = new Set<string>();
  for (let tick = 0; tick < steps; tick++) {
    added += lateStep(true, reserves);
    for (let j = 0; j < EV.n; j++) {
      events[EV.kind[j]]++;
      if (EV.kind[j] === E.projFired && fortShot(EV.id[j])) forts.add(EV.id[j]);
    }
    attacks(bosses, guns, spells);
  }
  return { hash: stateHash(), events, bosses, guns, spells, forts, added };
}

test('five calamities and three lines of towers replay the same battle through a binary save', {
  timeout: 120_000,
}, () => {
  lateSiege({ enemies: 10_000, soldiers: 1200, five: true, district: 'mixed', rows: 3 });
  expect(kindred()).toHaveLength(5);
  expect(Z.n).toBeGreaterThanOrEqual(10_000);
  expect(SOL.filter((s) => s.alive)).toHaveLength(1200);
  const first = fight(155);
  expect(first.bosses.size).toBe(5);
  expect(first.guns.size).toBe(10);
  expect(TOWERS).toHaveLength(30);
  expect(SPIRES).toHaveLength(21);
  expect(gridNow().cut).toBe(0);
  expect(G.troopWar.queue.length).toBeGreaterThan(0);
  const bytes = packBinary(saveGame());
  const after = fight(85);
  expect([...first.spells.union(after.spells)].sort()).toEqual(['T02', 'T03', 'T04', 'T05', 'T07']);
  for (const k of [E.zombieHit, E.troopBurst, E.projFired, E.bldHit, E.soldierHit, E.chain]) {
    expect(first.events[k] + after.events[k], String(k)).toBeGreaterThan(0);
  }
  const restored = unpackBinary<Save>(bytes);
  if (!restored) throw Error('Unable to decode the live siege');
  loadGame(restored);
  expect(stateHash()).toBe(first.hash);
  expect(fight(85)).toEqual(after);
});

test('all three horde towers fire and replenishment survives saving after a spell', { timeout: 30000 }, () => {
  const enemies = 2000;
  lateSiege({ enemies, soldiers: 260, five: true, district: 'mixed', rows: 1, counter: true });
  const first = fight(91, enemies);
  const save = packBinary(saveGame());
  const after = fight(70, enemies);
  expect(first.forts.union(after.forts)).toEqual(new Set([PERCH_SOURCE.D03, PERCH_SOURCE.D04, PERCH_SOURCE.D05]));
  expect(after.added).toBeGreaterThan(0);
  const restored = unpackBinary<Save>(save);
  if (!restored) throw Error('Unable to decode the siege with reserves');
  loadGame(restored);
  expect(fight(70, enemies)).toEqual(after);
});

test('large deputy squads, army routes and targeting survive a mid-fight save', { timeout: 60000 }, () => {
  lateSiege({ enemies: 2400, soldiers: 1200, five: true, district: 'mixed', rows: 2, counter: true, deputy: true });
  fight(14, 2400);
  const save = packBinary(saveGame());
  const after = fight(85, 2400);
  expect(SOL.filter((s) => s.alive && s.order.kind !== 'stop').length).toBeGreaterThan(500);
  const restored = unpackBinary<Save>(save);
  if (!restored) throw Error('Unable to decode the deputy siege');
  loadGame(restored);
  expect(fight(85, 2400)).toEqual(after);
});
