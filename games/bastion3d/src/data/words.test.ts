// Texts written as whole sentences: every number in them must be one of the rules they tell of.
import { expect, test } from 'vitest';
import { ECHO, MAGE_IDS, MAGE_MOVES } from './arcane.ts';
import { ECO_TICK } from './game.ts';
import { HORDE_TABLE } from './horde-buildings.ts';
import { INDUSTRY } from './horde-industry.ts';
import { COLONY } from './horde-sites.ts';
import { HOST_AILMENT } from './host-blows.ts';
import { ELITE_PASSIVE } from './host-skills.ts';
import { HOST } from './legion.ts';
import { MAP_SITE } from './map-layer.ts';
import { MAP_PRESETS } from './map-presets.ts';
import { OUTPOST } from './siege.ts';

/** All numbers inside `o`, as they may be worded: as they are, rounded, as a share and as the share lost or won. */
function numbers(o: unknown): number[] {
  if (typeof o === 'number') return [o, Math.round(o), ...[o, 1 - o, o - 1].map((n) => Math.round(n * 100))];
  return o && typeof o === 'object' ? Object.values(o).flatMap(numbers) : [];
}
/** The numbers of `text` that are none of `rules`, with the text. */
function strangers(text: string | undefined, ...rules: unknown[]): string[] {
  const known = new Set(numbers(rules));
  return [...(text?.matchAll(/\d+(\.\d+)?/g) ?? [])]
    .filter(([n]) => !known.has(Number(n)))
    .map(([n]) => `${n}: ${text}`);
}

test("each number in a legion skill's words is one of its rules", () => {
  const wrong = HOST.flatMap(({ moves }) =>
    moves.flatMap(({ skill, range, events }) =>
      strangers(skill.text, skill.amount, range, events, ELITE_PASSIVE, HOST_AILMENT),
    ),
  );
  expect(wrong).toEqual([]);
});

test("each number in a court move's words is one of its rules", () => {
  expect(MAGE_IDS.flatMap((id) => MAGE_MOVES[id].flatMap((m) => strangers(m.note, ECHO)))).toEqual([]);
});

test("each number in a horde building's words is one of its rules", () => {
  const { limit, aura, ward, period } = OUTPOST;
  const wrong = Object.values({ ...HORDE_TABLE, ...COLONY }).flatMap(({ note, ...def }) => {
    const { alarm, ie } = { alarm: 0, ie: 0, ...def };
    return strangers(note, 1, limit, aura, ward, period, alarm, ie, ECO_TICK, INDUSTRY.store);
  });
  expect(wrong).toEqual([]);
});

test("each number in a map's words is one of its own", () => {
  const wrong = MAP_PRESETS.flatMap(({ layer }) => {
    const { triggers, features, randomCamps } = layer;
    const said = triggers.flatMap((r) => r.do.flatMap((act) => ('say' in act ? [act.say] : [])));
    return [...features, ...said].flatMap((text) => strangers(text, triggers, randomCamps, MAP_SITE, ECO_TICK));
  });
  expect(wrong).toEqual([]);
});
