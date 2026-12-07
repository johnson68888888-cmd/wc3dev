// Descriptions carry the current table numbers: weapon, population, income, sawmill and house rules, hotkeys, stats.
import { expect, test } from 'vitest';
import { BDEF, BLD_RULES } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { UDEF } from '../data/units.ts';
import { ZT } from '../data/zombies.ts';
import { buildingInfo, ORDER_NAME, soldierRows, zombieRows } from './describe.ts';
import { trainKey } from './hotkeys.ts';

test('building and soldier texts are built from the data tables', () => {
  const house = buildingInfo(BDEF.house);
  expect(house).toContain(`+${BDEF.house.pop} 人口`);
  expect(house).toContain(`每 ${ECO_TICK} 秒 +${BDEF.house.ig} 金`);
  expect(house).toContain(`涌出 ${BLD_RULES.houseZombies} 只`);
  expect(buildingInfo(BDEF.saw)).toContain(`${BLD_RULES.sawReach} 米内`);
  expect(buildingInfo(BDEF.tower)).toContain(`射程 ${BDEF.tower.range}，伤害 ${BDEF.tower.dmg}`);
  expect(buildingInfo(BDEF.ballista)).toContain(`溅射 ${BDEF.ballista.splash} 米`);
  for (const u of Object.values(UDEF)) {
    expect(trainKey(u.key)).not.toBe('');
    expect(buildingInfo(BDEF.barracks)).toContain(`${u.name}（${trainKey(u.key)}）`);
    expect(Object.fromEntries(soldierRows(u, 3, 'hold'))).toMatchObject({
      攻击: u.dmg,
      射程: u.range,
      攻速: `${u.rate} 秒`,
      击杀: 3,
      状态: ORDER_NAME.hold,
    });
  }
  expect(buildingInfo(BDEF.wall)).toBe(BDEF.wall.note);
});

test('zombie stats: attack on buildings shows only when it differs; dormant zombies sleep', () => {
  for (const t of ZT) {
    const rows = Object.fromEntries(zombieRows(t, true));
    expect(rows).toMatchObject({ 攻速: `${t.atk} 秒`, 移速: t.spd, 状态: '沉睡' });
    expect(String(rows.攻击).includes('建筑')).toBe(t.dmg !== t.bdmg);
  }
  expect(Object.fromEntries(zombieRows(ZT[0], false)).状态).toBe('进攻');
});

test('every order kind has its own name', () => {
  expect(new Set(Object.values(ORDER_NAME)).size).toBe(Object.keys(ORDER_NAME).length);
});
