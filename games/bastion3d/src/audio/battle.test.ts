// Exercise live rank, material, ambient and weapon routing without a renderer or a real audio device.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { BLD, bDamage, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { MIX } from '../data/battle-sound.ts';
import { GUARD_RANK } from '../data/hall-posts.ts';
import { HERO_KINDS } from '../data/hero.ts';
import { HOST } from '../data/legion.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { REPORT } from '../data/soundscape.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { E, EV, KING_MOVE } from '../sim/events.ts';
import { PERCH_SOURCE } from '../units/proj-store.ts';
import { UNIT_INDEX } from '../units/units.ts';
import { allocGrid } from '../world/grid.ts';

vi.mock('../render/camera.ts', () => ({ CAM: { tx: 0, tz: 0, yaw: 0 } }));
vi.mock('../world/vision.ts', async (original) => ({
  ...(await original<typeof import('../world/vision.ts')>()),
  inSight: (x: number) => x >= 0,
}));
vi.mock('./sound-at.ts', () => ({ cueAt: vi.fn() }));

import { clearBattleSounds, hearReport, wallReport } from './battle.ts';
import { listen } from './feedback.ts';
import { Snd } from './sound.ts';
import { cueAt } from './sound-at.ts';
import { calamityArrival, calamityCharge, mageCast } from './sovereigns.ts';

const heard = () => vi.mocked(cueAt).mock.calls.map((c) => c[2]);

test('only the visible pack animal at the rotated forest depot reacts to a change of hands', () => {
  const site = { id: 'test', kind: 'mine', at: [0, 0] } as const;
  const before = LAYER.doc;
  LAYER.doc = {
    sites: [site, { ...site, appearance: 'forest-depot', turn: 1 }],
    camps: [],
    zones: [],
    triggers: [],
    features: [],
  };
  try {
    const signals = vi.spyOn(Snd, 'playCue').mockImplementation(() => {});
    listen(E.siteTaken, 8, 3, 0, 0);
    listen(E.siteLost, -12, 3, 0, 1);
    expect(heard()).toEqual([]);
    listen(E.siteTaken, 8, 3, 0, 1);
    listen(E.siteLost, 8, 3, 0, 1);
    expect(heard()).toEqual(['unit-caravan-yak-select', 'unit-caravan-yak-order']);
    expect(vi.mocked(cueAt).mock.calls[0].slice(0, 2)).toEqual([10.5, 10]);
    expect(signals.mock.calls.map(([key]) => key)).toEqual(['cue-taken', 'cue-lost', 'cue-taken', 'cue-lost']);
  } finally {
    LAYER.doc = before;
  }
});

test('a breach outranks a pending attack, waits for speech and cannot cross a mute or match reset', () => {
  const play = vi.spyOn(Snd, 'playCue').mockImplementation(() => {});
  const busy = vi.spyOn(Snd, 'speaking', 'get').mockReturnValue(true);
  wallReport(false);
  wallReport(true);
  wallReport(false);
  vi.mocked(performance.now).mockReturnValue(15 + REPORT.breach);
  hearReport(true);
  expect(play).not.toHaveBeenCalled();
  busy.mockReturnValue(false);
  hearReport(true);
  expect(play.mock.calls.map(([key]) => key)).toEqual(['en-herald-7']);
  wallReport(true);
  hearReport(false);
  vi.mocked(performance.now).mockReturnValue(15 + REPORT.breach * 2);
  hearReport(true);
  wallReport(true);
  clearBattleSounds();
  vi.mocked(performance.now).mockReturnValue(15 + REPORT.breach * 3);
  hearReport(true);
  expect(play).toHaveBeenCalledTimes(1);
});

test('the gate always makes contact and collapse sounds, only an assault merits enemy reports', () => {
  const output = vi.spyOn(Snd, 'playCue').mockImplementation(() => {});
  const reports = () => output.mock.calls.map(([key]) => key).filter((key) => key.startsWith('en-'));
  const play = () => {
    for (let i = 0; i < EV.n; i++) listen(EV.kind[i], EV.x[i], EV.z[i], EV.v[i], EV.id[i], EV.y[i]);
    EV.clear();
  };
  allocGrid(DEFAULT_MAP);
  BLD.length = 0;
  const burnt = placeBuilding('gate', 4, 0, true);
  EV.clear();
  EV.emit(E.bldHit, burnt.x, 0, burnt.z, 1, burnt.id);
  play();
  bDestroy(burnt);
  play();
  vi.mocked(performance.now).mockReturnValue(1000);
  hearReport(true);
  expect(reports()).toEqual([]);
  expect(heard()).toEqual([expect.stringMatching(/-hit$/), expect.stringMatching(/-fall$/)]);
  const attacked = placeBuilding('gate', 4, 0, true);
  bDamage(attacked, 1, 'siege');
  play();
  hearReport(true);
  expect(reports()).toEqual([]);
  vi.mocked(performance.now).mockReturnValue(1000 + REPORT.attack);
  hearReport(true);
  expect(reports()).toEqual(['en-herald-6']);
  bDamage(attacked, 1e7, 'siege');
  play();
  vi.mocked(performance.now).mockReturnValue(1000 + REPORT.attack + REPORT.breach);
  hearReport(true);
  expect(reports()).toEqual(['en-herald-6', 'en-herald-7']);
});

test('each speaking mage answers their own ultimate, once and in sight', () => {
  for (const id of ['E01S', 'E02R', 'E03R', 'E04R', 'E05R']) {
    mageCast(id, -2, 1);
    mageCast(id, 2, 1);
    mageCast(id, 2, 1);
  }
  expect(heard()).toEqual([
    'en-pyre-magister-4',
    'en:frost-saint:order',
    'en-thunder-arbiter-3',
    'en:time-weaver:order',
  ]);
});

test('a charge lands earlier than a full arm lift and has its own collision, distinct from the delayed echo', () => {
  listen(E.kingMove, 1, 2, 0, KING_MOVE.lift);
  listen(E.bossImpact, 1, 5, 0, 0);
  listen(E.bossEcho, 1, 5, 0, 0);
  listen(E.kingMove, 1, 2, 0, KING_MOVE.charge);
  listen(E.bossImpact, 1, 11, 1, 0);
  listen(E.kingMove, 1, 2, 0, KING_MOVE.summon);
  expect(heard()).toEqual([
    'cast-king-heave',
    'cast-king-hit',
    'cast-king-echo',
    'cast-king-rush',
    'cast-king-crash',
    'cast-king-summon',
  ]);
  const c = vi.mocked(cueAt).mock.calls;
  expect(c[3][3]?.solo).toBe(c[4][3]?.solo);
  expect(c[4].slice(0, 2)).toEqual([1, 11]);
});

test('a weapon at its final rank uses short attacks, never the long reveal, even on a critical blow', () => {
  listen(E.forgeWave, 1, 2, 0, HERO_KINDS.indexOf('watcher'));
  expect(heard()).toEqual(['wave-sun']);
  listen(E.sunOrigin, 1, 2, 0, 1);
  listen(E.sunImpact, 1, 5, 0, 1);
  for (const kind of ['iron', 'blademaster', 'lichking'] as const) {
    const id = HERO_KINDS.indexOf(kind);
    listen(E.forgeWave, 1, 2, 0, -id);
    listen(E.forgeContact, 1, 5, 0, id);
  }
  expect(heard()).toEqual([
    'wave-sun',
    'edge-sun',
    'wave-forge',
    'edge-forge',
    'wave-moon',
    'edge-moon',
    'wave-rift',
    'edge-rift',
  ]);
});

beforeEach(() => {
  Snd.on = true;
  clearBattleSounds();
  vi.spyOn(performance, 'now').mockReturnValue(15);
});
afterEach(() => {
  Snd.on = false;
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

test('the last model of a disappearing foe selects its body', () => {
  listen(E.zombieDie, 2, 3, GUARD_RANK.N01, ZTYPE.fat);
  listen(E.zombieDie, 2, 3, GUARD_RANK.N02, ZTYPE.fat);
  listen(E.zombieDie, 2, 3, GUARD_RANK.V12, ZTYPE.fat);
  listen(E.zombieDie, 2, 3, -(HOST.findIndex((u) => u.id === 'U04') + 1), ZTYPE.fat);
  listen(E.zombieDie, 2, 3, -(HOST.findIndex((u) => u.id === 'F02') + 1), ZTYPE.fat);
  expect(heard()).toEqual(['body-heavy-die', 'body-wings-die', 'body-robe-die', 'body-bug-die', 'body-burden-die']);
});

test('a muffled swarm cannot reserve a key. Nearby attackers share a pair of sounds per type', () => {
  listen(E.zombieBlow, -1, 3, ZRANK.none, ZTYPE.walker);
  listen(E.zombieBlow, 1000, 3, ZRANK.none, ZTYPE.walker);
  expect(heard()).toEqual([]);
  for (let j = 0; j < 10000; j++) listen(E.zombieBlow, 1, 1, ZRANK.none, j % 3);
  expect(heard()).toEqual([
    'atk-claw',
    'unit-walker-order',
    'atk-claw2',
    'unit-runner-order',
    'atk-smash',
    'unit-fat-order',
  ]);
  vi.mocked(performance.now).mockReturnValue(15 + MIX.swarm.gap);
  listen(E.zombieBlow, 1, 1, ZRANK.none, ZTYPE.walker);
  expect(heard().slice(6)).toEqual(['atk-claw']);
});

test('a shot samples its actual source, including when multiple buildings use the same projectile', () => {
  for (const id of [PERCH_SOURCE.spike, PERCH_SOURCE.dock, PERCH_SOURCE.acid, UNIT_INDEX.ranger + 1]) {
    listen(E.projFired, 1, 1, 1, id);
  }
  expect(heard().slice(0, 4)).toEqual(['atk-bone', 'atk-artillery', 'atk-spit', 'atk-bow']);
  listen(E.garrison, 1, 1, 1, 0);
  listen(E.garrison, 1, 1, 0, 0);
  expect(heard().slice(-2)).toEqual(['job-recall', 'job-lift']);
});

test('a masked emperor and a transformed bat use wordless calls. The widow speaks only in her first form', () => {
  const speak = vi.spyOn(Snd, 'playCue').mockImplementation(() => {});
  for (const kind of ['N01', 'N02', 'V12', 'V13'] as const) calamityArrival(kind);
  expect(speak.mock.calls.map((c) => c[0])).toEqual([
    'unit-fallen-emperor-select',
    'unit-eclipsed-god-select',
    'unit-pale-widow-select',
    'en:pale-widow:select',
    'unit-blood-ancestor-select',
  ]);
  calamityCharge('N01', 'Sunder', 2, 3);
  calamityCharge('N02', 'Seven', 2, 3);
  expect(heard()).toEqual(['unit-fallen-emperor-order', 'unit-eclipsed-god-order']);
});

test('a spontaneous artillery call waits for another salvo when an actor is speaking', () => {
  const busy = vi.spyOn(Snd, 'speaking', 'get').mockReturnValue(true);
  listen(E.projFired, 1, 1, 1, UNIT_INDEX.mortar + 1);
  expect(heard()).not.toContain('en-mortar-5');
  busy.mockReturnValue(false);
  listen(E.projFired, 1, 1, 1, UNIT_INDEX.mortar + 1);
  expect(heard()).toContain('en-mortar-5');
});

test('each stag cast answers its own warning on the matching strike', () => {
  for (const id of [0, 1, 2]) {
    listen(E.stagWarn, 2, 3, 0, id);
    listen(E.stagStrike, 2, 3, 0, id);
  }
  expect(heard()).toEqual([
    'cast-stag-warn',
    'cast-stag-hit',
    'cast-stag-bloom-warn',
    'cast-stag-bloom-hit',
    'cast-stag-rush-warn',
    'cast-stag-rush-hit',
  ]);
});
