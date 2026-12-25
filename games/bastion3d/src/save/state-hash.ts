// Hash of the whole simulation state: replay / determinism / save tests compare it.
import { createHasher, type Hasher } from '@wc3dev/core';
import { arcaneHash } from '../arcane/state.ts';
import { BOSS } from '../boss/boss-state.ts';
import { crushHash } from '../boss/tree-crush.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { calamityHash } from '../calamity/state.ts';
import { furnaceHash } from '../caldera/state.ts';
import { WAVES } from '../data/game.ts';
import { HERO, HERO_KINDS } from '../data/hero.ts';
import { ITEM_CD_GROUPS } from '../data/items.ts';
import { TREE_KEYS } from '../data/legacy.ts';
import { TECH_KEYS } from '../data/research.ts';
import { isDefaultRules } from '../data/rules.ts';
import { SKILL_KEYS } from '../data/skills.ts';
import type { Gear } from '../gear/gear.ts';
import { LEDGER_START, RS, RUN, RUN_PERIOD } from '../meta/run-stats.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { rngStates } from '../sim/sim-rng.ts';
import { skyHash } from '../sky/state.ts';
import { stagHash } from '../thornwood/stag-state.ts';
import { courtHash } from '../tide/state.ts';
import { regrowHash } from '../trees/tree-regrow.ts';
import { gBlock, gCut, gFire } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { factionsHash, sidesHash } from './faction-hash.ts';
import { gearHash, materialHash } from './gear-hash.ts';
import { soldiersHash } from './soldier-hash.ts';

const Z_COLS = [
  'x',
  'z',
  'hp',
  'type',
  'state',
  'mode',
  'id',
  'tgt',
  'think',
  'wakeT',
  'stun',
  'slow',
  'burn',
  'jam',
  'camp',
  'rank',
] as const;
const BLD_NUMS = ['hp', 'prog', 'lv', 'cd', 'rep', 'garN', 'heat', 'qt', 'woodRate'] as const;
const GAR_COLS = ['garU', 'garHp', 'garKills', 'garCd'] as const;
const G_NUMS = [
  'wave',
  'nextWave',
  'kills',
  'deaths',
  'infected',
  'wet',
  'snow',
  'bossId',
  'bossSpawnT',
  'waveLeft',
  'ecoT',
  'time',
] as const;
/** The hero's progress: level, xp, skills, cooldowns, autocast toggles, talents, flare patches, embers, ward, iron
 *  timers, items with their counts and use cooldowns. */
function heroHash(h: Hasher): void {
  const g = G.hero;
  for (const k of HERO_KINDS) for (const u of g.upgrades[k]) h.num(u);
  h.num(g.level).num(g.xp);
  for (const k of SKILL_KEYS)
    h.num(g.skills[k])
      .num(g.cd[k])
      .num(g.auto[k] ? 1 : 0);
  for (const t of g.talents) h.num(t);
  for (const zn of g.zones) h.num(zn.x).num(zn.z).num(zn.left).num(zn.next);
  for (const zn of g.embers) h.num(zn.x).num(zn.z).num(zn.left).num(zn.next);
  if (g.stormBonus) h.str('extension').num(g.stormBonus);
  for (const f of g.fields) h.str(f.kind).num(f.r).num(f.left).num(f.x).num(f.z).num(f.dmg);
  for (const e of g.echoes) h.num(e.x).num(e.z).num(e.left);
  h.num(g.stormNext)
    .num(g.thornsNext)
    .num(g.decayNext)
    .num(g.wyrm.left)
    .num(g.wyrm.x)
    .num(g.wyrm.z)
    .num(g.wyrm.cd)
    .num(g.souls)
    .num(g.st.ward)
    .num(g.guard ? 1 : 0)
    .num(g.st.bulwark)
    .num(g.st.unbowed)
    .num(g.st.windwalk)
    .num(g.st.bladestorm)
    .num(g.st.frostwyrm);
  heroItemsHash(h);
  for (const k of ITEM_CD_GROUPS) h.num(g.itemCd[k]);
  h.num(G.buffs.haste).num(G.buffs.dmg2x);
}
function slotHash(h: Hasher, it: Gear | string | null): void {
  if (typeof it === 'object' && it) gearHash(h, it);
  else h.str(it ?? '');
}
function heroItemsHash(h: Hasher): void {
  const g = G.hero;
  for (let s = 0; s < HERO.slots; s++) slotHash(h, g.items[s]);
  for (let s = 0; s < HERO.slots; s++) h.num(g.counts[s]);
  for (let s = HERO.slots; s < g.items.length; s++) {
    if (g.items[s] === null && g.counts[s] === 0) continue;
    h.num(s).num(g.counts[s]);
    slotHash(h, g.items[s]);
  }
}
/** Items on the ground. */
function lootHash(h: Hasher): void {
  if (G.loot.wish) h.str(G.loot.wish);
  for (const row of G.loot.offers)
    h.num(row.id)
      .num(row.seed)
      .num(row.x)
      .num(row.z)
      .num(row.lv)
      .str(row.wish ?? '')
      .str(row.keys.join(':'));
  h.num(G.loot.next)
    .num(G.loot.dry)
    .num(G.loot.orange ? 1 : 0)
    .num(G.loot.auto)
    .num(G.loot.options.radius)
    .num(G.loot.options.cap)
    .num(G.loot.options.reserve)
    .num(G.loot.options.priority)
    .num(G.loot.drops.length);
  for (const d of G.loot.drops) {
    h.num(d.id)
      .num(d.x)
      .num(d.z)
      .num(d.t)
      .num(d.lock ? 1 : 0);
    gearHash(h, d.gear);
  }
}
/** Night, camps left and the lords of the wild. */
function campHash(h: Hasher): void {
  h.num(G.night ? 1 : 0).num(G.dawnAt);
  for (const c of G.camps) {
    h.num(c.left).num(c.tier).num(c.refilledAt);
    if (c.chief)
      h.str('chief')
        .num(c.chief)
        .num(c.provoked ?? -1);
  }
  furnaceHash(h, G.furnace);
  stagHash(h, G.stag);
  for (const hash of [courtHash, skyHash, arcaneHash, calamityHash]) hash(h);
  if (G.unsealed.freed || G.unsealed.slain || G.unsealed.kneels) h.str(JSON.stringify(G.unsealed));
  sceneHash(h);
}
/** The map layer's landmarks, triggers and sky, and what the match remembers of its lords. */
function sceneHash(h: Hasher): void {
  const sc = G.scn;
  if (sc.mercenaries) h.str('mercenaries');
  if (sc.emperorFell) h.str('emperor').num(sc.emperorFell);
  for (let k = 0; k < sc.own.length; k++) {
    // Like terrain, untouched seeded sites need no hash contribution on fixed waves.
    if (sc.rim.length && !sc.own[k] && !sc.prog[k] && !sc.cd[k]) continue;
    if (sc.rim.length) h.num(sc.rim[k].cell).str(sc.rim[k].kind);
    h.num(sc.own[k]).num(sc.prog[k]).num(sc.cd[k]);
  }
  for (const f of sc.fired) h.num(f ? 1 : 0);
  h.num(sc.zones).num(sc.surge).num(sc.wx).num(sc.stormT);
}
/** Forge materials, custom rules (only when non-default) and what the legacy start command brought. */
function metaHash(h: Hasher): void {
  const r = G.rules;
  if (!isDefaultRules(r)) {
    h.num(r.waves)
      .num(r.firstWave)
      .num(r.waveGap)
      .num(r.nightLen)
      .num(r.woodPerTree)
      .num(r.startGold)
      .num(r.startWood)
      .num(r.incomeMul)
      .num(r.terrMul)
      .num(r.buildSpeed)
      .str(r.fireSpread)
      .num(r.startRangers)
      .num(r.campMul)
      .num(r.heroXpMul)
      .num(r.zombieHp)
      .num(r.lootRate)
      .str(r.horde);
    if (r.dayCycle) h.str('dayCycle').num(r.dayCycle.day).num(r.dayCycle.night);
  }
  materialHash(h);
  h.num(G.legacy ? 1 : 0).num(G.trial);
  for (const k of TREE_KEYS) h.num(G.tree[k] ?? 0);
  h.num(G.runeNext).num(G.runes.length);
  for (const rn of G.runes) h.num(rn.id).str(rn.kind).num(rn.x).num(rn.z);
  for (const k of TECH_KEYS) h.num(G.tech[k]);
  progressHash(h);
  h.num(G.streak).num(G.streakT).num(G.streakTier);
  h.num(BOSS.phase).num(BOSS.chargeT).num(BOSS.chargeCd).num(BOSS.novaCd);
  if (!G.founded || G.campX !== 0 || G.campZ !== 0)
    h.num(G.founded ? 1 : 0)
      .num(G.campX)
      .num(G.campZ);
}
function progressHash(h: Hasher): void {
  for (const c of Object.keys(G.contained)) h.str('contained').str(c);
  for (const key of Object.keys(G.doctrines).sort()) h.str(key);
  for (const [key, lv] of Object.entries(G.projects).sort()) h.str(key).num(lv);
  for (const b of BLD) if (b.alive && b.castAt !== undefined) h.num(b.id).num(b.castAt).num(b.aimYaw);
  for (const k of TECH_KEYS) if (G.spec[k] !== undefined) h.str(k).num(G.spec[k]);
  for (const j of G.research)
    h.str('research')
      .num(j.id)
      .str(j.key)
      .num(j.pick ?? -1)
      .num(j.end);
  const { points, dmg, speed } = G.legion;
  if (points || dmg || speed) h.str('legion').num(points).num(dmg).num(speed);
}
/** Wave flags and the pending spawn queue. */
function waveHash(h: Hasher): void {
  h.num(G.warned ? 1 : 0).num(G.bossDead ? 1 : 0);
  h.num(G.finalSpawned ? 1 : 0).num(G.spawnQ.length);
  if (G.siege.ruin !== undefined) h.str('hellRuin').num(G.siege.ruin);
  if (G.rules.endless) h.str('endless').str(JSON.stringify(G.siege.trial ?? null));
  if (G.siege.intel) h.str(JSON.stringify(G.siege.intel));
  const brood = G.siege.brood;
  if (brood) for (const id in brood) h.num(Number(id)).num(brood[id]);
  for (const q of G.spawnQ) {
    h.num(q.side).num(q.type).num(q.t).num(q.elite).num(q.wave);

    if (q.sq) h.num(q.sq);
    if (q.at !== undefined) h.num(q.at + 1);
  }
}
export function stateHash(): string {
  const h = createHasher();
  h.num(G.step).num(wallet(HUMAN).gold).num(wallet(HUMAN).wood);
  for (const k of G_NUMS) h.num(G[k]);
  waveHash(h);
  metaHash(h);
  h.arr(RUN, RS.extraLeak);
  if (G.rules.waves > WAVES) h.arr(RUN.subarray(RS.extraLeak, LEDGER_START));
  if (G.step >= RUN_PERIOD) h.arr(RUN.subarray(LEDGER_START));
  for (const s of rngStates()) h.num(s);
  heroHash(h);
  factionsHash(h);
  sidesHash(h);
  campHash(h);
  lootHash(h);
  h.arr(gFire);
  h.arr(gCut);
  h.arr(gBlock);
  crushHash(h);
  regrowHash(h);
  h.num(Z.n);
  for (let i = 0; i < Z.n; i++) {
    if (Z.decayUntil[i] > G.time) h.str('decay').num(i).num(Z.decayUntil[i]);
    if (Z.winter[i] > G.time) h.str('winter').num(i).num(Z.winter[i]);
    if (Z.slow[i] > 0 && Z.slowK[i] > 0) h.num(i).num(Z.slowK[i]);
  }
  for (const c of Z_COLS) h.arr(Z[c], Z.n);
  hashHost(h);
  soldiersHash(h);
  buildingsHash(h);
  return h.hex();
}
/** Buildings with their garrison slots. */
function hashHost(h: Hasher): void {
  for (let i = 0; i < Z.n; i++)
    if (Z.host[i]) {
      h.num(Z.id[i]).num(Z.host[i]);
      const state = G.cohorts[Z.id[i]];
      if (state) h.str(JSON.stringify(state));
    }
}
function buildingsHash(h: Hasher): void {
  for (const b of BLD) {
    h.num(b.alive ? 1 : 0).num(b.queue.length);
    for (const k of BLD_NUMS) h.num(b[k]);
    structureHash(h, b);
    h.num(b.rally ? b.rally[0] : -1).num(b.rally ? b.rally[1] : -1);
    for (const k of GAR_COLS) for (let i = 0; i < b.garN; i++) h.num(b[k][i] as number);
  }
}
/** Defense-specific state and the tree cells claimed by sawmills. */
function structureHash(h: Hasher, b: Building): void {
  if (b.def.key === 'gate') h.str('gate').num(b.def.w).num(b.buildTime);
  if (b.host) h.num(b.host);
  if (b.def.key === 'frost') h.str('frost').num(b.winter);
  h.num(b.trees.length);
  for (const c of b.trees) h.num(c);
}
