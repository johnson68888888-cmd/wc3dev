// The buildings of the horde camp as rows: numbers, prices, prerequisites, recipes, disciplines, rites and outworks
// from the web game's own tables. Run from the repository root after changing them there:
// node native/bastion/tools/colony-rules.mjs
import { lines, save } from './move-rows.mjs';
import { webTables } from './web-data.mjs';

const { server, web } = await webTables();
const [
  { COLONY, COLONY_KEYS, FACTORIES },
  { BRANCHES, DISCIPLINES, HELPERS, INDUSTRY },
  { SHOTS },
  { STORAGE },
  { riseOf },
  { BATTERY },
  { OUTPOST },
] = [
  await web('horde-sites'),
  await web('horde-industry'),
  await web('shots'),
  await web('storage'),
  await web('rise'),
  await web('batteries'),
  await web('siege'),
];
/** In matches before the expansion. The switch core:colony.expansion hides every other building of the camp. */
const FIRST = ['S01', 'S03', 'R01', 'R02', 'R03', 'R04', 'T03'];
const core = (k) => `core:${k}`;
const goods = (v) => [v.essence, v.bone, v.soul];
/** What no camp building differs in, or only the native game knows. A row that is there keeps its own. */
const COMMON = {
  ...{ name: '', hp: 0, armor: 0, shield: '', damage: 0, attack: 'core:normal', rate: 1, range: 0, splash: 0 },
  ...{ gold: 0, wood: 0, seconds: 0, pop: 0, needs: [], key: '', model: '', level: 1, zone: 0, income: [0, 0] },
  ...{ min: 0, train: [], multi: 1, garrison: 0, sight: 0, light: false, flammable: 0, note: '', shot: 40, arc: -1 },
  ...{ high: 3.66, noise: 1, width: 0, depth: 0, height: 0, saw: [9, 32, 4, 8], perches: [], perchScale: 0.9 },
  ...{ art: '', upgrades: [], menu: -1, help: '', icon: [], material: 'flesh' },
};
/** What a shot does besides its damage is written into the web game's flight (foeLand in units/proj-foe.ts): whoever
 *  stands beside the mark is spared half of a blast, and the binder holds its mark for two seconds. */
const TOUCH = { D03: { spare: 0.5 }, D04: { bind: 2 }, D05: { spare: 0.5 } };
function building(k, old) {
  const d = COLONY[k];
  const gun = d.dmg && {
    ...{ damage: d.dmg, attack: core(d.atkType), rate: d.rate, range: d.range, splash: d.splash ?? 0 },
    ...{ shot: SHOTS.bolt.spd, arc: SHOTS.bolt.arc, high: SHOTS.boltY, noise: SHOTS.bolt.noise },
  };
  return {
    ...COMMON,
    ...old,
    ...{ name: d.name, hp: d.hp, armor: d.armor, shield: core(d.armorType), seconds: d.bt, zone: d.terr },
    ...{ needs: d.requires.map(core), key: core(k), model: k, art: k, sight: d.sight, flammable: d.flammable },
    ...{ note: d.note, help: d.note, width: d.w, depth: d.depth, height: d.h },
    icon: ['colony', 8, 4, COLONY_KEYS.indexOf(k)],
    ...gun,
    ...TOUCH[k],
  };
}
/** The altar opens with whichever discipline is learnt first, the rostrum with any stitching works
 *  (industryCheck in games/bastion3d/src/buildings/tech.ts). */
function gates(k) {
  const { tech } = COLONY[k];
  if (tech) return { tech: [tech] };
  if (k === 'T03') return { tech: Object.keys(DISCIPLINES).filter((t) => DISCIPLINES[t].lab !== k) };
  return k === 'T04' ? { any: COLONY_KEYS.filter((s) => s.startsWith('S')).map(core) } : {};
}
const plot = (k) => ({
  ...{ site: core(k), goods: goods(COLONY[k]), alarm: COLONY[k].alarm, ...gates(k) },
  ...(COLONY[k].fells && { fells: true }),
  ...(!FIRST.includes(k) && { expansion: true }),
});
const unit = (id) => core(['S02', 'S04'].includes(id) ? id : `horde-${id}`);
function recipe(k, old) {
  const { product, price, seconds } = FACTORIES[k];
  return { at: core(k), product: unit(product), price: goods(price), seconds, ...(old && { attack: old.attack }) };
}
const I = INDUSTRY;
const rites = {
  disciplines: Object.entries(DISCIPLINES).map(([kind, d]) => ({
    ...{ kind, name: d.name, lab: core(d.lab), need: core(d.need), price: goods(d.cost), seconds: d.time },
  })),
  branches: BRANCHES.map(({ base, support, rite, temple, escort, opening }) => ({
    ...{ base, support: core(support), rite, temple: core(temple), escort: core(escort), opening: core(opening) },
    apron: riseOf(FACTORIES[temple].product).apron,
  })),
  ...{ cooldown: I.cooldown, rebirth: I.rebirth, maxTax: I.maxTax, retry: I.retry, shove: I.shove },
  ...{ commit: I.commit, pivot: I.pivot },
  fear: {
    ...{ memory: I.memory, gun: I.guns, wall: I.wall, hero: I.hero, mass: I.mass },
    // horde-director.ts writes out how many soldiers of a crowd count for nothing.
    ...{ few: 3, density: I.density, crowds: I.slots },
  },
  guard: {
    ...{ wait: I.convene, parade: I.parade, rendezvous: I.rendezvous, reach: I.forward, most: I.slots },
    ...{ radius: I.escortRadius, march: I.escortSlots },
  },
};
/** The first five stand as plain numbers in the web's code: crowded (horde-orders.ts), hordeReserve (horde-economy.ts),
 *  reinforce and diversify (horde-director.ts). */
const muster = {
  ...{ retry: I.retry, elbow: 0.55, learned: 350, temple: 4, spread: 2 },
  ...{ crisis: STORAGE.crisis, spare: I.spare, invest: STORAGE.invest, expand: STORAGE.expand },
  ...{ extra: STORAGE.hordeFighters, rally: I.rally, raid: I.forward, pause: I.interval },
  ...{ party: I.slots },
};
/** The order in which a rich camp adds what it lacks is that of diversify in ai/horde-director.ts. */
const outworks = {
  wall: {
    ...{ court: INDUSTRY.courtRadius, bank: INDUSTRY.bankRadius, apron: INDUSTRY.apron, bastion: INDUSTRY.bastion },
    ...{ wing: INDUSTRY.wing, distance: INDUSTRY.wallDistance, tries: INDUSTRY.wallBudget, retry: INDUSTRY.wallRetry },
    ...{ rebuild: INDUSTRY.rebuild, aside: INDUSTRY.aside, reserve: INDUSTRY.outerReserve },
  },
  guns: {
    ...{ max: BATTERY.horde, extra: STORAGE.hordeGuns, stock: BATTERY.stock, clearance: BATTERY.clearance },
    ...{ remote: BATTERY.remote, shield: BATTERY.shield, offset: BATTERY.offset, spread: BATTERY.spread },
    ...{ fallback: BATTERY.fallback, flanks: BATTERY.flanks },
  },
  extras: ['R05', 'T04', 'D04', 'D03', 'D05', 'R06', 'T05'].map(core),
  salvage: OUTPOST.build,
  marshal: {
    ...{ at: core(HELPERS.H04.home), unit: unit('H04'), price: goods(HELPERS.H04.cost), seconds: HELPERS.H04.time },
  },
  portal: INDUSTRY.forward,
};
/** Puts each row where its key already stands, or at the end. */
function merge(rows, made) {
  for (const row of made) {
    const i = rows.findIndex((r) => r.key === row.key);
    rows.splice(i < 0 ? rows.length : i, i < 0 ? 0 : 1, row);
  }
  return rows.map((r) => JSON.stringify(r));
}
const sites = lines('buildings.jsonl').map(JSON.parse);
const made = COLONY_KEYS.map((k) =>
  building(
    k,
    sites.find((row) => row.key === core(k)),
  ),
);
save('buildings.jsonl', merge(sites, made));
const rules = lines('rules.jsonl').map(JSON.parse);
const { value } = rules.find((row) => row.key === 'core:colony');
const old = value.plots.map((p) => p.site);
const order = [...FIRST, ...COLONY_KEYS].map(core).filter((k, i, all) => all.indexOf(k) === i);
const camp = order.toSorted((a, b) => (old.indexOf(a) + 1 || 99) - (old.indexOf(b) + 1 || 99));
value.plots = [...value.plots.filter((p) => !order.includes(p.site)), ...camp.map((k) => plot(k.slice(5)))];
value.factories = Object.keys(FACTORIES).map((k) =>
  recipe(
    k,
    value.factories.find((f) => f.at === core(k) && f.attack),
  ),
);
value.expansion ??= false;
save(
  'rules.jsonl',
  merge(rules, [
    { key: 'core:rites', value: rites },
    { key: 'core:muster', value: muster },
    { key: 'core:outworks', value: outworks },
  ]),
);
await server.close();
console.log(made.length, 'buildings', value.plots.length, 'plots', value.factories.length, 'recipes');
