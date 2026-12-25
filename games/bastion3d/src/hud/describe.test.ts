// Descriptions carry the current table numbers: weapon, population, income, sawmill and house rules, hotkeys, matrix.
import { expect, test } from 'vitest';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { ARMOR_NAME, BUILDING_ARMOR, MATRIX } from '../data/damage.ts';
import { HIRES } from '../data/frontier.ts';
import { ECO_TICK } from '../data/game.ts';
import { IDEF } from '../data/items.ts';
import { UDEF } from '../data/units.ts';
import { atkMatrixLines, atkText, buildingInfo, itemTip, ORDER_NAME, trainTip } from './describe.ts';
import { trainKey } from './hotkeys.ts';

test('building texts are built from the data tables', () => {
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
  expect(buildingInfo(BDEF.wall)).toBe(`${BDEF.wall.note}护甲：${ARMOR_NAME[BUILDING_ARMOR]}。`);
  expect(buildingInfo(BDEF.tower)).toContain(atkText(BDEF.tower.atkType ?? 'normal'));
});

test('attack type text and tooltip matrix lines list the table multiplier vs each armor type', () => {
  const P = MATRIX.pierce;
  expect(atkText('pierce')).toBe(
    `穿刺（轻甲 ×${P.light} / 中甲 ×${P.medium} / 重甲 ×1 / 城甲 ×${P.fort} / 英雄甲 ×${P.hero}）`,
  );
  expect(atkMatrixLines('pierce')).toEqual([
    `轻甲 ×${P.light} · 中甲 ×${P.medium} · 重甲 ×1`,
    `城甲 ×${P.fort} · 英雄甲 ×${P.hero}`,
  ]);
});

test('every order kind has its own name', () => {
  expect(new Set(Object.values(ORDER_NAME)).size).toBe(Object.keys(ORDER_NAME).length);
});

test('item tips come from the item table', () => {
  expect(itemTip(IDEF.sword)).toBe(`攻击 +${IDEF.sword.dmg}（穿在武器栏）`);
  expect(itemTip(IDEF.gloves)).toContain(`攻速 +${Math.round((1 / (IDEF.gloves.rate ?? 1) - 1) * 100)}%`);
  expect(itemTip(IDEF.potion)).toContain(`恢复 ${IDEF.potion.heal} 生命`);
});

test('the mercenaries say where they come from, what sets them apart and use their own command card', () => {
  const guard = trainTip(UDEF['hammer-guard']);
  expect(guard).toContain('矮人雇佣兵营');
  expect(guard).toContain(`吸引 ${UDEF['hammer-guard'].taunt} 米内`);
  expect(guard).toContain('重甲');
  const gunner = trainTip(UDEF['dwarf-gunner']);
  expect(gunner).toContain('15% 几率造成 ×2 暴击');
  expect(gunner).toContain('穿刺攻击');
  expect(trainTip(UDEF.sniper)).toContain('暴击');
  const keys = HIRES.map((_, i) => trainKey(i));
  const shifted = ['Y', 'G', 'Z', 'X', 'C', 'Q', 'W', 'E', 'R', 'D', 'A', 'V', 'B', 'N', 'F', 'T', 'U'].map(
    (k) => `Shift+${k}`,
  );
  expect(keys).toEqual(['Z', 'X', 'G', 'Y', ...shifted]);
  expect(BDEF.mercenaryCamp.trains).toEqual(HIRES);
});
