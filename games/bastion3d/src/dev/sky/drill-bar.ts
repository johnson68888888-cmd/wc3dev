// The buttons under one machine: what it practises. The emperor has his own moves on them.
import { isForm, MOVES } from '../../data/sky-boss.ts';
import type { SkyId } from '../../data/sky-lab.ts';
import { isUnit } from '../../data/sky-units.ts';
import type { SkyDrill } from '../../sky/drills.ts';
import { button } from '../lab-compare.ts';

const NAMES: Record<SkyDrill, string> = {
  free: '自由作战',
  idle: '待机',
  walk: '移动',
  blow: '普攻',
  skill: '技能',
  move1: '',
  move2: '',
  move3: '',
  move4: '',
  hurt: '受击',
  fall: '死亡',
  wake: '苏醒',
  turn: '变身',
};
/** Drills that need somebody to strike at. */
const AIMED: readonly SkyDrill[] = ['free', 'blow', 'skill', 'move1', 'move2', 'move3', 'move4'];

export class DrillBar {
  readonly root = document.createElement('div');
  drill: SkyDrill = 'free';
  private readonly buttons = new Map<SkyDrill, HTMLButtonElement>();

  constructor(pick: () => void) {
    for (const [key, name] of Object.entries(NAMES) as [SkyDrill, string][])
      this.buttons.set(
        key,
        button(this.root, name, () => {
          this.drill = key;
          pick();
        }),
      );
  }
  /** Name and note of a drill for `id`; nothing when it has no such thing. */
  private label(id: SkyId, drill: SkyDrill): readonly [string, string] | undefined {
    const form = isForm(id) ? id : undefined;
    if (drill.startsWith('move')) {
      const m = form && MOVES[form][Number(drill.slice(4)) - 1];
      return m ? [m.name, m.note] : undefined;
    }
    if ((drill === 'skill' && form) || ((drill === 'wake' || drill === 'turn') && id !== 'J2')) return undefined;
    return [NAMES[drill], ''];
  }
  /** Shows what `id` can practise; true when it needs a target for it. */
  offer(id: SkyId | ''): boolean {
    this.root.hidden = !id || !isUnit(id);
    if (!id || this.root.hidden) return false;
    if (!this.label(id, this.drill)) this.drill = 'free';
    for (const [key, b] of this.buttons) {
      const name = this.label(id, key);
      b.hidden = !name;
      if (name) [b.textContent, b.title] = name;
      b.setAttribute('aria-pressed', String(key === this.drill));
    }
    return AIMED.includes(this.drill);
  }
}
