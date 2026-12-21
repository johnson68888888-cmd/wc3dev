// Barracks healer and consecration parameters.
import { t } from '../i18n/t.ts';

export const isHealer = (key: string): boolean => key === 'priest' || key === 'ivory-priestess';
export const PRIEST = {
  name: t`战地牧师`,
  requires: ['altar'],
  atkType: 'magic',
  armorType: 'light',
  gold: 90,
  wood: 30,
  pop: 2,
  hp: 160,
  range: 10,
  sight: 16,
  dmg: 8,
  rate: 1.8,
  spd: 3.4,
  bt: 10,
  tint: [1, 1, 1],
  sc: 1.15,
  armor: 0,
} as const;
export const MINISTRY = { radius: 8, interval: 2, amount: 25, heroFactor: 0.5, thinkTicks: 10 } as const;
