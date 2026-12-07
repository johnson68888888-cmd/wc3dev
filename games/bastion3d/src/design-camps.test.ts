// DESIGN.md's camp and night sections match data/camps.ts and data/night.ts.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CAMPS } from './data/camps.ts';
import { IDEF } from './data/items.ts';
import { ELITE, NIGHT, NIGHT_WAVE } from './data/night.ts';
import { ZT } from './data/zombies.ts';

const md = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');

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
      Number.isFinite(T.upTo) ? `${T.upTo} 米内` : '更远',
      guardText(T.guards),
      ZT[T.leader].name,
      `×${T.hpMul}（首领再 ×${T.leaderHp}）`,
      `×${T.pow}`,
      `${T.gold}`,
      `${T.xp}`,
      T.loot.map((i) => IDEF[i].name).join(' / '),
    ]);
  const C = CAMPS;
  expect(md).toContain(`中等地图 ${C.count} 个，离基地 ${C.near} 米起，彼此相隔 ${C.spacing} 米以上`);
  expect(md).toContain(`营地 ${C.leash} 米内的士兵`);
  expect(md).toContain(`英雄走到 ${C.pickR} 米内`);
});

test('DESIGN.md night rules and elite table match NIGHT / ELITE / NIGHT_WAVE', () => {
  const N = NIGHT;
  expect(md).toContain(`来袭前 ${N.dusk} 秒入夜，来袭后 ${N.len} 秒天亮`);
  expect(md).toContain(`僵尸移速 ×${N.spd}、伤害 ×${N.dmg}，士兵和塔的索敌范围（视野）×${N.sight}`);
  const W = NIGHT_WAVE;
  expect(md).toContain(`从第 ${W.from} 波起尸潮里混有精英，数量 \`(${W.base} + k) × 难度\``);
  expect(W.perWave).toBe(1); // DESIGN.md: (base + k)
  expect(md).toContain(`每 ${W.champEvery} 波（第 ${W.champEvery}、${W.champEvery * 2} 波）由一只${ELITE[2].name}领队`);
  const rows = table('夜晚');
  for (const e of ELITE.slice(1))
    if (e)
      expect(rows.find((r) => r[0] === e.name)).toEqual([
        e.name,
        ZT[e.type].name,
        `×${e.hp}`,
        `×${e.pow}`,
        `${e.gold}`,
      ]);
});
