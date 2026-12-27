// Army poses, wounds, attributes and orders. Keep the same objects under the selector and
// animation maps until a slot changes owner. Paths and formation scratch stay with the simulation.
import { ORDER_RULES, type OrderKind, type UnitOrder } from '@wc3dev/rts/sim';
import type { FactionId } from '../data/factions.ts';
import { UDEF } from '../data/units.ts';
import { ghoulDef } from '../heroes/ghouls.ts';
import { heroDef } from '../heroes/hero.ts';
import type { SoldierId } from '../sim/ids.ts';
import { rankSync } from '../units/soldier-rank.ts';
import { indexSoldiers, SOL, type Soldier, soldierRow, UNIT_INDEX, UNIT_KEYS } from '../units/units.ts';
import { receiveLedger, sendLedger } from './shields.ts';
import type { BattleTape } from './tape.ts';

const kinds = Object.keys(ORDER_RULES) as OrderKind[];
const flags = (s: Soldier) => +s.alive | (+s.dying << 1) | (+s.ai << 2) | (+s.sanctified << 3) | (+s.autoHeal << 4);
const STRIDE = 45;
function sendStatus(v: Float64Array, from: number, s: Soldier): void {
  let i = from;
  v[i++] = s.id;
  v[i++] = s.f;
  v[i++] = UNIT_INDEX[s.def.key];
  v[i++] = flags(s);
  v[i++] = s.mode;
  v[i++] = s.qn;
  v[i++] = s.x;
  v[i++] = s.z;
  v[i++] = s.yaw;
  v[i++] = s.hp;
  v[i++] = s.cd;
  v[i++] = s.mt;
  v[i++] = s.ph;
  v[i++] = s.vr;
  v[i++] = s.shotT;
  v[i++] = s.hitT;
  v[i++] = s.vx;
  v[i++] = s.vz;
  v[i++] = s.tid;
  v[i++] = s.tzi;
  v[i++] = s.stuck;
  v[i++] = s.pi;
  v[i++] = s.postX;
  v[i++] = s.postZ;
  v[i++] = s.task;
  v[i++] = s.kills;
  v[i++] = s.enter;
  v[i++] = s.ttl;
  v[i++] = s.ttlMax;
  v[i++] = s.summonLv;
  v[i++] = s.px;
  v[i++] = s.pz;
  v[i++] = s.pyaw;
  v[i++] = s.pph;
  v[i++] = s.healReady;
  v[i++] = s.daze;
  v[i++] = s.bind;
  v[i++] = s.bleed;
  v[i++] = s.bleedBy;
  v[i++] = s.hush;
  v[i++] = s.sunder;
  v[i++] = s.sunderBy;
  v[i++] = s.shove;
  v[i++] = s.shoveX;
  v[i++] = s.shoveZ;
}

function receiveStatus(v: Float64Array, from: number, s: Soldier): void {
  let i = from;
  const bits = v[i++];
  s.alive = !!(bits & 1);
  s.dying = !!(bits & 2);
  s.ai = !!(bits & 4);
  s.sanctified = !!(bits & 8);
  s.autoHeal = !!(bits & 16);
  s.mode = v[i++];
  s.qn = v[i++];
  s.x = v[i++];
  s.z = v[i++];
  s.yaw = v[i++];
  s.hp = v[i++];
  s.cd = v[i++];
  s.mt = v[i++];
  s.ph = v[i++];
  s.vr = v[i++];
  s.shotT = v[i++];
  s.hitT = v[i++];
  s.vx = v[i++];
  s.vz = v[i++];
  s.tid = v[i++] as Soldier['tid'];
  s.tzi = v[i++];
  s.stuck = v[i++];
  s.pi = v[i++];
  s.postX = v[i++];
  s.postZ = v[i++];
  s.task = v[i++];
  s.kills = v[i++];
  s.enter = v[i++] as Soldier['enter'];
  s.ttl = v[i++];
  s.ttlMax = v[i++];
  s.summonLv = v[i++];
  s.px = v[i++];
  s.pz = v[i++];
  s.pyaw = v[i++];
  s.pph = v[i++];
  s.healReady = v[i++];
  s.daze = v[i++];
  s.bind = v[i++];
  s.bleed = v[i++];
  s.bleedBy = v[i++];
  s.hush = v[i++];
  s.sunder = v[i++];
  s.sunderBy = v[i++];
  s.shove = v[i++];
  s.shoveX = v[i++];
  s.shoveZ = v[i++];
}

function writeOrder(v: Float64Array, from: number, o: UnitOrder): number {
  let i = from;
  v[i++] = kinds.indexOf(o.kind);
  v[i++] = o.x;
  v[i++] = o.z;
  v[i++] = o.x2;
  v[i++] = o.z2;
  v[i++] = o.target;
  return i;
}

function readOrder(v: Float64Array, from: number, o: UnitOrder): number {
  let i = from;
  o.kind = kinds[v[i++]];
  o.x = v[i++];
  o.z = v[i++];
  o.x2 = v[i++];
  o.z2 = v[i++];
  o.target = v[i++];
  return i;
}

export function rankWords(): number {
  let size = SOL.length * (STRIDE + 7);
  for (let j = 0; j < SOL.length; j++) {
    const s = SOL[j];
    size += s.qn * 6;
    if (s.battle) size += 8 + 7 * s.battle.clocks.length;
  }
  return size;
}
export function writeRanks(tape: BattleTape, size = rankWords()): void {
  let i = tape.position();
  const v = tape.reserve(size);
  for (let j = 0; j < SOL.length; j++) {
    const s = SOL[j];
    sendStatus(v, i, s);
    i = writeOrder(v, i + STRIDE, s.order);
    for (let k = 0; k < s.qn; k++) i = writeOrder(v, i, s.queue[k]);
    i = sendLedger(v, i, s.battle);
  }
  tape.seek(i);
}

export function readRanks(tape: BattleTape, n: number): void {
  let i = tape.position();
  const v = tape.reserve(0);
  let changed = SOL.length !== n;
  for (let slot = 0; slot < n; slot++) {
    const id = v[i] as SoldierId;
    const faction = v[i + 1] as FactionId;
    const base = UDEF[UNIT_KEYS[v[i + 2]]];
    let s = SOL[slot];
    if (!s || s.id !== id) {
      s = soldierRow(slot, id, base, faction, 0, 0);
      SOL[slot] = s;
      changed = true;
    }
    if (s.alive !== !!(v[i + 3] & 1)) changed = true;
    s.path = null;
    s.f = faction;
    s.def = base;
    receiveStatus(v, i + 3, s);
    i = readOrder(v, i + STRIDE, s.order);
    for (let k = 0; k < s.qn; k++) i = readOrder(v, i, s.queue[k]);
    i = receiveLedger(v, i, s);
    if (base.hero) s.def = heroDef();
    else if (base.summon) s.def = ghoulDef(s.summonLv || 1);
    else rankSync(s);
  }
  SOL.length = n;
  if (changed) indexSoldiers();
  tape.seek(i);
}
