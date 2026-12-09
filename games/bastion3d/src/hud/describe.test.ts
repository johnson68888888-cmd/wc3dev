// Descriptions carry the current table numbers: weapon, population, income, sawmill and house rules, hotkeys, stats.
import { expect, test } from 'vitest';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { ARMOR_NAME, BUILDING_ARMOR, MATRIX } from '../data/damage.ts';
import { ECO_TICK } from '../data/game.ts';
import { IDEF } from '../data/items.ts';
import { UDEF } from '../data/units.ts';
import { ZT } from '../data/zombies.ts';
import { atkText, buildingInfo, itemTip, ORDER_NAME, soldierRows, statLines, zombieRows } from './describe.ts';
import { trainKey } from './hotkeys.ts';

test('building and soldier texts are built from the data tables', () => {
  const house = buildingInfo(BDEF.house);
  expect(house).toContain(`+${BDEF.house.pop} 人口`);
  expect(house).toContain(`每 ${ECO_TICK} 秒 +${BDEF.house.ig} 金`);
  expect(house).toContain(`涌出 ${BLD_RULES.houseZombies} 只`);
  expect(buildingInfo(BDEF.saw)).toContain(`${BLD_RULES.sawReach} 米内`);
  expect(buildingInfo(BDEF.tower)).toContain(`射程 ${BDEF.tower.range}，伤害 ${BDEF.tower.dmg}`);
  expect(buildingInfo(BDEF.ballista)).toContain(`溅射 ${BDEF.ballista.splash} 米`);
  BDEF.barracks.trains.forEach((k, i) => {
    expect(buildingInfo(BDEF.barracks)).toContain(`${UDEF[k].name}（${trainKey(i)}）`);
  });
  for (const u of Object.values(UDEF)) {
    expect(Object.fromEntries(soldierRows(u, 3, 'hold'))).toMatchObject({
      攻击: u.dmg,
      射程: u.range,
      攻速: `${u.rate} 秒`,
      击杀: 3,
      状态: ORDER_NAME.hold,
      攻击类型: atkText(u.atkType),
      护甲类型: ARMOR_NAME[u.armorType],
    });
  }
  expect(buildingInfo(BDEF.wall)).toBe(`${BDEF.wall.note}护甲：${ARMOR_NAME[BUILDING_ARMOR]}。`);
  expect(buildingInfo(BDEF.tower)).toContain(atkText(BDEF.tower.atkType ?? 'normal'));
});

test('zombie stats: attack on buildings shows only when it differs; dormant zombies sleep', () => {
  for (const t of ZT) {
    const rows = Object.fromEntries(zombieRows(t, true));
    expect(rows).toMatchObject({ 攻速: `${t.atk} 秒`, 移速: t.spd, 状态: '沉睡', 护甲类型: ARMOR_NAME[t.armorType] });
    expect(rows.攻击类型).toBe(atkText(t.atkType));
    expect(String(rows.攻击).includes('建筑')).toBe(t.dmg !== t.bdmg);
  }
  expect(Object.fromEntries(zombieRows(ZT[0], false)).状态).toBe('进攻');
});

test('attack type text lists the table multiplier vs each armor type', () => {
  const P = MATRIX.pierce;
  expect(atkText('pierce')).toBe(
    `穿刺（轻甲 ×${P.light} / 中甲 ×${P.medium} / 重甲 ×1 / 城甲 ×${P.fort} / 英雄甲 ×${P.hero}）`,
  );
});

test('every order kind has its own name', () => {
  expect(new Set(Object.values(ORDER_NAME)).size).toBe(Object.keys(ORDER_NAME).length);
});

test('item tips come from the item table', () => {
  expect(itemTip(IDEF.sword)).toBe(`攻击 +${IDEF.sword.dmg}（携带即生效）`);
  expect(itemTip(IDEF.gloves)).toContain('攻速 +25%');
  expect(itemTip(IDEF.potion)).toContain(`恢复 ${IDEF.potion.heal} 生命`);
});

test('stat lines: short values fill the cell grid first, long ones follow a line each, split between entries', () => {
  const rows = soldierRows(UDEF.hero, 0, 'stop', 0.05);
  const lines = statLines([...rows, ['材料', '铁屑 12 · 奥术尘 12 · 传奇精华 12 · 魂石碎片 12']]);
  const firstWide = lines.findIndex((l) => l.wide);
  expect(lines.slice(firstWide).every((l) => l.wide)).toBe(true);
  expect(lines.filter((l) => l.wide).map((l) => l.k)).toEqual(['攻击类型', '材料']);
  expect(lines.find((l) => l.k === '材料')?.segs).toEqual([
    '铁屑 12 · ',
    '奥术尘 12 · ',
    '传奇精华 12 · ',
    '魂石碎片 12',
  ]);
  expect(lines.find((l) => l.k === '暴击')?.segs).toHaveLength(1);
  expect(lines).toHaveLength(rows.length + 1);
});
