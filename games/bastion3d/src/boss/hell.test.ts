// Both Hell victory routes require the second boss. Exercise the shipped spawn, damage and wave clocks.
import { expect, test } from 'vitest';
import { BLD, bDestroy } from '../buildings/buildings.ts';
import { CANTICLE, FATHER, HELL_FATHER as H, KNELL, TIME_BREAK, VERSES } from '../data/father.ts';
import { DIFFICULTIES, HELL, WAVE_DEF } from '../data/game.ts';
import { LOOT_SRC } from '../data/loot.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { campaignRules, customRuleCount, DEFAULT_RULES } from '../data/rules.ts';
import { ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { outcomeStep } from '../sim/outcome.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { stasis } from '../sim/stasis.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { hasChampion } from '../weather/night.ts';
import { computeFlow, fDist } from '../world/flow.ts';
import { cellIdx } from '../world/grid.ts';
import { engageFather, fatherAttack } from '../zombies/father.ts';
import { waveHp } from '../zombies/wave-growth.ts';
import { spawnFromQueue, waveClock, waveSize } from '../zombies/waves.ts';
import { zAtkBreakdown } from '../zombies/zombie-breakdown.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { zPow } from '../zombies/zombie-power.ts';
import { MAXZ, Z, zClear, zRemove, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { bossOut } from './boss-lair.ts';
import { finalBossDown, livingFather, queuedFather } from './hell.ts';

const dt = 1 / SIM_HZ;
/** What the Father's death sets off has been played out (unsealed/finale.test.ts): he dies like anybody. */
const chapterClosed = (): void => {
  G.unsealed.rewound = 1;
};
const kill = (i: number) => zDamage(i, 10 * Z.mhp[i], 'normal');
const count = (kind: number) => Array.from(EV.kind.slice(0, EV.n)).filter((k) => k === kind).length;
const kings = () => zRowOf(G.bossId, -1);
// Use the real waves and remove ordinary escorts to isolate boss timing and victory.
function wave(k: number) {
  G.wave = k - 1;
  G.nextWave = G.time;
  waveClock();
  G.spawnQ = G.spawnQ.filter((q) => q.elite === ZRANK.father);
}
function spawnKing() {
  wave(HELL.kingWave);
  expect(G.finalSpawned).toBe(false);
  expect(queuedFather()).toBeUndefined();
  G.time += WAVE_DEF.bossDelay;
  spawnFromQueue();
  const i = kings();
  expect(i).toBeGreaterThanOrEqual(0);
  expect(Z.wave[i]).toBe(HELL.kingWave);
  expect(Z.mhp[i]).toBeCloseTo(ZT[ZTYPE.boss].hp * HELL.v * G.rules.zombieHp);
  return i;
}
function siege(hp = 1) {
  newGame(HELL.v, 3, DEFAULT_MAP, { ...DEFAULT_RULES, horde: 'off', zombieHp: hp });
  chapterClosed();
  for (const u of SOL) u.alive = false;
  zClear();
  computeFlow();
  kill(spawnKing());
  wave(HELL.waves);
}
function rise() {
  const q = queuedFather();
  if (!q) throw Error('missing Father');
  G.time = q.t;
  spawnFromQueue();
  const i = livingFather();
  expect(i).toBeGreaterThanOrEqual(0);
  expect(finalBossDown()).toBe(false);
  return i;
}

test('Hell fixes the campaign length without changing other custom rules or other difficulties', () => {
  const chosen = { ...DEFAULT_RULES, waves: 5, waveGap: 90 };
  newGame(HELL.v, 3, DEFAULT_MAP, chosen);
  expect(G.rules.waves).toBe(HELL.waves);
  expect(G.rules.waveGap).toBe(chosen.waveGap);
  expect(customRuleCount(G.rules, 'normal', HELL.v)).toBe(1);
  expect(campaignRules(chosen, DIFFICULTIES[3].v)).toEqual(chosen);
  expect(waveSize(HELL.waves)).toBe(WAVE_DEF.size.final * HELL.v);
  expect(waveSize(HELL.kingWave)).toBeLessThan(waveSize(HELL.waves));
  expect(hasChampion(HELL.kingWave)).toBe(false);
});

test('razing all nests before the first wave releases both bosses and still requires clearing the assault', () => {
  newGame(HELL.v, 3);
  chapterClosed();
  expect(livingFather()).toBe(-1);
  for (const b of BLD) if (b.def.key === 'nest' || b.def.lair) bDestroy(b);
  expect(G.wave).toBe(HELL.waves);
  expect(G.finalSpawned).toBe(true);
  expect(G.spawnQ.some((q) => q.wave === 1)).toBe(true);
  expect(kill(kings())).toBe(true);
  expect(kill(livingFather())).toBe(true);
  outcomeStep();
  expect(G.over).toBe(false);
  zClear();
  spawnFromQueue();
  G.spawnQ.length = 0;
  outcomeStep();
  expect(G.over).toBe(false);
  zClear();
  outcomeStep();
  expect(G.won).toBe(true);
});

test('a surviving king fights alongside the Father, even if the Father falls first', () => {
  newGame(HELL.v, 5);
  chapterClosed();
  zClear(); // Ordinary dormant units would also join the final wave and still need to be cleared.
  const king = spawnKing();
  wave(HELL.waves);
  expect(queuedFather()?.t).toBeCloseTo(G.time + H.delay);
  const i = rise();
  expect(kings()).toBe(king);
  expect(i).not.toBe(king);
  kill(i);
  outcomeStep();
  expect(G.over).toBe(false);
  kill(king);
  outcomeStep();
  expect(G.won).toBe(true);
  expect(count(E.bossSpawn)).toBe(1);
  expect(count(E.fatherRise)).toBe(1);
});

test('wave health scales from night two but neither boss inherits the wave multiplier', () => {
  newGame(HELL.v, 7, DEFAULT_MAP, { ...DEFAULT_RULES, horde: 'off' });
  zClear();
  expect(waveHp(1)).toBe(1);
  expect(WAVE_DEF.hellHpPerWave).toBeGreaterThan(WAVE_DEF.hpPerWave);
  const k = HELL.waves;
  const hp = 1 + WAVE_DEF.hellHpPerWave * (k - 1);
  expect(waveHp(k)).toBeCloseTo(hp);
  G.wave = k - 1;
  G.nextWave = G.time;
  expect(runSim(H.delay + 1, () => livingFather() >= 0)).toBe(true);
  const row = Z.wave.findIndex((w, i) => i < Z.n && w === k && !Z.rank[i] && Z.type[i] === ZTYPE.walker);
  expect(row).toBeGreaterThanOrEqual(0);
  expect(Z.mhp[row]).toBe(Math.fround(ZT[ZTYPE.walker].hp * hp));
  expect(Z.mhp[livingFather()]).toBe(H.hp);
  newGame(DIFFICULTIES[3].v, 7);
  expect(waveHp(k)).toBeCloseTo(1 + WAVE_DEF.nightHpPerWave * (k - 1));
  newGame(DIFFICULTIES[2].v, 7);
  expect(waveHp(k)).toBeCloseTo(1 + WAVE_DEF.hpPerWave * (k - 1));
});

test('a full crowd cannot skip or duplicate the Father, including a packed row swap', () => {
  siege(1.5);
  while (Z.n < MAXZ) zSpawn(ZTYPE.walker, 28, 16);
  G.time += H.delay;
  spawnFromQueue();
  expect(livingFather()).toBe(-1);
  expect(finalBossDown()).toBe(false);
  zRemove(Z.n - 1);
  const i = rise();
  expect(Z.n).toBe(MAXZ);
  expect(Z.wave[i]).toBe(HELL.waves);
  expect(Z.mhp[i]).toBe(H.hp * G.rules.zombieHp);
  expect(Z.sc[i]).toBeCloseTo(FATHER.scale);
  expect(Number.isFinite(fDist[cellIdx(Z.x[i], Z.z[i])])).toBe(true);
  zRemove(0);
  expect(livingFather()).toBe(0);
  spawnFromQueue();
  expect(count(E.fatherRise)).toBe(1);
  kill(0);
  expect(count(E.fatherFall)).toBe(1);
  expect(finalBossDown()).toBe(true);
});

test('the wave twelve countdown survives a save and fixed waves still require reachable stragglers dead', () => {
  siege();
  expect(G.loot.drops).toHaveLength(LOOT_SRC.king.n);
  runSim(2);
  expect(G.over).toBe(false);
  const pending = saveGame();
  const resume = () => {
    expect(runSim(H.delay, () => livingFather() >= 0)).toBe(true);
    return stateHash();
  };
  const hash = resume();
  loadGame(pending);
  expect(resume()).toBe(hash);
  const i = livingFather();
  const straggler = zSpawn(ZTYPE.walker, Z.x[i], Z.z[i], true, G.wave);
  kill(i);
  expect(G.loot.drops).toHaveLength(LOOT_SRC.king.n * 2);
  outcomeStep();
  expect(G.over).toBe(false);
  expect(G.waveLeft).toBe(1);
  kill(straggler);
  outcomeStep();
  expect(G.won).toBe(true);
});

test('Hell fury caps healing at half and opens the next fight with a telegraphed Knell', () => {
  siege();
  const i = rise();
  const s = uSpawn('guardsman', Z.x[i], Z.z[i] - 2);
  s.hp = 10000;
  engageFather(i, dt, s);
  expect(Z.mt[i]).toBeCloseTo(dt);
  const base = zPow(i);
  expect(base).toBe(H.power);
  Z.hp[i] = Z.mhp[i] * H.furyAt + 1;
  zDamage(i, 10, 'normal');
  expect(count(E.fatherFury)).toBe(1);
  expect(Z.mt[i]).toBeCloseTo(dt);
  expect(zPow(i)).toBeCloseTo(base * H.fury);
  expect(zAtkBreakdown(i).final).toBeCloseTo(ZT[ZTYPE.fat].dmg * base * H.fury);
  const harvest = VERSES.find((v) => v.skill.key === CANTICLE.harvest);
  if (!harvest) throw Error('missing Harvest');
  Z.mt[i] = harvest.hit - dt / 2;
  fatherAttack(i, dt, s);
  expect(Z.hp[i]).toBe(Z.mhp[i] * H.furyAt);
  zDamage(i, 10, 'normal');
  expect(count(E.fatherFury)).toBe(1);
  Z.mode[i] = ANIM.move;
  Z.tgt[i] = s.slot;
  EV.clear();
  engageFather(i, dt, s);
  expect(count(E.knellWindup)).toBe(2);
  expect([EV.v[0], EV.v[1]]).toEqual([0, 1]);
  expect(count(E.fatherStrike)).toBe(0);
  expect(Z.mt[i]).toBeCloseTo(KNELL.start + dt);
  expect(stasis()).toBeNull();
  Z.mt[i] = KNELL.hit - TIME_BREAK.lock;
  expect(stasis()).toBe(s);
  const saved = saveGame();
  const hash = stateHash();
  loadGame(saved);
  expect(stateHash()).toBe(hash);
  expect(stasis()?.slot).toBe(s.slot);
  expect(livingFather()).toBe(i);
  expect(H.drainCap).toBeGreaterThan(FATHER.drainCap);
});

test('a new game clears the Hell countdown and Nightmare keeps its original guardian and victory', () => {
  siege();
  newGame(DIFFICULTIES[3].v, 3);
  expect(Z.rank.subarray(0, Z.n)).toContain(ZRANK.father);
  expect(G.bossDead).toBe(false);
  bossOut(20, 9, false);
  kill(kings());
  G.finalSpawned = true;
  outcomeStep();
  expect(G.won).toBe(true);
});
