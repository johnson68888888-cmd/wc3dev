// Validate the catalogue used by both direct links and the camera controls.
import { expect, test } from 'vitest';
import outlines from '../assets/fonts/landmarks.txt?raw';
import { BLD } from '../buildings/buildings.ts';
import { CANYON_MODELS, CANYON_VIEW, STRIKE_PHASE } from '../data/canyon-lab.ts';
import { garrisonPerch } from '../data/garrison-slots.ts';
import { EXHIBITS } from '../data/model-lab.ts';
import { CAMPS_ON_PARADE, type ParadeRow } from '../data/parade.ts';
import { THORNWOOD_MODELS, THORNWOOD_VIEW } from '../data/thornwood-lab.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { G } from '../sim/game-state.ts';
import { placeExhibits } from './model-lab-fixture.ts';
import { zoneParade } from './parade-fixture.ts';
import { emptyPlain } from './sky/field-fixture.ts';
import { freshGame } from './test-fixtures.ts';

test('the lab can address each model by name and has a usable orbit frame', () => {
  expect(new Set(EXHIBITS.map((a) => a.name)).size).toBe(EXHIBITS.length);
  const slots = new Set<string>();
  for (const a of EXHIBITS) {
    expect([a.x, a.z, ...a.frame].every(Number.isFinite)).toBe(true);
    expect(a.frame[0]).toBeGreaterThan(1);
    expect(a.frame[3]).toBeGreaterThan(0);
    expect(a.frame[3]).toBeLessThan(Math.PI / 2);
    if ('overview' in a) continue;
    const key = [a.x, a.z].join('/');
    expect(slots.has(key), a.name).toBe(false);
    slots.add(key);
  }
});

test('Iron Canyon is a separate page with a unique rig or model per stand', () => {
  expect(EXHIBITS.slice(EXHIBITS.indexOf(CANYON_VIEW) + 1, EXHIBITS.indexOf(THORNWOOD_VIEW))).toEqual(CANYON_MODELS);
  expect(new Set(CANYON_MODELS.map((x) => x.model)).size).toBe(21);
  const glyphs: Record<string, number[][][]> = JSON.parse(outlines);
  const names = CANYON_MODELS.filter((x) => 'landmark' in x).map((x) => x.name);
  expect(names).toHaveLength(5);
  for (const char of names.join('')) expect(glyphs[char]?.length, char).toBeGreaterThan(0);
  const actors = CANYON_MODELS.filter((x) => 'actor' in x);
  expect(actors).toHaveLength(9);
  for (const a of actors) {
    expect(a.actor.stride).toBeGreaterThan(0);
    expect(a.actor.contact[2] * a.scale).toBeGreaterThan(a.actor.shot ? 6 : 1);
    for (const [phase] of a.actor.dust) expect(phase).toBeGreaterThan(0);
  }
  expect(STRIKE_PHASE).toBeCloseTo(0.56);
});

test('the canyon scene and original site labels never share a view', () => {
  freshGame();
  placeExhibits([]);
  expect(LAYER.sites).toHaveLength(0);
  expect(G.runes).toHaveLength(0);
  placeExhibits(EXHIBITS);
  expect(LAYER.sites.length).toBeGreaterThan(0);
});

test('the parade shows the command centre at every level, each with posts of its own', () => {
  freshGame();
  emptyPlain();
  zoneParade(CAMPS_ON_PARADE.human.zones.at(-1) as ParadeRow).play(0);
  const cities = BLD.filter((b) => b.alive && b.def.key === 'cc').sort((a, b) => a.x - b.x);
  expect(cities.map((b) => b.lv)).toEqual([1, 2, 3]);
  let guards: ReturnType<typeof garrisonPerch>[] = [];
  for (const b of cities) {
    const slots = Array.from({ length: b.st.garrison ?? 0 }, (_, i) => garrisonPerch('cc', i, b.lv));
    expect(slots.slice(0, guards.length)).toEqual(guards);
    guards = slots;
    expect(new Set(slots.map((p) => [p.x, p.y, p.z].join('/'))).size).toBe(2 + 2 * b.lv);
  }
});

test('Thornwood exhibits every item, including three separate weapon previews and a peaceful pack yak', () => {
  expect(EXHIBITS.slice(EXHIBITS.indexOf(THORNWOOD_VIEW) + 1)).toEqual(THORNWOOD_MODELS);
  expect(new Set(THORNWOOD_MODELS.map((x) => x.model)).size).toBe(20);
  const glyphs: Record<string, number[][][]> = JSON.parse(outlines);
  const sites = THORNWOOD_MODELS.filter((x) => 'landmark' in x);
  expect(sites).toHaveLength(3);
  for (const site of sites) for (const c of site.name) expect(glyphs[c]?.length, c).toBeGreaterThan(0);
  expect(THORNWOOD_MODELS.filter((x) => 'scenery' in x && x.equipment)).toHaveLength(3);
  const actors = THORNWOOD_MODELS.filter((x) => 'actor' in x);
  expect(actors).toHaveLength(9);
  for (const a of actors) {
    expect(a.actor.stride).toBeGreaterThan(0);
    expect(!!a.actor.pacific).toBe(a.model === 'caravan-yak');
    if (!a.actor.pacific) expect(a.actor.contact[2] * a.scale).toBeGreaterThan(a.actor.shot ? 6 : 1);
  }
});
