// The laboratory's catalogue, from the web game's own lab data. What is not ported yet stays in it as `missing`.
import fs from 'node:fs';
import { createServer } from 'vite';
import { COLONY } from '../../../games/bastion3d/src/data/horde-sites.ts';

const root = 'games/bastion3d';
const core = 'native/bastion/data/core/';
const server = await createServer({
  root,
  configFile: `${root}/vite.config.ts`,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
const web = (file) => server.ssrLoadModule(`/src/data/${file}.ts`);
const rows = (file) => fs.readFileSync(`${core}${file}.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);

const units = rows('units');
const sites = rows('buildings');
const lands = new Map();
for (const map of rows('maps'))
  for (const s of map.layer?.sites ?? []) if (!lands.has(s.skin)) lands.set(s.skin, [map.key, s]);
const rule = (key) => rows('rules').find((r) => r.key === `core:${key}`).value;
const [{ kin }, { plots, expansion }] = [rule('legion'), rule('colony')];
const trained = new Set(kin.flatMap((k) => [k.unit, ...k.also]));
/** Two of the camp's fighters share a name with a plain body: the one with moves is meant. */
const named = (name) => units.filter((u) => u.name === name);
const unit = (name) => (named(name).find((u) => trained.has(u.key)) ?? named(name)[0])?.key;
/** What the switch hides stays an exhibit of the camp, with the chores of its stand (client/lab/view.gd). */
const hidden = (k) => !expansion && plots.some((p) => p.expansion && p.site === k);
const site = (name) => sites.find((b) => b.name === name && !hidden(b.key))?.key;

const [
  pages,
  parade,
  legion,
  natures,
  sky,
  machines,
  dragon,
  arcane,
  mages,
  halls,
  court,
  tide,
  wood,
  canyon,
  caldera,
  stag,
  skills,
  wild,
] = await Promise.all(
  [
    'lab-pages',
    'parade',
    'legion',
    'calamity-natures',
    'sky-lab',
    'sky-units',
    'sky-boss',
    'arcane-lab',
    'arcane',
    'tide-lab',
    'court-wild',
    'tide',
    'thornwood-lab',
    'canyon-lab',
    'caldera',
    'thornwood-skills',
    'skills',
    'model-lab',
  ].map(web),
);
/** Names the two games write differently. */
const ALIAS = { 星帽魔女: '万法之主', 奥术星神: '万法之主·奥术星神', 蚀日女皇: '万法之主·蚀日女皇' };
/** Neutral buildings by the look they have on this game's maps. */
const SKIN = {
  矮人雇佣兵营: 'mercenary-hall',
  废弃铁矿: 'iron-mine',
  宝石矿: 'gem-mine',
  废弃堡垒: 'lost-fort',
  传送门: 'gate',
  树脂工坊: 'resin-works',
  守林人营地: 'warden-lodge',
  林间商站: 'forest-depot',
  鹿角祭石: 'antler-stone',
  沉没王庭: 'court-palace',
  潮汐神殿: 'court-temple',
  海神圣泉: 'court-spring',
  深渊宝库: 'court-vault',
  远古海神石碑: 'court-stele',
  龙脊机械工坊: 'sky-works',
  苍穹能源圣殿: 'sky-shrine',
  龙皇神庭: 'sky-palace',
  三联机兵巢: 'sky-hive',
  星核宝库: 'sky-vault',
  万象天空城: 'arcane-palace',
  大魔法学院: 'arcane-college',
  元素祭坛: 'arcane-altar',
  魔力水晶矿: 'arcane-mine',
  禁咒图书馆: 'arcane-library',
  奥术传送阵: 'arcane-portal',
  金矿: 'mine',
  伐木营地: 'lumber',
  哨塔废墟: 'tower',
  烽火台: 'beacon',
  圣泉: 'shrine',
  落石机关: 'trap',
  宝藏: 'cache',
  营火: 'campfire',
  沉船: 'wreck',
};
/** Shown by client/lab/still.gd or in a battle's own woods. */
const STILL = { 驮货牦牛: { still: 'yak' }, 掉落物: { still: 'loot' }, 林间草地: { glade: true } };
const text = (s) => (typeof s === 'string' ? s : undefined);
const deed = (name, note, slot) => ({
  name,
  ...(text(note) && { note }),
  ...(slot === undefined ? { missing: true } : { slot }),
});

const NOTES = {
  逆时: '时光倒流：4.4 米内的敌人被拽回 1.5 秒前站的位置，受伤并定身 0.7 秒；天父找回期间失去的生命。',
};
/** The horde camp's fighters. Slot -1 is the ordinary blow. */
function raid(name) {
  const own = (k) => k.reign || k.id === 'father' || k.moves.some((m) => m.chore);
  const toils = kin.find((k) => k.unit === unit(name) && own(k));
  if (toils) return toils.moves.map((m, i) => deed(m.name, NOTES[m.name], i - 1));
  const host = legion.HOST.find((h) => h.name === name);
  const raise = '每 8 秒把 6 米内至多 3 具尸体唤为半血行尸，每波至多 30 具。';
  if (!host) return name === '唤尸骨巫' ? [deed('唤起亡者', raise, 0)] : [];
  const known = (i) => (trained.has(unit(host.name)) ? i - 1 : undefined);
  return host.moves.map((m, i) => deed(m.skill?.name ?? m.key, m.skill?.text, known(i)));
}
const heroes = ['守夜人', '铸铁守卫', '烈刃剑圣', '霜誓骑士'];
function calamity(name, nature) {
  const form = units.find((u) => u.lord && u.name === name)?.lord;
  // Slot 0 is the ordinary blow, 1 the great move, and the others follow in the order of the clips.
  const known = (n) => {
    const i = form?.clips.findIndex((c) => c.name === n) ?? -1;
    return i < 3 ? undefined : i > 4 ? i - 3 : 4 - i;
  };
  const list = Object.values(nature.moves).map((m) => deed(m.name, m.note, known(m.name)));
  if (form && !list.some((m) => m.slot === 0)) delete Object.assign(list[0], { slot: 0 }).missing;
  const wakes = form?.clips.findIndex((c) => ['Shroud', 'Redden'].includes(c.key)) ?? -1;
  if (wakes >= 0) list.push(deed('觉醒', '生命跌到界线时，它化为第二形态', wakes - 3));
  const born = form?.clips.findIndex((c) => c.key === 'Birth') ?? -1;
  if (born >= 0) list.push(deed('诞生', '巢穴崩开，它从里面出来', born - 3));
  return list;
}
/** The moves of an exhibit in the web game, each with the slot that plays it here. */
function moves(name) {
  const hero = heroes.indexOf(name);
  if (hero >= 0)
    return Object.values(skills.SKILL)
      .slice(hero * 5, hero * 5 + 5)
      .map((s, i) => deed(s.name, undefined, i))
      .concat(deed('武器觉醒', '武器强化到顶级时，大地的光汇入武器，再随一击迸发', 5));
  const nature = Object.values(natures.NATURES).find((n) => n.name === name);
  if (nature) return calamity(name, nature);
  if (name === caldera.MOUNTAIN_LORD.name)
    return ['裂地熔脊', '陨火连珠', '火山喷发'].map((n, i) => deed(n, undefined, i));
  if (name === '荆冠鹿王')
    return [stag.THORN_TIDE, stag.THORN_BLOOM, stag.HORN_RUSH].map((m, i) => deed(m.name, undefined, i));
  const fighter = Object.entries(court.COURT_STATS).find(([, c]) => c.name === name)?.[0];
  if (fighter) {
    const c = tide.COURT[fighter];
    // Slot -1 is the ordinary blow.
    return [c.blow, ...Object.values(c.skills)].map((m, i) => deed(m.name, m.note, i - 1));
  }
  const machine = Object.entries(machines.UNIT).find(([, u]) => u.name === name);
  if (machine) {
    const [id, u] = machine;
    const grand = (dragon.MOVES[id] ?? []).map((m, i) => deed(m.name, m.note, i));
    return [deed(u.blow, undefined, -1), ...(grand.length ? grand : [deed(u.skill, u.note, 0)])];
  }
  const mage = Object.entries(mages.KIN).find(([, k]) => k.name === name)?.[0];
  if (mage)
    return [
      ...mages.MAGE_MOVES[mage].map((m, i) => deed(m.name, m.note, i - 1)),
      ...(['F1', 'S03A'].includes(mage) ? [deed('化身', '生命跌到界线时，她在光里化为下一个自己', 3)] : []),
    ];
  return raid(name);
}
/** The buildings of the horde camp and whatever stands by itself (props.mjs), by name. */
const CAMP = { 主巢: 'hive', 尸巢: 'nest', 嚎叫图腾: 'totem', 尸坑: 'pit', 骨刺塔: 'spike', 孵化池: 'pool' };
for (const [id, c] of Object.entries(COLONY)) CAMP[c.name] = id;
const { props } = JSON.parse(fs.readFileSync('native/bastion/out/data/props.json', 'utf8'));
for (const [id, p] of Object.entries(props)) CAMP[p.name] = id;
const TIER = { 要塞: ['指挥中心', 1], 堡垒: ['指挥中心', 2] };
function exhibit(name) {
  const [base, level] = TIER[name] ?? [ALIAS[name] ?? name, undefined];
  const k = unit(base);
  const b = site(base);
  const land = lands.get(SKIN[name]);
  // The web names a building after whoever comes out of it. The moves are his.
  const list = k ? moves(name) : [];
  const out = { name };
  if (k) out.unit = k;
  else if (b) Object.assign(out, { site: b }, level && { level });
  else if (land) out.land = [land[0], land[1].skin];
  else if (CAMP[name]) out.colony = CAMP[name];
  else if (STILL[name]) Object.assign(out, STILL[name]);
  else out.missing = true;
  if (list.length) out.moves = list;
  return out;
}
/** Who steps out of the widow's coffins. The web shows them only beside her, and their moves have no names there. */
function retinue() {
  const own = { 血剑近卫: ['突刺', '血月三斩'], 血术士: ['血矢', '血星坠'], 血镰行刑官: ['横刈', '血镰收割'] };
  const moves = (list) => list.map((n, i) => deed(n, undefined, i - 1));
  return Object.entries(own).map(([name, list]) => ({ name, unit: unit(name), moves: moves(list) }));
}
const group = (name, names) => ({ name, items: [...new Set(names)].map(exhibit) });
const zoned = (zones, items) =>
  Object.entries(zones).map(([id, z]) =>
    group(
      z.name ?? z,
      Object.values(items)
        .filter((i) => i.zone === id)
        .map((i) => i.name),
    ),
  );
/** The fighters of a country, then what stands in it. */
function country(models) {
  const all = Object.values(models);
  const names = (acts) => all.filter((m) => !m.actor === !acts).map((m) => m.name);
  return [group('单位', names(true)), group('建筑与场景', names(false))];
}
const dressing = Object.entries(props)
  .filter(([id]) => id.startsWith('dress-'))
  .map(([, p]) => p.name);
const extra = JSON.parse(fs.readFileSync('art/manifest.json')).assets.filter((a) => a.native?.exhibit);
const outdoors = wild.shelvesOf('wild').slice(1);
const LIST = {
  human: parade.CAMPS_ON_PARADE.human.zones.map((z) =>
    group(
      z.name,
      z.posts.map((p) => p.name),
    ),
  ),
  legion: parade.CAMPS_ON_PARADE.legion.zones.map((z) =>
    group(
      z.name,
      z.posts.map((p) => p.name),
    ),
  ),
  calamity: [
    group(
      '灾厄',
      Object.values(natures.NATURES).map((n) => n.name),
    ),
    { name: '遗后的侍从', items: retinue() },
  ],
  canyon: country(canyon.CANYON_MODELS),
  thornwood: country(wood.THORNWOOD_MODELS),
  tide: [
    group(
      '单位',
      Object.values(court.COURT_STATS).map((c) => c.name),
    ),
    group(
      '建筑',
      Object.values(halls.HALLS).map((h) => h.name),
    ),
    group(
      '法器',
      Object.values(halls.ARMS).map((h) => h.name),
    ),
  ],
  sky: zoned(sky.ZONES, sky.SKY),
  arcane: zoned(arcane.ARCANE_ZONES, arcane.ARCANE),
  wild: [
    ...outdoors.map((s) =>
      group(
        s.name,
        s.items.map((i) => i.name),
      ),
    ),
    group('领地装饰', dressing),
    { name: '战场与林地', items: extra.map((a) => ({ name: a.native.exhibit, still: a.name })) },
  ],
};
const book = Object.entries(pages.LAB_SIDES).flatMap(([side, ids]) =>
  ids.map((id) => ({ id, side, name: pages.LAB_PAGES[id], groups: LIST[id] })),
);
fs.writeFileSync('native/bastion/client/lab/catalog.json', `${JSON.stringify(book, null, 1)}\n`);
const there = (list) => list.filter((i) => !i.missing).length;
for (const p of book) {
  const all = p.groups.flatMap((g) => g.items);
  const acts = all.flatMap((i) => i.moves ?? []);
  const lost = all.filter((i) => i.missing).map((i) => i.name);
  console.log(
    `${p.name}: 模型 ${there(all)}/${all.length}, 招式 ${there(acts)}/${acts.length} 缺模型: ${lost.join('、')}`,
  );
}
await server.close();
process.exit(0);
