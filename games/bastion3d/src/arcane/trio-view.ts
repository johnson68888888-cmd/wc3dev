// Who she was, on screen: both float behind the empress and to either side, half there. Each makes her own ordinary
// move whenever her turn to follow comes.
import * as T from 'three/webgpu';
import { type LordId, mageClip } from '../data/arcane.ts';
import type { Loom } from './loom.ts';
import type { Mage } from './mage.ts';
import { MageBody } from './mage-view.ts';
import { easedTo, HUES, partWay, starburst } from './spells.ts';
import { phantomAt, TRIOS } from './trio.ts';

interface Shape {
  readonly body: MageBody;
  readonly side: 1 | -1;
  at?: readonly number[];
}
const COMES = 0.45;
const LEAVES = 0.5;
export class Phantoms {
  readonly group = new T.Group();
  private readonly shapes: Shape[];

  constructor() {
    const make = (id: LordId, side: 1 | -1): Shape => ({ body: new MageBody(id, true), side });
    this.shapes = [make('F1', 1), make('S03A', -1)];
    for (const { body } of this.shapes) this.group.add(body.root);
  }
  frame(l: Loom, bodies: ReadonlyMap<Mage, MageBody>, now: number, dt: number): void {
    const found = [...bodies.keys()].find((m) => {
      const t = TRIOS.get(m.who);
      return t && m.id === 'S07' && !m.down && now < t.until + LEAVES;
    });
    for (const s of this.shapes)
      if (found) this.show(l, s, found, now, dt);
      else {
        s.body.root.visible = false;
        s.at = undefined;
      }
  }
  private show(l: Loom, s: Shape, m: Mage, now: number, dt: number): void {
    const trio = TRIOS.get(m.who);
    if (!trio) return;
    const { body, side } = s;
    const here = easedTo(now, trio.from, trio.from + COMES) * (1 - easedTo(now, trio.until, trio.until + LEAVES));
    const place = phantomAt(m, side);
    place[1] += 0.22 * Math.sin(now * 1.5 + side);
    // out of her at first, and always a little late behind her
    const was = s.at ?? m.spot(-0.4, 0.4, 0);
    s.at = partWay(was, place, 1 - Math.exp(-dt * 6));
    const { root } = body;
    root.visible = here > 0.02;
    root.position.set(s.at[0], s.at[1], s.at[2]);
    root.rotation.y = m.yaw - Math.PI / 2;
    root.scale.setScalar(Math.max(0.02, 0.4 + 0.6 * here));
    const hit = mageClip(body.id, 'Attack').hits?.[0] ?? 0.4;
    const { seconds } = mageClip(body.id, 'Attack');
    const beat = trio.beats.map((b) => now - b[side > 0 ? 0 : 1] + hit).find((t) => t >= 0 && t < seconds);
    body.play(beat === undefined ? 'Idle' : 'Attack', beat ?? now, dt);
    body.power.value = 0.7 + (beat === undefined ? 0 : 1.6 * Math.exp(-Math.abs(beat - hit) * 5));
    root.updateMatrixWorld(true);
    const heart = [s.at[0], s.at[1] + 2.4, s.at[2]];
    if (now > trio.until)
      starburst(l, heart, 30, 6, 0.5, side > 0 ? HUES.arcane : HUES.ink, now - trio.until, m.who, 0.6, 1);
    // light runs down off them where they have no ground to stand on
    for (let k = 0; k < 14; k++) {
      const v = (now * 0.7 + k / 14) % 1;
      const turn = k * 2.4 + now;
      l.glint(
        [s.at[0] + Math.cos(turn) * 0.7 * (1 - v), s.at[1] + 0.5 - 1.5 * v, s.at[2] + Math.sin(turn) * 0.7 * (1 - v)],
        0.4,
        side > 0 ? HUES.arcane : HUES.ink,
        1.3 * here * Math.sin(Math.PI * v),
      );
    }
  }
}
