// The sixteen machine buildings of the sky forge: their part of the forge's rules row (sky.mjs) and their own rows in
// the building table, both taken from the web game.
import { FORGE_SIZE } from '../../../games/bastion3d/src/data/sky-units.ts';
import { mechParts } from './mech-parts.mjs';

const HELP = {
  P01: '供电 20，机械设施都要用电',
  P02: '供电 60，占地省、电价低',
  P03: '修理周围的机械单位和设施',
  P04: '让周围的机械塔短时间加速，限两座',
  P05: '电击靠近的敌人，两座之间连成电网',
  P06: '护罩替建筑和部队挡伤害，限两座',
  T01: '速射炮弹，小范围溅射',
  T02: '预转后持续扫射单个目标',
  T03: '一发贯穿整列敌人',
  T04: '分叉雷击并击晕',
  T05: '三道闪电，各跳五个目标',
  T06: '三环加速，一线贯穿',
  T07: '四枚火箭追踪不同目标',
  T08: '左右齐射十六枚，覆盖一片',
  T09: '升空后俯冲，重爆一大片',
  T10: '主炮犁开大地，限建一座',
};
const own = (key) => `core:${key}`;
const field = (p) => p.map((v) => +(v * FORGE_SIZE).toFixed(4));

/** `index`: number of a sound in the forge's list. `mends`: the machines on legs and wings. */
export function yard(grid, war, noise, index, mends) {
  const works = Object.entries(grid.MECH_TABLE).map(([key, { mech }]) => {
    const { id, power, tier } = mech;
    const gun = war.TOWER[id];
    const { hinge, mouths } = war.MOUTH[id] ?? { hinge: [0, 0, 0], mouths: [] };
    return {
      ...{ site: own(key), id, power, tier },
      ...{ cycle: gun?.cycle ?? 0, fire: gun?.fire ?? [], turn: gun?.turn ?? 0, speed: gun?.speed ?? 0 },
      ...{ hinge: field(hinge), mouths: mouths.map(field), parts: mechParts(id) },
      sound: (noise.SKY_MOVES[id]?.fire ?? []).map(([t, s]) => [t, index(s)]),
    };
  });
  return {
    ...{ shrine: grid.SHRINE_POWER, cut: grid.CUT_FOR, size: FORGE_SIZE },
    ...{ mender: grid.MENDER, overload: grid.OVERLOAD, shock: grid.SHOCK, ward: grid.WARD },
    ...{ storm: war.STORM_GUN, chain: war.CHAIN, salvo: war.SALVO, siege: war.SIEGE, doom: war.DOOM },
    works,
    mends,
  };
}
/** The building table with the sixteen at its end. */
export function withYard(rows, grid) {
  const table = Object.entries(grid.MECH_TABLE);
  const pattern = JSON.parse(rows.find((l) => l.includes('"key":"core:lordAltar"')));
  const kept = rows.filter((l) => !table.some(([k]) => l.includes(`"key":"core:${k}"`)));
  const next = table.map(([key, s], i) => {
    const model = `mech-${s.mech.id}`;
    return JSON.stringify({
      ...pattern,
      ...{ name: s.name, hp: s.hp, armor: s.armor, damage: s.dmg ?? 0, attack: own(s.atkType ?? 'magic') },
      ...{ rate: s.rate ?? 1, range: s.range ?? 0, splash: s.splash ?? 0, gold: s.gold, wood: s.wood, seconds: s.bt },
      ...{ key: own(key), model, art: model, zone: s.terr, train: [], sight: s.sight, light: false, flammable: 0 },
      ...{ note: s.note, width: s.w, depth: s.depth ?? s.w, height: s.h, menu: 26 + i, help: HELP[s.mech.id] },
      ...{ icon: ['mech', 4, 4, i], cap: s.mech.cap ?? 0 },
    });
  });
  return [...kept, ...next];
}
