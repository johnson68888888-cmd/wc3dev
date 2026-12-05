// Descriptions carry the current table numbers: weapon, population, income, sawmill and house rules, hotkeys.
import { expect, test } from 'vitest';
import { BDEF, BLD_RULES } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { UDEF } from '../data/units.ts';
import { buildingInfo, unitInfo } from './describe.ts';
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
    expect(unitInfo(u)).toContain(`每 ${u.rate} 秒攻击一次`);
  }
  expect(buildingInfo(BDEF.wall)).toBe(BDEF.wall.note);
});
