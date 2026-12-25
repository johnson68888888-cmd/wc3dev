// DESIGN.md's camp and night sections match data/camps.ts and data/night.ts.

import { expect, test } from 'vitest';
import { HEAL } from '../data/camp-heal.ts';
import { CAMPS } from '../data/camps.ts';
import { BROOD_STATS, LEGION_STATS, SPECIAL_STATS } from '../data/foe-stats.ts';
import { ELITE, NIGHT, NIGHT_WAVE } from '../data/night.ts';
import { ZT } from '../data/zombies.ts';
import { DESIGN_MD } from './design-doc.ts';

const md = DESIGN_MD;

/** Body rows of the first table under the heading that starts with `## heading`. */
function table(heading: string): string[][] {
  const sec = md.split(`\n## ${heading}`)[1]?.split('\n## ')[0] ?? '';
  return sec
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .slice(2)
    .map((l) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
}

/** '行尸 ×3、疾尸 ×1' from a list of zombie types, in first-seen order. */
function guardText(types: readonly number[]): string {
  const n = new Map<number, number>();
  for (const t of types) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].map(([t, k]) => `${ZT[t].name} ×${k}`).join('、');
}

test('DESIGN.md camp table and rules match CAMPS', () => {
  const rows = table('野怪营地');
  expect(rows.length).toBe(CAMPS.tiers.length);
  for (const [k, T] of CAMPS.tiers.entries())
    expect(rows[k]).toEqual([
      T.name,
      Number.isFinite(T.upTo) ? `营地带内 ${Math.round(T.upTo * 100)}%` : '更远',
      guardText(T.guards),
      ZT[T.leader].name,
      `×${T.hpMul}（首领 ${BROOD_STATS[k].hp}）`,
      `×${T.pow}（首领 ×${T.leaderPow}）`,
      `${T.gold}`,
      `${T.xp}`,
    ]);
  const C = CAMPS;
  expect(md).toContain(`中等地图 ${C.count} 个，离基地 ${C.near} 米起，彼此相隔 ${C.spacing} 米以上`);
  expect(md).toContain(`营地 ${C.leash} 米内的士兵`);
  expect(md).toContain(`回到中心 ${C.home} 米内沉睡`);
  expect(md).toContain(`每过 ${C.refill.nights} 夜`);
  expect(md).toContain(`当前档位 ${C.refill.gold * 100}% 的金币`);
  expect(md).toContain(`挨打后 ${C.alert.t} 秒内追击范围扩大到 ${C.alert.r} 米`);
});

test('DESIGN.md shelter range and health fractions match HEAL', () => {
  expect(md).toContain(`${HEAL.calm} 米内没有僵尸时`);
  expect(md).toContain(`火光建筑 ${HEAL.r} 米内每秒恢复最大生命的 ${HEAL.share * 100}%`);
  expect(md).toContain(`指挥中心或水井 ${HEAL.r} 米内提高到 ${HEAL.core * 100}%`);
});

test('DESIGN.md night rules and elite table match NIGHT / ELITE / NIGHT_WAVE', () => {
  const N = NIGHT;
  expect(md).toContain(`来袭前 ${N.dusk} 秒入夜，来袭后 ${N.len} 秒天亮`);
  expect(md).toContain(`僵尸移速 ×${N.spd}、伤害 ×${N.dmg}，士兵和塔的索敌范围（视野）×${N.sight}`);
  const W = NIGHT_WAVE;
  expect(md).toContain(`从第 ${W.from} 波起尸潮里混有精英，数量 \`(${W.base} + k) × 难度\``);
  expect(W.perWave).toBe(1); // DESIGN.md: (base + k)
  expect(md).toContain(
    `每 ${W.champEvery} 波（第 ${W.champEvery}、${W.champEvery * 2} 波）由一只${LEGION_STATS.C01.name}领队`,
  );
  const rows = table('夜晚');
  for (const [e, r] of [
    [ELITE[1], SPECIAL_STATS.elite],
    [ELITE[2], LEGION_STATS.C01],
  ] as const)
    expect(rows.find((c) => c[0] === r.name)).toEqual([r.name, ZT[e.type].name, `${r.hp}`, `${r.dmg}`, `${e.gold}`]);
});
