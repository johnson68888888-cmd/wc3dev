// What the pointer rests on, each frame: the mouse cursor that says so (cursor.ts) and the body that wears the ring.
import { V3 } from '@wc3dev/procgeo';
import { place } from '../buildings/place.ts';
import { SKILL } from '../data/skills.ts';
import { castCheck } from '../heroes/hero-skills.ts';
import { selHeroAny } from '../hud/hero-actions.ts';
import { dragging } from '../hud/inv-drag.ts';
import { aim, SESSION } from '../hud/state.ts';
import { groundAt, input, pointerOnWorld } from '../render/camera.ts';
import { HUMAN, isEnemy } from '../sim/faction.ts';
import { Z } from '../zombies/zombies.ts';
import { bodyAt } from './body-pick.ts';
import { buildingAt } from './building-pick.ts';
import { type CursorHit, type CursorMode, type CursorState, cursorApply, cursorFor } from './cursor.ts';
import { dropAt } from './picking.ts';
import { POINTED } from './pointed.ts';
import { sel } from './selection.ts';

const _ta = new V3();
function cursorHit(x: number, y: number): CursorHit {
  const { s, row } = bodyAt(x, y);
  POINTED.s = s;
  POINTED.id = row < 0 ? -1 : Z.id[row];
  if (s) return 'own';
  if (row >= 0) return sel.units.size > 0 ? 'enemy' : 'none';
  if (dropAt(x, y) >= 0 && selHeroAny()) return 'drop';
  const b = buildingAt(x, y);
  if (!b) return 'none';
  if (isEnemy(HUMAN, b.f)) return sel.units.size ? 'enemy' : 'none';
  return 'own';
}
function cursorMode(x: number, y: number): CursorMode {
  if (place.key) return place.ok ? 'place' : 'placeBlocked';
  const a = aim.value;
  if (!a) return 'normal';
  return a in SKILL && groundAt(x, y, _ta) && castCheck(a, _ta.x, _ta.z) ? 'aimBlocked' : 'aim';
}
const cursorMoved = { x: -1, y: -1, frame: 0 };
const CURSOR_REFRESH_FRAMES = 8;
/** Per frame: the mouse cursor for what is under the pointer and the input mode (cursor.ts). A
 *  locked pointer is drawn as #vcursor, so a HUD panel under it counts as no hit. The hit search runs when the pointer
 *  moved, else every few frames (zombies walk, the selection changes). */
export function cursorUpdate(): void {
  const p = input.pointer;
  const c = cursorMoved;
  c.frame++;
  if (p.x === c.x && p.y === c.y && c.frame % CURSOR_REFRESH_FRAMES) return;
  c.x = p.x;
  c.y = p.y;
  let s: CursorState = 'default';
  POINTED.s = null;
  POINTED.id = -1;
  if (SESSION.started && p.inside && !dragging() && (!input.locked || pointerOnWorld())) {
    const mode = cursorMode(p.x, p.y);
    s = cursorFor(mode === 'normal' ? cursorHit(p.x, p.y) : 'none', mode);
  }
  cursorApply(s);
}
