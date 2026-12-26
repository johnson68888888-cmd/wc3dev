// Resolve a complete loadout on change only. Never combine numbers, validate or walk equipment in a combat loop.
import { STAT_CAP } from '../data/affixes.ts';
import { TROOP_LIMIT, type TroopAction, type TroopRule } from '../data/army-rules.ts';
import { BOOST_FIELDS, type BoostField, type BoostSource, MULTIPLIED, type UnitBoost } from '../data/unit-boost.ts';

type Numbers = Partial<Record<BoostField, number>>;
const CAPS: Numbers = {
  ...TROOP_LIMIT,
  crit: STAT_CAP.crit,
  auraRadius: TROOP_LIMIT.radius,
  auraHaste: TROOP_LIMIT.haste,
  growthLimit: TROOP_LIMIT.stacks,
};
const onlyPositive = (v: number | undefined): boolean => v !== undefined && Number.isFinite(v) && v > 0;
function requireValue(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid troop modifier or trigger');
}
function count(value: number, max = Number.MAX_SAFE_INTEGER): void {
  requireValue(Number.isSafeInteger(value) && value > 0 && value <= max);
}
function checkRule(rule: TroopRule, melee: boolean): void {
  const a = rule.action;
  count(rule.id);
  for (const n of [rule.every, rule.limit, rule.perWave]) if (n !== undefined) count(n);
  if (rule.cooldown !== undefined) requireValue(rule.cooldown >= 0 && Number.isFinite(rule.cooldown));
  if (rule.on === 'low') requireValue(onlyPositive(rule.below) && (rule.below ?? 0) < 1);
  else requireValue(rule.below === undefined);
  requireValue((a.type === 'survive') === (rule.on === 'fatal'));
  if (rule.on === 'death') requireValue(a.type === 'inherit' || a.type === 'burst');
  validateAction(rule, melee);
}

function validateAction(rule: TroopRule, melee: boolean): void {
  const a = rule.action;
  if ('seconds' in a) requireValue(onlyPositive(a.seconds));
  if ('radius' in a) requireValue(onlyPositive(a.radius));
  if (a.type === 'shield' || a.type === 'lion') requireValue(onlyPositive(a.points));
  if (a.type === 'inherit') requireValue(onlyPositive(a.dmg));
  if (!('targets' in a)) return;
  count(a.targets, a.type === 'chain' ? TROOP_LIMIT.jumps : TROOP_LIMIT.targets);
  const attack = rule.on === 'hit' || rule.on === 'kill';
  requireValue(attack || (a.type === 'burst' && a.center !== 'victim' && !a.share));
  const { points = 0, share = 0 } = a;
  requireValue(points >= 0 && share >= 0 && onlyPositive(points + share));
  if (a.type === 'pierce') requireValue(onlyPositive(a.halfWidth) && a.halfWidth <= TROOP_LIMIT.radius);
  if (a.type === 'burst') validateBurst(a, melee);
}
function validateBurst(a: Extract<TroopAction, { type: 'burst' }>, melee: boolean): void {
  requireValue(!a.contact || melee);
  if (a.push !== undefined) requireValue(onlyPositive(a.push) && a.push <= TROOP_LIMIT.radius);
  if (a.delay !== undefined) requireValue(onlyPositive(a.delay));
}

function checkGrowth(b: UnitBoost): void {
  if (b.growthSize || b.growthDmg || b.growthPeriod || b.growthHold || b.growthLimit) {
    requireValue((b.growthSize || b.growthDmg) && b.growthPeriod && b.growthHold && b.growthLimit);
    count(b.growthLimit, TROOP_LIMIT.stacks);
  }
}
function validate(b: UnitBoost, melee: boolean): void {
  for (const name of Object.keys(b)) {
    if (name === 'rules') continue;
    const key = name as BoostField;
    requireValue(BOOST_FIELDS.includes(key) && Number.isFinite(b[key]) && (b[key] ?? -1) >= 0);
  }
  requireValue(melee || !(b.size || b.growthSize));
  requireValue(!!b.auraHaste === !!b.auraRadius && !!b.block === !!b.blockCut);
  requireValue(!!b.overheal === !!b.shieldCap && !!b.overheal === !!b.shieldTime);
  checkGrowth(b);
  if (b.rules) {
    requireValue(b.rules.length <= TROOP_LIMIT.rules && new Set(b.rules.map((r) => r.id)).size === b.rules.length);
    for (const rule of b.rules) checkRule(rule, melee);
  }
}

function combine(out: Numbers, a: UnitBoost): void {
  // An aura's strength and reach travel together. Growth cannot borrow timers from another law.
  if (a.growthLimit && out.growthLimit) throw new Error('Duplicate growth rule');
  combineAura(out, a);
  for (const k of BOOST_FIELDS) {
    const v = a[k];
    if (!v || k === 'auraHaste' || k === 'auraRadius') continue;
    const old = out[k] ?? 0;
    out[k] = k === 'shieldTime' || k === 'shieldCap' ? Math.max(old, v) : old + v;
  }
}

function combineAura(out: Numbers, a: UnitBoost): void {
  const strength = a.auraHaste ?? 0;
  const old = out.auraHaste ?? 0;
  if (strength > old || (strength === old && (a.auraRadius ?? 0) > (out.auraRadius ?? 0))) {
    out.auraHaste = a.auraHaste;
    out.auraRadius = a.auraRadius;
  }
}

function merge(parts: readonly BoostSource[], melee: boolean): UnitBoost {
  const byId = new Map<number, BoostSource>();
  for (const part of parts) {
    count(part.id);
    byId.set(part.id, part);
  }
  const out: Numbers = {};
  const multipliers: Numbers = {};
  const rules: TroopRule[] = [];
  for (const id of [...byId.keys()].sort((a, b) => a - b)) {
    const { add: a = {}, multiply = {} } = byId.get(id) as BoostSource;
    validate(a, melee);
    if (a.rules) rules.push(...a.rules);
    combine(out, a);
    product(multipliers, multiply);
  }
  for (const k of MULTIPLIED) if (multipliers[k]) out[k] = (1 + (out[k] ?? 0)) * multipliers[k] - 1;
  return rules.length ? { ...out, rules } : out;
}

function product(multipliers: Numbers, multiply: NonNullable<BoostSource['multiply']>): void {
  for (const name of Object.keys(multiply)) {
    const k = name as (typeof MULTIPLIED)[number];
    const v = multiply[k] ?? 0;
    requireValue(MULTIPLIED.includes(k) && Number.isFinite(v) && v >= 0);
    if (v) multipliers[k] = (multipliers[k] ?? 1) * (1 + v);
  }
}

export function resolveBoost(
  input: UnitBoost | readonly BoostSource[] | undefined,
  melee: boolean,
): UnitBoost | undefined {
  if (!input) return;
  const b: UnitBoost = Array.isArray(input) ? merge(input, melee) : (input as UnitBoost);
  validate(b, melee);
  const out: Numbers = {};
  for (const k of BOOST_FIELDS) if (b[k]) out[k] = Math.min(b[k], CAPS[k] ?? Number.POSITIVE_INFINITY);
  if (!b.rules?.length) return Object.keys(out).length ? Object.freeze(out) : undefined;
  const rules = b.rules.map((r) => Object.freeze({ ...r, action: Object.freeze({ ...r.action }) }));
  return Object.freeze({ ...out, rules: Object.freeze(rules) });
}
