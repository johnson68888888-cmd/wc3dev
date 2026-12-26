// Hash armed rules in canonical order and only the optional state that can affect future troop combat.
import type { Hasher } from '@wc3dev/core';
import type { Building } from '../buildings/buildings.ts';
import { BOOST_FIELDS, BOOST_KINDS } from '../data/unit-boost.ts';
import { G } from '../sim/game-state.ts';
import { P } from '../units/proj-store.ts';
import type { TroopState } from '../units/troop-state.ts';
import { SOL, UNIT_KEYS } from '../units/units.ts';

function clocksHash(h: Hasher, clocks: TroopState['clocks']): void {
  for (const c of clocks)
    h.str('clock')
      .str(c.kind ?? '')
      .num(c.id)
      .num(c.count)
      .num(c.fired)
      .num(c.wave)
      .num(c.used)
      .num(c.ready);
}

export function battleHash(h: Hasher, b: TroopState): void {
  h.str('battle').num(b.shield).num(b.shieldEnd).num(b.immuneEnd).num(b.bonus).num(b.bonusEnd);
  h.num(b.stacks).num(b.next).num(b.until);
  clocksHash(h, b.clocks);
}

export function crewHash(h: Hasher, b: Building): void {
  if (!b.garCrew) return;
  for (let k = 0; k < b.garN; k++) {
    const c = b.garCrew[k];
    if (!c) continue;
    if (c.battle || G.unitBoosts[UNIT_KEYS[b.garU[k] as number]]) h.str('crew').num(k).num(c.id);
    if (c.battle) battleHash(h, c.battle);
  }
}

function rulesHash(h: Hasher): boolean {
  let active = false;
  for (const key of BOOST_KINDS) {
    const b = G.unitBoosts[key];
    if (!b) continue;
    active = true;
    h.str('unitBoost').str(key);
    for (const field of BOOST_FIELDS) h.num(b[field] ?? 0);
    if (b.rules)
      for (const rule of b.rules) {
        const fields = [...Object.keys(rule), ...Object.keys(rule.action)].sort();
        h.str(JSON.stringify(rule, fields));
      }
  }
  return active;
}

export function boostHash(h: Hasher): void {
  const active = rulesHash(h);
  clocksHash(h, G.troopWar.shared);
  for (const p of G.troopWar.queue) {
    h.str(p.type).num(p.at).num(p.f).num(p.x).num(p.z).num(p.yaw).num(p.victim).num(p.dmg).str(p.atk);
    h.num(p.targets).num(p.radius).num(p.push).num(p.halfWidth).num(p.seconds);
  }
  if (!active) return;
  for (let i = 0; i < P.n; i++) {
    if (!P.perch[i] && !SOL[P.own[i]]?.def.boost) continue;
    h.str('shot').num(P.perch[i]).num(P.oid[i]).num(P.own[i]).num(P.zid[i]).num(P.t[i]).num(P.dmg[i]);
    h.num(P.sx[i]).num(P.sz[i]).num(P.tx[i]).num(P.tz[i]).num(P.spd[i]).num(P.atk[i]);
  }
}
