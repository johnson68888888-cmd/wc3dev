// Zombie type numbers: hp, speed, damage, attack period, size. Balance changes go here.

export interface ZombieType {
  name: string;
  hp: number;
  /** m/s */
  spd: number;
  dmg: number;
  bdmg: number;
  atk: number;
  /** body radius, m */
  rad: number;
  /** m per walk cycle (animation) */
  stride: number;
  /** random scale range */
  sc: readonly [number, number];
}
/** Zombie types by index: 0 walker, 1 runner, 2 fat, 3 boss. hp / dmg per hit, bdmg vs buildings, atk = attack period s. */
export const ZT = [
  { name: '行尸', hp: 40, spd: 1.7, dmg: 8, bdmg: 8, atk: 1.3, rad: 0.34, stride: 1.7, sc: [1.02, 1.26] },
  { name: '疾尸', hp: 25, spd: 4.6, dmg: 5, bdmg: 5, atk: 0.8, rad: 0.32, stride: 2.7, sc: [0.98, 1.12] },
  { name: '胖尸', hp: 320, spd: 1.2, dmg: 45, bdmg: 45, atk: 2.0, rad: 0.78, stride: 1.7, sc: [1.05, 1.22] },
  { name: '尸王', hp: 8000, spd: 1.6, dmg: 150, bdmg: 240, atk: 2.4, rad: 1.6, stride: 2.6, sc: [1, 1] },
] as const satisfies readonly ZombieType[];
