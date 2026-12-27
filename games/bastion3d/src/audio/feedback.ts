// Locally audible contacts and public notifications. Attack clocks and hero casts have separate handlers.
import type { Cue } from '@wc3dev/sfx';
import { BLD } from '../buildings/buildings.ts';
import { hearGates } from '../buildings/gate-lift.ts';
import { PHASE } from '../data/army.ts';
import { type BattleClip, MIX, type SpokenLine } from '../data/battle-sound.ts';
import { EVENT_PICK } from '../data/event-fx.ts';
import { HERO_KINDS } from '../data/hero.ts';
import { KING_IMPACT, KING_PREPARE, KING_START, WEAPON_SOUND } from '../data/skill-sound.ts';
import { SKILL, SKILL_KEYS } from '../data/skills.ts';
import { STAG_BLOW, STAG_CHARGE, STAG_LAND, STAG_PULL } from '../data/stag-sound.ts';
import { WX } from '../scenario/scn-state.ts';
import { E, KING_MOVE, SPLASH_KIND } from '../sim/events.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { cellIdx, gBld } from '../world/grid.ts';
import { notice, soundField, speakLine, speechAt, wallReport } from './battle.ts';
import { hearSweep } from './hero-sound.ts';
import { landmarkChanged, movingGate, production, siteSound } from './settlement.ts';
import { fatherAnticipation } from './sovereigns.ts';
import { foeClaws, foeFell, foeStirs, rankedBlow } from './victims.ts';
import { closeShot, injured, melee, rayHit, soundShot } from './weapons.ts';

hearGates(movingGate);

type CueRow = readonly [BattleClip, Cue, SpokenLine?];
const publicCues: Partial<Record<number, CueRow>> = {
  [E.waveWarn]: ['cue-warn', MIX.alert, 'en-herald-5'],
  [E.waveStart]: ['cue-wave', MIX.alert],
  [E.finalAssault]: ['cue-final', MIX.alert],
  [E.dawn]: ['cue-dawn', MIX.room],
  [E.bossSpawn]: ['cue-boss', MIX.alert],
  [E.bossRoar]: ['unit-king-order', MIX.guard],
  [E.bossDie]: ['body-giant-die', MIX.heavy],
  [E.heroChoice]: ['cue-choice', MIX.work],
  [E.heroLevel]: ['cue-level', MIX.work],
  [E.heroFell]: ['cue-fell', MIX.alert],
  [E.talentPick]: ['cue-talent', MIX.work],
  [E.techUp]: ['cue-research', MIX.work, 'en-herald-2'],
  [E.campCleared]: ['cue-clear', MIX.work],
  [E.streakTier]: ['cue-streak', MIX.room],
  [E.gearSold]: ['cue-sell', MIX.work],
  [E.gearReroll]: ['cue-reroll', MIX.work],
  [E.salvaged]: ['cue-salvage', MIX.work],
  [E.stoneGot]: ['cue-stone', MIX.work],
  [E.socketed]: ['cue-socket', MIX.work],
  [E.awakened]: ['cue-awake', MIX.work],
  [E.artMade]: ['cue-make', MIX.work],
  [E.runePick]: ['cue-rune', MIX.work],
  [E.cacheOpen]: ['cue-cache', MIX.work],
  [E.mapSay]: ['cue-ping', MIX.work],
  [E.zoneSwitch]: ['cue-field', MIX.work],
  [E.hordeCharge]: ['cue-wave', MIX.alert],
  [E.takeover]: ['cue-accept', MIX.work],
  [E.sighting]: ['cue-sight', MIX.room],
  [E.domainWon]: ['cue-field', MIX.work],
  [E.emperorFell]: ['cue-fall', MIX.power],
  [E.calamityDue]: ['cue-due', MIX.alert],
  [E.calamityMarch]: ['cue-march', MIX.alert],
  [E.calamityFell]: ['cue-fall', MIX.power],
  [E.calamityBorn]: ['cue-born', MIX.room],
  [E.calamityWoke]: ['cue-wake', MIX.room],
};

const spatial: Partial<Record<number, CueRow>> = {
  [E.soldierRise]: ['cast-summon', MIX.room],
  [E.unitExit]: ['cue-spawn', MIX.room],
  [E.flareBurn]: ['cast-flare-burn', MIX.tick],
  [E.evaded]: ['atk-evade', MIX.wound],
  [E.itemDrop]: ['cue-drop', MIX.tick],
  [E.itemPick]: ['cue-loot', MIX.room],
  [E.corpseBurst]: ['cast-poison', MIX.room],
  [E.treeFelled]: ['job-tree', MIX.room],
  [E.treeIgnited]: ['job-fire', MIX.tick],
  [E.treeDoused]: ['job-douse', MIX.tick],
  [E.noiseWake]: ['unit-runner-select', MIX.guard],
  [E.promoted]: ['cue-promote', MIX.room],
  [E.lightning]: ['cast-thunder', MIX.heavy],
  [E.deadRise]: ['cast-summon', MIX.spell],
  [E.sawDry]: ['job-empty', MIX.work],
  [E.bossPhase]: ['cast-king-roar', MIX.power],
  [E.bossNova]: ['cast-king-nova', MIX.power],
  [E.bossEcho]: ['cast-king-echo', MIX.heavy],
  [E.frostBite]: ['cast-frostmourne', MIX.room],
  [E.wyrmBreath]: ['cast-breath', MIX.heavy],
  [E.lootMelt]: ['cue-melt', MIX.tick],
  [E.ghoulClaw]: ['atk-ghoul', MIX.blow],
  [E.ghoulBurst]: ['cast-ghoul-burst', MIX.heavy],
  [E.soulStack]: ['cue-soul', MIX.tick],
  [E.siteShot]: ['atk-soft', MIX.wound],
  [E.rockfall]: ['atk-rock', MIX.heavy],
  [E.rotSpread]: ['job-spread', MIX.room],
  [E.hordeFed]: ['cue-feed', MIX.tick],
  [E.mutated]: ['cue-evolve', MIX.work],
  [E.mutationStart]: ['cue-mutate', MIX.work],
  [E.relic]: ['cue-relic', MIX.spell],
  [E.sunImpact]: [WEAPON_SOUND.watcher[3], MIX.turn],
  [E.acidLand]: ['atk-acid', MIX.wound],
  [E.jobStart]: ['cue-start', MIX.work],
  [E.jobCancel]: ['cue-cancel', MIX.work],
  [E.siteFed]: ['cue-feed', MIX.room],
  [E.shieldHit]: ['atk-barrier', MIX.wound],
  [E.cradleSank]: ['cue-sink', MIX.room],
  [E.troopBurst]: ['atk-blast', MIX.heavy],
  [E.fortContact]: ['atk-shock', MIX.wound],
  [E.demolished]: ['job-recycle', MIX.work],
};

type Respond = (x: number, z: number, value: number, id: number, y: number) => void;
const dynamic: Partial<Record<number, Respond>> = {
  [E.siteTaken]: (x, z, _, id) => landmarkChanged(x, z, id, true),
  [E.siteLost]: (x, z, _, id) => landmarkChanged(x, z, id, false),
  [E.kingMove]: (x, z, _, id) => soundField(x, z, KING_START[id], id === KING_MOVE.summon ? MIX.heavy : KING_PREPARE),
  [E.bossImpact]: (x, z, charge) => soundField(x, z, charge ? 'cast-king-crash' : 'cast-king-hit', KING_IMPACT),
  [E.cleave]: hearSweep,
  [E.stagWarn]: (x, z, _, id) => soundField(x, z, STAG_PULL[id], STAG_CHARGE),
  [E.stagStrike]: (x, z, _, id) => soundField(x, z, STAG_BLOW[id], STAG_LAND),
  [E.knellWindup]: fatherAnticipation,
  [E.income]: production,
  [E.cradleRose]: (x, z, _, id) => {
    soundField(x, z, 'cue-cradle', MIX.room);
    if (BLD[id]?.def.key === 'calamityFurnace') soundField(x, z, 'job-coal', MIX.work);
  },
  [E.garrison]: (x, z, enter) => soundField(x, z, enter ? 'job-recall' : 'job-lift', MIX.work),
  [E.trainingQueue]: (x, z, add) => soundField(x, z, add ? 'cue-start' : 'cue-cancel', MIX.work),
  [E.trained]: (x, z, revived) => {
    soundField(x, z, revived ? 'cue-revive' : 'cue-train', MIX.room);
    if (!revived) soundField(x, z, 'job-barracks', MIX.tick);
  },
  [E.situation]: (_x, _z, phase) => {
    if (phase === PHASE.defend) notice('cue-under', MIX.alert);
  },
  [E.rankStrike]: rankedBlow,
  [E.forgeWave]: (x, z, _, code) =>
    soundField(x, z, WEAPON_SOUND[HERO_KINDS[Math.abs(code)]][2], code < 0 ? MIX.heavy : MIX.shot),
  [E.forgeContact]: (x, z, _, id) => soundField(x, z, WEAPON_SOUND[HERO_KINDS[id]][3], MIX.turn),
  [E.heroHeal]: (x, z, _, id) => {
    soundField(x, z, 'cast-blessing', MIX.spell);
    const priest = id > 0 ? SOL[id - 1] : undefined;
    if (priest?.alive && priest.def.key === 'priest') speechAt(priest.x, priest.z, 'en-priest-5', MIX.troop);
  },
  [E.projFired]: soundShot,
  [E.sniperShot]: (x, z, _, source) => soundShot(x, z, 1, source),
  [E.unitBlow]: melee,
  [E.soldierHit]: injured,
  [E.shortShot]: closeShot,
  [E.rayEnd]: rayHit,
  [E.splash]: (x, z, _, kind) =>
    soundField(x, z, kind === SPLASH_KIND.frost ? 'atk-freeze' : kind ? 'atk-oilhit' : 'atk-blast', MIX.splash),
  [E.zombieHit]: (x, z, v) => soundField(x, z, v >= EVENT_PICK.hardHit ? 'atk-bloodhit2' : 'atk-bloodhit', MIX.wound),
  [E.zombieCrit]: (x, z) => soundField(x, z, 'atk-crit', MIX.blow),
  [E.zombieDie]: foeFell,
  [E.zombieWake]: foeStirs,
  [E.zombieBlow]: foeClaws,
  [E.treeRegrow]: (x, z, v) => {
    if (v > 0) soundField(x, z, 'job-grow', MIX.tick);
  },
  [E.summonPoof]: (x, z, v) => soundField(x, z, v ? 'cast-summon' : 'cast-blink', MIX.room),
  [E.bloatBurst]: (x, z, _, id) => soundField(x, z, id === 2 ? 'cast-breaker' : 'cast-poison', MIX.heavy),
  [E.chain]: (x, z, j) => {
    if (!j) soundField(x, z, 'atk-chain', MIX.heavy);
  },
  [E.gearUp]: (_x, _z, _, ok) => notice(ok ? 'cue-gear' : 'cue-deny'),
  [E.itemTrade]: (_x, _z, _, bought) => notice(bought ? 'cue-trade' : 'cue-sell'),
  [E.heroLearn]: (_x, _z, _, id) => {
    const skill = SKILL_KEYS[id];
    notice('cue-learn', MIX.room);
    if (skill && SKILL[skill].use === 'passive') notice(`cast-${skill}`, MIX.room);
  },
  [E.nightFall]: () => {
    if (G.siege.ruin !== undefined) return;
    notice('cue-night', MIX.room);
    speakLine('en-herald-3');
  },
  [E.gameOver]: (_x, _z, won) => notice(won === 1 ? 'cue-win' : 'cue-loss', MIX.work),
  [E.mapSky]: (_x, _z, v) => {
    if (v > 0) notice('cue-storm', MIX.alert);
    if (v === WX.storm) speakLine('en-herald-4');
  },
  [E.placed]: (_x, _z, _, id) => siteSound(BLD[id], 'place'),
  [E.built]: (_x, _z, _, id) => siteSound(BLD[id], 'built'),
  [E.upgraded]: (_x, _z, _, id) => siteSound(BLD[id], 'up'),
  [E.repairsStarted]: (x, z, n) => {
    const b = BLD[gBld[cellIdx(x, z)]];
    if (n && b) siteSound(b, 'mend');
  },
  [E.bldHit]: (_x, _z, dmg, id, attacked) => {
    const b = BLD[id];
    siteSound(b, dmg >= EVENT_PICK.bldHardHit ? 'hit2' : 'hit');
    if (attacked && b.def.wall && isAlly(HUMAN, b.f) && b.hp > 0) wallReport(false);
  },
  [E.bldDestroyed]: (_x, _z, _, id, attacked) => {
    const b = BLD[id];
    siteSound(b, 'fall');
    if (b.def.key === 'gate' && isAlly(HUMAN, b.f)) {
      notice('cue-breach', MIX.alert);
      if (attacked) wallReport(true);
    }
  },
  [E.sealBroken]: (_x, _z, by) => {
    if (by === 1) notice('cue-seal', MIX.power);
  },
};

/** The FX and gameplay event queue may have only one consumer, so the presenter calls this in its existing loop. */
export function listen(k: number, x: number, z: number, value: number, id: number, y = 0): void {
  const p = publicCues[k];
  if (p) {
    notice(p[0], p[1]);
    if (p[2]) speakLine(p[2]);
    return;
  }
  const at = spatial[k];
  if (at) soundField(x, z, at[0], at[1]);
  else dynamic[k]?.(x, z, value, id, y);
}
