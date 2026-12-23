// The emperor of the pale wings, a world boss in two forms: his great moves, in the order he uses them.
export type FormId = 'J2' | 'J3';
interface Move {
  /** Its clip. */
  readonly clip: string;
  readonly name: string;
  /** Metres of ground between him and his mark at which it still makes sense. */
  readonly near: number;
  readonly note: string;
}
export const MOVES = {
  J2: [
    { clip: 'Clap', name: '龙翼轰击', near: 9, note: '双翼后张到极限，向前猛合，月牙风墙把整片尸潮推飞' },
    { clip: 'Breath', name: '天穹龙息', near: 11, note: '仰首吸气，龙息从左扫到右，烧过的地面随后逐处炸开' },
    {
      clip: 'Cannon',
      name: '苍穹歼灭炮',
      near: 24,
      note: '双爪锚地，双翼合成炮轨，三道聚能环逐级锁定，胸口龙核贯穿全场',
    },
  ],
  J3: [
    { clip: 'Dive', name: '星陨突袭', near: 22, note: '冲上高空，群星聚向拳锋，随后化作流星砸穿地面' },
    { clip: 'Swords', name: '四翼裁决', near: 18, note: '四翼各掷一柄巨剑封住四角，双手一合，十字裁断' },
    { clip: 'Rend', name: '裂空龙息', near: 10, note: '一线龙息切开天空，裂口吸住敌人，再被双爪合拢引爆' },
    { clip: 'End', name: '天穹终焉', near: 13, note: '黑夜降临、时间停住，万物被压成一点，再一次放开' },
  ],
} as const satisfies Record<FormId, readonly Move[]>;
export const isForm = (id: string): id is FormId => id === 'J2' || id === 'J3';
/** Second of the first form's last clip at which the second begins to show through, by its own first clip's zero. */
export const SWAP = 2.7;
/** Share of his life at which the first form gives way. */
export const TURNS = 0.45;
/** Seconds of the last skill: the night opens, stops, closes, is a point, bursts. */
export const END = { night: 1.15, still: 2.5, press: 3.3, shut: 5, burst: 5.45, r: 15, high: 5.2 } as const;
/** The breath that opens the sky: its circle round him (m), its half width (radians), and its seconds. */
export const TEAR = { r: 10.5, half: 0.95, from: 1, to: 1.42, shut: 2.5 } as const;
/** The cannon's beam: when, how long, how far. */
export const CANNON = { at: 2.7, lasts: 1.4, long: 44 } as const;
