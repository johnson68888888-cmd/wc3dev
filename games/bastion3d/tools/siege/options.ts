// Named combinations for the real rules and independent controls for endurance runs.
import { parseArgs } from 'node:util';
import type { LateSiege } from '../../src/dev/late-siege-fixture.ts';

const normal: LateSiege = { enemies: 10000, soldiers: 1200, five: true, district: 'mixed', rows: 3 };
const presets: Record<string, LateSiege> = {
  mixed: normal,
  crossfire: { ...normal, counter: true },
  screen: { ...normal, wide: true },
  breach: { ...normal, counter: true, wide: true },
  common: { ...normal, district: 'common', soldiers: 600, rows: 12 },
  mech: { ...normal, district: 'mech', soldiers: 600, rows: 4 },
  arcane: { ...normal, district: 'arcane', soldiers: 600, rows: 6 },
  bare: { ...normal, district: 'bare', soldiers: 600, rows: 0 },
  armies: { ...normal, soldiers: 10000, rows: 4, counter: true, wide: true },
  army: { ...normal, district: 'bare', rows: 0, five: false },
  shots: { ...normal, district: 'bare', rows: 0, five: false, soldiers: 1000, mode: 'shots' },
  die: { ...normal, district: 'bare', rows: 0, five: false, soldiers: 480, mode: 'die' },
  plain: { ...normal, district: 'bare', rows: 0, five: false, soldiers: 0, mode: 'plain' },
};

function integer(key: string, s: string | undefined, min: number, max: number, def: number): number {
  if (s === undefined) return def;
  const n = Number(s);
  if (!Number.isInteger(n) || n < min || n > max || !s) throw Error(`Expected ${key} in [${min}, ${max}]`);
  return n;
}

const str = { type: 'string' } as const;
const flag = { type: 'boolean' } as const;
const { values: v } = parseArgs({
  options: {
    case: str,
    enemies: str,
    troops: str,
    rows: str,
    steps: str,
    rounds: str,
    hold: flag,
    reserves: flag,
    replay: flag,
    gpu: flag,
    profile: flag,
    'hide-soldiers': flag,
    sound: flag,
    cull: str,
    audit: flag,
    orders: flag,
    thread: str,
    seconds: str,
    speed: str,
    deputy: flag,
    distance: str,
    size: str,
    level: str,
    json: str,
    help: flag,
  },
});

if (v.help) {
  console.log(
    'npm run stress:siege -- --case ' +
      Object.keys(presets).join(',') +
      '\n [--enemies 10000 --troops 1200 --rows 3] [--steps 430 --rounds 2 --hold --reserves --replay]' +
      '\n [--gpu --thread auto|worker|main --cull auto|gpu|cpu --audit --orders --sound --profile --hide-soldiers]' +
      '\n [--speed 1 --seconds 15 --distance 180 --deputy] (5x enables full deputy, reports any slowdown)' +
      '\n [--size 1920x1080 --level 0] [--json shots/siege/report.json]' +
      '\n--hold and --reserves affect CPU runs only. Browser battles have no refills.',
  );
  process.exit(0);
}

function scenario(name: string): { name: string; layout: LateSiege } {
  if (!Object.hasOwn(presets, name)) throw Error(`Choose a siege from ${Object.keys(presets).join(', ')}`);
  const s = presets[name];
  const layout = {
    ...s,
    deputy: !!v.deputy || speed === 5,
    enemies: integer('enemies', v.enemies, 1, 16000, s.enemies),
    soldiers: integer('troops', v.troops, 0, 10000, s.soldiers),
    rows: integer('rows', v.rows, 0, s.district === 'bare' ? 0 : 16, s.rows),
  };
  return { name, layout };
}

const size = /^(\d+)x(\d+)$/.exec(v.size ?? '1920x1080');
if (!size) throw Error('Use --size WIDTHxHEIGHT');

function thread(s?: string): 'auto' | 'worker' | 'main' {
  if (s === undefined || s === 'auto') return 'auto';
  if (s === 'worker' || s === 'main') return s;
  throw Error('Use --thread auto|worker|main');
}

function cull(s?: string): 'gpu' | 'cpu' | 'auto' {
  if (s === undefined || s === 'auto') return 'auto';
  if (s === 'gpu' || s === 'cpu') return s;
  throw Error('Use --cull auto|gpu|cpu');
}

const speed = Number(v.speed ?? 1);
if (![0.5, 1, 2, 3, 5].includes(speed)) throw Error('Use --speed 0.5|1|2|3|5');

export const settings = {
  speed,
  cull: cull(v.cull),
  audit: !!v.audit,
  orders: !!v.orders,
  thread: thread(v.thread),
  scenes: (v.case ?? 'mixed').split(',').map(scenario),
  steps: integer('steps', v.steps, 2, 72000, 430),
  rounds: integer('rounds', v.rounds, 1, 20, 2),
  hold: !!v.hold,
  reserves: !!v.reserves,
  replay: !!v.replay,
  gpu: !!(v.gpu || v.profile || v['hide-soldiers']),
  profile: !!(v.profile || v['hide-soldiers']),
  hideSoldiers: !!v['hide-soldiers'],
  sound: !!v.sound,
  seconds: integer('seconds', v.seconds, 1, 1800, 15),
  distance: integer('distance', v.distance, 24, 180, 180),
  viewport: {
    width: integer('width', size[1], 1280, 7680, 1920),
    height: integer('height', size[2], 720, 4320, 1080),
  },
  level: integer('level', v.level, 0, 3, 0),
  json: v.json ?? 'shots/siege/report.json',
};
