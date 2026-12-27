// Only granted bonuses enter the selection panel. Display the same limits and shared timers that combat reads.
import type { JSX } from 'preact';
import type { TroopAction, TroopEvent, TroopRule } from '../data/army-rules.ts';
import { bodyScale, troopRadius, type UnitBoost } from '../data/unit-boost.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { activeUntil, ruleCooldown, triggerClock, troopShield } from '../units/troop-state.ts';
import type { Soldier } from '../units/units.ts';
import { type StatRow, StatTable } from './sel-card.tsx';
import { fmt } from './sel-stats.ts';

const events: Record<TroopEvent, string> = {
  hit: t`命中`,
  kill: t`击杀`,
  hurt: t`受伤`,
  low: t`濒危`,
  fatal: t`致命伤`,
  block: t`格挡`,
  break: t`破盾`,
  death: t`阵亡`,
};
const skills: Record<TroopAction['type'], string> = {
  shield: t`护盾`,
  survive: t`保命`,
  inherit: t`传承`,
  lion: t`唤狮`,
  burst: t`震击`,
  pierce: t`穿透`,
  chain: t`连锁`,
};

const pct = (n = 0): string => `${fmt(n * 100)}%`;
const left = (end: number): string => `${Math.ceil(Math.max(0, end - G.time - 1e-8) * 10) / 10}s`;

function actionLines(s: Soldier, a: TroopAction): string[] {
  if (a.type === 'shield') return [t`获得 ${a.points} 点护盾，持续 ${a.seconds} 秒`];
  if (a.type === 'survive') return [t`${a.seconds} 秒内至少保留 1 点生命`];
  if (a.type === 'lion') return [t`星狮扑击，基础伤害 ${a.points}`];
  const r = fmt(troopRadius(s.def, a.radius, a.type === 'burst' && !!a.contact), 2);
  if (a.type === 'inherit') return [t`${r} 米内最近一名普通友军攻击提高 ${pct(a.dmg)}，持续 ${a.seconds} 秒`];
  const lines = [
    a.type === 'pierce'
      ? t`穿透 ${r} 米，宽 ${fmt(2 * a.halfWidth, 2)} 米`
      : a.type === 'chain'
        ? t`每次跳跃最远 ${r} 米`
        : t`半径 ${r} 米`,
    t`最多命中 ${a.targets} 个目标`,
  ];
  if (a.share) lines.push(t`伤害取本次攻击的 ${pct(a.share)}`);
  if (a.points) lines.push(t`固定伤害 ${a.points}`);
  if (a.type === 'burst' && a.delay) lines.push(t`延迟 ${a.delay} 秒生效`);
  if (a.type === 'burst' && a.push) lines.push(t`击退 ${a.push} 米`);
  return lines;
}

function progress(s: Soldier, r: TroopRule): string {
  const c = triggerClock(s, r);
  if (c && r.limit && c.fired >= r.limit) return t`已用尽`;
  if (c && r.perWave && c.wave === G.wave && c.used >= r.perWave) return t`下波`;
  if (c && activeUntil(c.ready)) return left(c.ready);
  if (r.every && r.every > 1) return `${c?.count ?? 0}/${r.every}`;
  return t`就绪`;
}

function notes(s: Soldier, r: TroopRule): string[] {
  const c = triggerClock(s, r);
  const lines = actionLines(s, r.action);
  if (r.on === 'low') lines.push(t`生命跌破 ${pct(r.below)} 时触发`);
  if (r.every && r.every > 1) lines.push(t`每 ${r.every} 次触发一次`);
  if (r.cooldown) lines.push(t`冷却 ${fmt(ruleCooldown(s, r), 2)} 秒`);
  if (r.scope === 'kind') lines.push(t`同兵种共享计数和冷却`);
  if (r.scope === 'army') lines.push(t`全军共享计数和冷却`);
  if (r.perWave) lines.push(t`本波已用 ${c?.wave === G.wave ? c.used : 0} / ${r.perWave}`);
  if (r.limit) lines.push(t`已用 ${c?.fired ?? 0} / ${r.limit}`);
  return lines;
}

export function TroopSkills({ s }: { s: Soldier }): JSX.Element | null {
  const rules = s.def.boost?.rules;
  if (!rules?.length) return null;
  const rows = rules.map((r) => ({
    id: r.id,
    label: `${events[r.on]} · ${skills[r.action.type]}`,
    value: progress(s, r),
    tip: () => notes(s, r),
  }));
  return (
    <div class="troop-skills">
      <strong>{t`战斗触发`}</strong>
      <StatTable rows={rows} />
    </div>
  );
}

function protection(b: UnitBoost, rows: StatRow[]): void {
  if (b.reduction) rows.push({ label: t`减伤`, value: pct(b.reduction), tip: () => [t`精确伤害不受减伤和格挡影响`] });
  if (b.block) rows.push({ label: t`格挡`, value: pct(b.block), tip: () => [t`格挡时抵消 ${pct(b.blockCut)} 的伤害`] });
  if (b.leech) rows.push({ label: t`吸血`, value: pct(b.leech), tip: () => [t`按普攻实际扣除的生命回复`] });
  if (b.reflect) rows.push({ label: t`反伤`, value: pct(b.reflect), tip: () => [t`按实损生命向攻击者反弹伤害`] });
  if (b.tenacity) rows.push({ label: t`韧性`, value: pct(b.tenacity), tip: () => [t`缩短受控时间`] });
  if (b.slowResist) rows.push({ label: t`减速抗性`, value: pct(b.slowResist) });
  if (b.weight) rows.push({ label: t`抗击退`, value: `+${b.weight}`, tip: () => [t`增加重量，缩短被击退的距离`] });
  if (b.healing) rows.push({ label: t`受疗`, value: `+${pct(b.healing)}` });
  if (b.overheal)
    rows.push({
      label: t`溢疗转盾`,
      value: pct(b.overheal),
      tip: () => [t`上限为最大生命的 ${pct(b.shieldCap)}，持续 ${b.shieldTime ?? 0} 秒`],
    });
}

function abilities(s: Soldier, b: UnitBoost, rows: StatRow[]): void {
  if (b.size) rows.push({ label: t`体型`, value: pct(bodyScale(s.def)), tip: () => [t`体型影响近战距离和接触范围`] });
  if (b.growthLimit)
    rows.push({
      label: t`成长`,
      value: `${s.battle?.stacks ?? 0}/${b.growthLimit}`,
      tip: () => {
        const lines = [t`交战每 ${b.growthPeriod ?? 0} 秒叠一层，脱战 ${b.growthHold ?? 0} 秒清空`];
        if (b.growthDmg) lines.push(t`每层攻击增加 ${pct(b.growthDmg)}`);
        if (b.growthSize) lines.push(t`每层体型增加 ${pct(b.growthSize)}`);
        return lines;
      },
    });
  if (b.auraHaste)
    rows.push({
      label: t`攻速光环`,
      value: `+${pct(b.auraHaste)}`,
      tip: () => [t`半径 ${b.auraRadius ?? 0} 米，同类光环取最高值`, t`驻守时只接收光环`],
    });
  if (b.skillHaste) rows.push({ label: t`技能急速`, value: `+${pct(b.skillHaste)}`, tip: () => [t`只缩短个人冷却`] });
  if (b.skillRadius) rows.push({ label: t`技能范围`, value: `+${pct(b.skillRadius)}` });
}

export function TroopStats({ s }: { s: Soldier }): JSX.Element | null {
  const b = s.def.boost;
  const state = s.battle;
  if (!b && !state) return null;
  const rows: StatRow[] = [];
  const shield = troopShield(s);
  if (state && shield > 0)
    rows.push({ label: t`护盾`, value: String(Math.ceil(shield)), delta: left(state.shieldEnd) });
  if (state && activeUntil(state.immuneEnd)) rows.push({ label: t`保命`, value: left(state.immuneEnd) });
  if (state && activeUntil(state.bonusEnd))
    rows.push({ label: t`传承`, value: `+${pct(state.bonus)}`, delta: left(state.bonusEnd) });
  if (b) {
    abilities(s, b, rows);
    protection(b, rows);
  }
  return rows.length ? (
    <div class="troop-stats">
      <StatTable rows={rows} />
    </div>
  ) : null;
}
