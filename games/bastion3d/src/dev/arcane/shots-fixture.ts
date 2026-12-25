// The lab page's tabs: where the camera stands for each, the fights they offer and what one can practise.
import { KIN } from '../../data/arcane.ts';
import { ARCANE_ZONES } from '../../data/arcane-lab.ts';
import '../model-lab.css';
import type { MageDrill } from '../../arcane/mage-kit.ts';
import { isLord, type MageId } from '../../data/arcane.ts';
import type { ArcaneZone } from '../../data/arcane-lab.ts';
import { PLINTH } from '../sky/field-fixture.ts';
import type { CourtTrial } from './trial-fixture.ts';

export type Tab = 'all' | ArcaneZone;
export const TABS: Record<Tab, string> = { all: '全景', ...ARCANE_ZONES };
/** x, z, height looked at, distance, turn, pitch. */
export type LabShot = readonly [number, number, number, number, number, number];
export const ROWS: Record<Tab, LabShot> = {
  all: [0, -38, 7, 98, 0, 0.4],
  lord: [0, -41, 3, 24, 0, 0.16],
  elite: [0, -26, 2, 30, 0, 0.2],
  rank: [0, -14, 1.2, 21, 0, 0.22],
  hall: [-9, -62, 8, 118, 0, 0.3],
  spire: [-8, -30, 4, 112, 0, 0.42],
  relic: [-2, -4, 1.6, 33, 0, 0.16],
};
const STAGE: LabShot = [PLINTH.x + 10, PLINTH.z, 2.5, 40, 0.35, 0.42];
export interface Battle {
  readonly name: string;
  readonly view: LabShot;
  readonly run: (t: CourtTrial) => void;
}
export const BATTLES: Partial<Record<Tab, readonly Battle[]>> = {
  all: [
    { name: '全阵营会战', view: [0, 8, 3, 60, 0.2, 0.5], run: (t) => t.war() },
    { name: '野外王庭', view: [0, 8, 3, 58, 0.3, 0.5], run: (t) => t.wild() },
  ],
  lord: [
    { name: '完整首领战', view: STAGE, run: (t) => t.lordFight(false) },
    { name: '首领来袭', view: STAGE, run: (t) => t.lordFight(true) },
  ],
  spire: [{ name: '元素接力', view: [PLINTH.x + 6, PLINTH.z, 4, 58, 0.35, 0.5], run: (t) => t.relayDrill() }],
};
export const PLAIN_DRILLS: Partial<Record<MageDrill, string>> = {
  free: '自由作战',
  idle: '待机',
  walk: '移动',
  hurt: '受击',
  fall: '死亡',
  turn: '变身',
};
/** The two that turn into another cannot fall. */
export const offered = (id: MageId, drill: MageDrill): boolean =>
  drill === 'turn' ? isLord(id) && id !== 'S07' : drill !== 'fall' || !isLord(id) || id === 'S07';
export const aimless = (id: MageId, drill: MageDrill): boolean =>
  id === 'U06' || ['idle', 'walk', 'hurt', 'fall', 'turn'].includes(drill);
/** Those who strike with room for it; one who only stands, walks or turns close by, from the front. */
export function portrait(id: MageId, drill: MageDrill): LabShot {
  const { x, z } = PLINTH;
  const { high, tall } = KIN[id];
  if (id !== 'U06' && aimless(id, drill))
    return drill === 'turn' ? [x, z, 4, 27, 0.8, 0.2] : [x, z, tall * 0.5, 5 + tall * 1.75, 0.8, 0.14];
  return isLord(id) ? [x + 7, z, high, 36, 0.4, 0.32] : [x + 5, z, high, 13 + tall * 2.6, 0.42, 0.3];
}
