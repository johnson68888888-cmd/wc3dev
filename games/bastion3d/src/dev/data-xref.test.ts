// Cross-references every data table: each key has a Chinese name, a description, an icon glyph, a hotkey where it has
// one and a DESIGN.md mention; requires / loot / hint references resolve; no icon key is orphaned. One report.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { AFFIX, AFFIX_KEYS, GEAR, GEAR_KEYS, SLOT_POOL } from '../data/affixes.ts';
import { BDEF, BUILD_ORDER, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { CURSE, CURSE_KEYS } from '../data/curses.ts';
import { HERO_KINDS, HEROES, type HeroKindDef } from '../data/hero.ts';
import { HINTS } from '../data/hints.ts';
import { IDEF } from '../data/items.ts';
import { LEGEND, LEGEND_KEYS } from '../data/legend.ts';
import { LOOT_SRC, RANK_LOOT, ZOMBIE_LOOT } from '../data/loot.ts';
import { SET_KEYS, SETS } from '../data/sets.ts';
import { SKILL, SKILL_KEYS } from '../data/skills.ts';
import { STATUS, STATUS_KEYS } from '../data/status.ts';
import { STONE, STONE_KEYS } from '../data/stones.ts';
import { UDEF } from '../data/units.ts';
import { UPG } from '../data/upgrades.ts';
import { ZRANK, ZT } from '../data/zombies.ts';
import { buildingInfo, itemTip, trainTip } from '../hud/describe.ts';
import { curseText, legendText, setText, stoneText } from '../hud/gear-text.ts';
import { buildKey, skillHotkey, trainKey } from '../hud/hotkeys.ts';
import { CURSE_ICON, GEAR_ICON, ITEM_ICON, STONE_ICON } from '../hud/icons/items.ts';
import { ART_ICON, LEGEND_ICON, SET_ICON } from '../hud/icons/loot.ts';
import { SKILL_ICON, TALENT_ICON } from '../hud/icons/skills.ts';
import { STAT_ICON } from '../hud/icons/stats.ts';
import { STATUS_ICON } from '../hud/icons/status.ts';
import { WORLD_ICON } from '../hud/icons/world.ts';
import { skillTip, talentTip } from '../hud/skill-text.ts';
import { builderOf, HUMAN } from '../sim/faction.ts';
import { DESIGN_MD } from './design-doc.ts';

const md = DESIGN_MD;
const section = (h: string): string => md.split(`\n## ${h}`)[1]?.split('\n## ')[0] ?? '';
const BLDS: BuildingDef[] = Object.values(BDEF);
/** The player's buildings: on the build bar and in the economy table (the horde's are in 尸潮建筑). */
const MINE = (k: string): boolean => builderOf(k as BuildingKey) === HUMAN;
const HAN = /\p{Script=Han}/u;
const gaps: string[] = [];
const gap = (what: string, ok: boolean): void => void (ok || gaps.push(what));
const keysOf = (t: object): string[] => Object.keys(t);

const talentMd = section('天赋') + section('铸铁守卫天赋') + section('烈刃剑圣天赋') + section('霜誓骑士天赋');
const talents = HERO_KINDS.flatMap((k) =>
  HEROES[k].talents.flatMap((tier) => tier.picks.map((t) => ({ t, aura: HEROES[k].aura }))),
);

/** `kind:key` has a Chinese name and a DESIGN.md line (`needle` inside section `sec`). */
function named(kind: string, key: string, name: string, sec: string, needle = name): void {
  gap(`${kind}:${key} name '${name}' has no Chinese`, HAN.test(name));
  gap(`${kind}:${key} not in DESIGN.md ## ${sec} (${needle})`, section(sec).includes(needle));
}

/** DESIGN.md section listing skill k: its hero's own, else the shared one. */
function skillSec(k: string): string {
  if (HEROES.iron.skills.includes(k as never)) return '铸铁守卫技能';
  if (HEROES.blademaster.skills.includes(k as never)) return '烈刃剑圣技能';
  return HEROES.lichking.skills.includes(k as never) ? '霜誓骑士技能' : '英雄技能';
}

function checkNames(): void {
  for (const d of BLDS) named('building', d.key, d.name, MINE(d.key) ? '经济' : '尸潮建筑', `| ${d.name} |`);
  for (const d of Object.values(UDEF)) named('unit', d.key, d.name, '单位', `| ${d.name} |`);
  for (const [k, d] of Object.entries(IDEF)) named('item', k, d.name, '英雄与物品', `| ${d.name} |`);
  for (const [i, z] of ZT.entries()) named('zombie', String(i), z.name, '僵尸', `| ${z.name} |`);
  for (const k of SKILL_KEYS) named('skill', k, SKILL[k].name, skillSec(k), `| ${SKILL[k].name} |`);
  for (const { t } of talents) {
    gap(`talent ${t.name} not in DESIGN.md talent tables`, talentMd.includes(`${t.name}：`));
    gap(`talent ${t.name} name has no Chinese`, HAN.test(t.name));
  }
  checkGearNames();
}

function checkGearNames(): void {
  for (const k of LEGEND_KEYS) named('legend', k, LEGEND[k].name, '传奇装备');
  for (const k of SET_KEYS) {
    named('set', k, SETS[k].name, '套装');
    for (const p of SETS[k].pieces) named('set-piece', `${k}/${p.base}`, p.name, '套装');
  }
  for (const k of STONE_KEYS) named('stone', k, STONE[k].name, '魂石镶嵌');
  for (const k of CURSE_KEYS) named('curse', k, CURSE[k].name, '诅咒装备');
  for (const k of HERO_KINDS) {
    const a = (HEROES[k] as HeroKindDef).artifact;
    if (a) named('artifact', k, a.name, '英雄神器');
  }
  for (const k of GEAR_KEYS) gap(`gear:${k} name has no Chinese`, HAN.test(GEAR[k].name));
  for (const k of AFFIX_KEYS) gap(`affix:${k} name has no Chinese`, HAN.test(AFFIX[k].name));
  for (const k of STATUS_KEYS) gap(`status:${k} name/tip has no Chinese`, HAN.test(STATUS[k].name + STATUS[k].tip));
}

function checkDescs(): void {
  const empty = (what: string, s: string): void => gap(`${what} has no description text`, HAN.test(s));
  for (const d of BLDS) empty(`building:${d.key}`, buildingInfo(d));
  for (const d of Object.values(UDEF)) if (!d.hero) empty(`unit:${d.key}`, trainTip(d));
  for (const [k, d] of Object.entries(IDEF)) empty(`item:${k}`, itemTip(d));
  for (const k of SKILL_KEYS) empty(`skill:${k}`, skillTip(k));
  for (const { t, aura } of talents) empty(`talent:${t.name}`, talentTip(t, aura));
  for (const k of LEGEND_KEYS) empty(`legend:${k}`, legendText(k));
  for (const k of SET_KEYS) empty(`set:${k}`, setText(k).join(''));
  for (const k of STONE_KEYS) empty(`stone:${k}`, stoneText(k));
  for (const k of CURSE_KEYS) empty(`curse:${k}`, curseText(k));
}

/** Table `t` has exactly the keys `want`: a missing glyph and an orphan glyph are both gaps. */
function sameKeys(label: string, t: object, want: readonly string[]): void {
  const have = keysOf(t);
  for (const k of want) gap(`${label}: no glyph for ${k}`, have.includes(k));
  for (const k of have) gap(`${label}: orphan glyph ${k}`, want.includes(k));
}

const src = (dir: string): string[] =>
  readdirSync(new URL(dir, import.meta.url), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.tsx?$/.test(f.name) && !/\.(test|bench)\.ts$/.test(f.name))
    .map((f) => readFileSync(`${f.parentPath}/${f.name}`, 'utf8'));
const code = src('..').join('\n');

/**
 * Whether an icon name (`key`, `leg:key`, `set:key:i`, `status:key`, `stone:` / `curse:` / `stat:key`) names a glyph in
 * the icon tables.
 */
function iconExists(name: string): boolean {
  const [g, k = '', i = ''] = name.split(':');
  const flat: object = { ...WORLD_ICON, ...ITEM_ICON, ...SKILL_ICON };
  if (!name.includes(':')) return g in flat;
  if (g === 'leg') return k in LEGEND_ICON;
  if (g === 'status') return k in STATUS_ICON;
  if (g === 'stone') return k in STONE_ICON;
  if (g === 'curse') return k in CURSE_ICON;
  if (g === 'stat') return k in STAT_ICON;
  return g === 'set' && k in SET_ICON && Number(i) < SET_ICON[k as keyof typeof SET_ICON].length;
}

function checkIcons(): void {
  const worldData = [...Object.keys(BDEF), ...Object.keys(UDEF)];
  const extra = keysOf(WORLD_ICON).filter((k) => !worldData.includes(k));
  for (const k of worldData) gap(`world icon: no glyph for ${k}`, k in WORLD_ICON);
  for (const k of extra)
    gap(`world icon: ${k} is not a building/unit and no code names it`, new RegExp(`['"\`]${k}['"\`]`).test(code));
  sameKeys('item icon', ITEM_ICON, keysOf(IDEF));
  sameKeys('skill icon', SKILL_ICON, SKILL_KEYS);
  sameKeys('gear icon', GEAR_ICON, GEAR_KEYS);
  sameKeys('legend icon', LEGEND_ICON, LEGEND_KEYS);
  sameKeys('stone icon', STONE_ICON, STONE_KEYS);
  sameKeys('curse icon', CURSE_ICON, CURSE_KEYS);
  sameKeys(
    'talent icon',
    TALENT_ICON,
    talents.map(({ t }) => t.name),
  );
  sameKeys(
    'artifact icon',
    ART_ICON,
    HERO_KINDS.filter((k) => 'artifact' in HEROES[k]),
  );
  sameKeys('set icon', SET_ICON, SET_KEYS);
  for (const k of SET_KEYS) gap(`set icon ${k}: not 3 pieces`, SET_ICON[k].length === SETS[k].pieces.length);
  const icons = STATUS_KEYS.map((k) => STATUS[k].icon);
  sameKeys(
    'status icon',
    STATUS_ICON,
    icons.filter((n) => n.startsWith('status:')).map((n) => n.slice(7)),
  );
  for (const n of icons) gap(`status icon ${n} resolves to no glyph`, iconExists(n));
}

function checkHotkeys(): void {
  for (const k of Object.keys(BDEF).filter((b) => b !== 'cc' && MINE(b))) {
    gap(`building:${k} is not in BUILD_ORDER (no build key)`, (BUILD_ORDER as readonly string[]).includes(k));
  }
  for (const k of BUILD_ORDER) gap(`build key for ${k} is empty`, buildKey(k) !== '');
  for (const d of BLDS) {
    for (const [n, u] of (d.trains ?? []).entries()) {
      gap(`building:${d.key} trains unknown unit ${u}`, u in UDEF);
      gap(`train key ${n} of ${d.key} is empty`, trainKey(n) !== '');
    }
  }
  const trained = new Set(BLDS.flatMap((d) => d.trains ?? []));
  for (const k of Object.keys(UDEF))
    if (!UDEF[k as keyof typeof UDEF].summon)
      gap(`unit:${k} is trained by no building`, trained.has(k as keyof typeof UDEF));
  const heroSkills = new Set<string>();
  for (const k of HERO_KINDS) {
    const h: HeroKindDef = HEROES[k];
    for (const [n, s] of h.skills.entries()) {
      heroSkills.add(s);
      gap(`skill key ${n} of hero ${k} is empty`, skillHotkey(n) !== '');
    }
    gap(`hero ${k}: ult/aura not among its skills`, h.skills.includes(h.ult) && h.skills.includes(h.aura));
  }
  for (const k of SKILL_KEYS) gap(`skill:${k} belongs to no hero`, heroSkills.has(k));
}

function checkRefs(): void {
  const bld = Object.keys(BDEF);
  const need = (what: string, req: readonly string[] = []): void => {
    for (const r of req) gap(`${what} requires unknown building ${r}`, bld.includes(r));
  };
  for (const d of BLDS) need(`building:${d.key}`, d.requires);
  for (const d of Object.values(UDEF)) need(`unit:${d.key}`, d.requires);
  for (const [k, lv] of Object.entries(UPG))
    for (const [i, l] of lv.entries()) need(`upgrade ${k} lv${i + 2}`, l.requires);
  checkLoot();
  checkGearRefs();
}

function checkLoot(): void {
  gap('ZOMBIE_LOOT does not cover every zombie type', ZOMBIE_LOOT.length === ZT.length);
  gap('RANK_LOOT does not cover every ZRANK', RANK_LOOT.length === Object.keys(ZRANK).length);
  for (const s of [...ZOMBIE_LOOT, ...RANK_LOOT]) gap(`loot source ${s} unknown`, s === null || s in LOOT_SRC);
  const usedSrc = new Set<string>([...ZOMBIE_LOOT, ...RANK_LOOT.filter((s) => s !== null)]);
  for (const k of Object.keys(LOOT_SRC))
    gap(`loot source ${k} is dropped by nobody`, usedSrc.has(k) || code.includes(`'${k}'`));
}

function checkGearRefs(): void {
  const base = (what: string, b: string): void => gap(`${what} base ${b} is not a gear base`, b in GEAR);
  for (const k of LEGEND_KEYS) base(`legend:${k}`, LEGEND[k].base);
  for (const k of SET_KEYS) for (const p of SETS[k].pieces) base(`set:${k}`, p.base);
  for (const k of HERO_KINDS) {
    const a = (HEROES[k] as HeroKindDef).artifact;
    if (a) base(`artifact:${k}`, a.base);
  }
  for (const k of GEAR_KEYS) for (const a of GEAR[k].main) gap(`gear:${k} main affix ${a} unknown`, a in AFFIX);
  for (const [slot, pool] of Object.entries(SLOT_POOL))
    for (const a of pool) gap(`pool ${slot}: affix ${a} unknown`, a in AFFIX);
  for (const k of GEAR_KEYS) gap(`gear:${k} slot ${GEAR[k].slot} has no affix pool`, GEAR[k].slot in SLOT_POOL);
}

function checkHints(): void {
  const ids = new Set<string>();
  for (const h of HINTS) {
    gap(`hint ${h.id} duplicated`, !ids.has(h.id));
    ids.add(h.id);
    gap(`hint ${h.id}: trigger '${h.on}' is fired nowhere in src`, code.includes(`hintFire('${h.on}')`));
    const id = h.target.replace(/^#/, '');
    gap(
      `hint ${h.id}: target ${h.target} is no element id in the HUD`,
      h.target.startsWith('#') && new RegExp(`id[=:]\\s*["'{]*${id}\\b`).test(code),
    );
    gap(`hint ${h.id}: text has no Chinese`, HAN.test(h.text));
  }
}

test('every data table cross-references: names, descs, icons, hotkeys, requires, loot, hints', () => {
  checkNames();
  checkDescs();
  checkIcons();
  checkHotkeys();
  checkRefs();
  checkHints();
  expect(gaps).toEqual([]);
});
