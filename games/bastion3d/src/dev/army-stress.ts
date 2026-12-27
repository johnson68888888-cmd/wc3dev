// Test data only. Shared by the simulation and real GPU tests. Never grants anything in a match.
import type { TroopRule } from '../data/army-rules.ts';
import { BOOST_KINDS, type BoostKind, type UnitBoosts } from '../data/unit-boost.ts';

function triggers(melee: boolean, storm: boolean): TroopRule[] {
  return [
    {
      id: 1,
      on: 'hit',
      action: {
        type: 'burst',
        center: melee ? 'self' : 'victim',
        contact: melee,
        radius: 3,
        delay: 0.32,
        targets: 8,
        share: 0.21,
        ...(melee ? { push: 0.4 } : {}),
      },
    },
    { id: 2, on: 'hit', action: { type: 'pierce', radius: 5, halfWidth: 0.6, targets: 4, share: 0.23 } },
    {
      id: 3,
      on: 'hit',
      every: storm ? 1 : 3,
      cooldown: storm ? 0 : 1,
      action: { type: 'chain', radius: 4, targets: 5, share: 0.24 },
    },
    { id: 4, on: 'block', cooldown: 1, action: { type: 'shield', points: 18, seconds: 3 } },
    { id: 5, on: 'break', cooldown: 3, action: { type: 'burst', center: 'self', radius: 2, targets: 6, points: 10 } },
    { id: 6, on: 'low', below: 0.4, limit: 1, action: { type: 'shield', points: 100, seconds: 4 } },
    { id: 7, on: 'fatal', limit: 1, action: { type: 'survive', seconds: 2 } },
    { id: 8, on: 'death', action: { type: 'inherit', radius: 6, dmg: 0.2, seconds: 3 } },
  ];
}

export function stressBoosts(storm: boolean): UnitBoosts {
  const boosts: UnitBoosts = {};
  for (const [i, key] of BOOST_KINDS.entries()) {
    const melee = key === 'guardsman' || key === 'hammer-guard';
    boosts[key] = {
      flatHp: 300,
      hp: 0.25,
      armor: 4,
      crit: 0.25,
      critMul: 0.45,
      leech: 0.15,
      reflect: 0.15,
      block: 0.25,
      blockCut: 0.35,
      reduction: 0.12,
      overheal: 0.8,
      shieldTime: 3,
      shieldCap: 0.25,
      weight: 1,
      tenacity: 0.4,
      slowResist: 0.35,
      skillRadius: 0.3,
      skillHaste: 0.3,
      growthDmg: 0.03,
      growthLimit: 4,
      growthPeriod: 1,
      growthHold: 3,
      haste: storm ? 0.8 : 0.3,
      spd: 0.06,
      healing: 0.2,
      ...(melee ? { size: 0.23, growthSize: 0.04 } : {}),
      auraHaste: 0.1 + 0.035 * i,
      auraRadius: 10,
      rules: triggers(melee, storm),
    };
  }
  return boosts;
}

export type StressMode = 'storm' | 'shots' | 'die' | 'high' | 'plain';

export function stressArmy(n: number, mode: StressMode): [BoostKind, number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = i * 2.399963229728653;
    const r = mode === 'shots' ? 10 + (4 * (i % 10)) / 10 : 10 + 5 * (i % 4 < 2 ? 1 : -1) * (0.05 + ((i * 0.7291) % 1));
    return [mode === 'shots' ? 'sniper' : BOOST_KINDS[i % BOOST_KINDS.length], Math.cos(a) * r, Math.sin(a) * r];
  });
}

export function stressEnemies(n: number, mode: StressMode): [0 | 1 | 2, number, number, number][] {
  return Array.from({ length: n }, (_, j) => {
    const a = j * 2.399963229728653;
    const r = Math.sqrt(17 * 17 + (j / n) * (55 * 55 - 17 * 17));
    return [
      j % 11 ? 0 : j % 2 ? 2 : 1,
      Math.cos(a) * r,
      Math.sin(a) * r,
      mode === 'die' ? 20 : mode === 'storm' ? 3500 : 900,
    ];
  });
}
