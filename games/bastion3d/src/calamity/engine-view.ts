// The runaway god-body on screen: his heart's beat runs through his skin; short blue flames at the root of the steel
// wing, embers and molten drops from the bone, and a thin trail behind each eye as he moves.
import * as T from 'three/webgpu';
import { GRIP, HEARTBEATS, passAt } from '../data/calamity-engine.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import type { Brood } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { unit } from './crags.ts';
import type { EngineGod } from './engine.ts';
import { godDials, godSkin } from './god-skin.ts';
import { floorY } from './lens.ts';

const COLD: Tint = [0.22, 0.6, 1];
/** The same cold, dimmer: many jets lie over each other. */
const FLAME: Tint = [0.06, 0.2, 0.42];
export const HOT: Tint = [1, 0.3, 0.05];
/** Seconds of the great move at which his heart strikes, and of the entrance. */
const STROKES: Readonly<Record<string, readonly number[]>> = {
  Beats: [0.66, 1.3, 2.02, 2.62],
  Birth: [0.5, 1.72, 3.42, 4.14, 5.45, 6.08],
};
/** From when to when the wing blows, by clip, and how hard. */
const JETS: Readonly<Record<string, readonly (readonly [number, number, number])[]>> = {
  Birth: [
    [1.72, 2.5, 1.5],
    [3.9, 4.16, 1.6],
  ],
};
const STEPS = 7;
export class EngineBody {
  readonly dials = godDials();
  readonly body = new CalamityBody('R01', (src) => godSkin(src, this.dials));
  private pulse = 0;
  private felt = 0;
  private readonly wing = new T.Vector3();
  private readonly blade = new T.Vector3();
  private readonly trails = [0, 1].map(() => Array.from({ length: STEPS }, () => new T.Vector3()));

  show(m: EngineGod, dt: number, a: number, lag: number): void {
    if (!this.body.show(m, dt, a, lag)) return;
    if (!m.down && m.clip !== 'Birth') this.body.mark(m, [0], 3.6);
    this.beat(m, Math.max(0, m.t - lag), dt);
    this.see(dt);
  }
  /** Two strokes and a rest, faster the less life and the tighter the grip; the great move strikes by its own clock. */
  private beat(m: EngineGod, t: number, dt: number): void {
    const { beat, rage, lit, hot } = this.dials;
    const worn = 1 - m.hp / m.nature.hp;
    const tight = m.grip / GRIP.full;
    rage.value += (unit(0.2 + 0.4 * worn + 0.4 * tight) - rage.value) * (1 - Math.exp(-dt * 5));
    this.pulse += dt * (0.75 + 0.7 * worn + 0.7 * tight);
    const u = this.pulse % 1;
    const strokes = STROKES[m.clip];
    let now = 0.7 * Math.exp(-u * 9) + (u > 0.24 ? 0.45 * Math.exp(-(u - 0.24) * 9) : 0);
    if (strokes) {
      const last = strokes.findLast((s) => s <= t);
      now = last === undefined ? 0.1 : 1.5 * Math.exp(-(t - last) * 5);
      // before the shot it draws everything in
      if (m.clip === 'Beats' && t < 2.02) now += 0.9 * unit((t - 1.45) / 0.55) ** 3;
    }
    beat.value += (now - beat.value) * (1 - Math.exp(-dt * 30));
    lit.value = m.down ? Math.exp(-Math.max(0, t - 1.2) * 0.9) : 1;
    const glows =
      m.clip === 'Overload' && t > 0.56 ? Math.exp(-Math.abs(t - 1.3) * 2.2) : m.clip === 'Birth' ? birthHeat(t) : 0;
    hot.value += (glows - hot.value) * (1 - Math.exp(-dt * 12));
    this.felt = now;
  }
  /** Where the eyes have been: the trail is there only while the head moves. */
  private see(dt: number): void {
    const head = this.body.root.getObjectByName('Head');
    if (!head) return;
    for (const [i, trail] of this.trails.entries()) {
      // the eyes in the frame of the head's joint, metres of the model
      const eye = this.wing.set(0.85, 0.35, i ? -0.35 : 0.18).applyMatrix4(head.matrixWorld);
      let to = eye.clone();
      for (const p of trail) {
        if (p.distanceTo(to) > 9) p.copy(to);
        p.lerp(to, 1 - Math.exp(-dt * 26));
        to = p;
      }
    }
  }
  breathe(s: Brood, m: EngineGod, now: number): void {
    if (m.buried || !this.body.root.visible) return;
    this.jets(s, m, now);
    if (m.down) return;
    this.drips(s, m, now);
    // each piece reaches over the next, so the trail has no gaps
    for (const [i, trail] of this.trails.entries())
      for (let k = 0; k + 3 < STEPS; k++) {
        const [a, b] = [trail[k], trail[k + 3]];
        if (a.distanceToSquared(b) > 0.02)
          s.iron.streak([b.x, b.y, b.z], [a.x, a.y, a.z], 0.2 * (1 - k / STEPS), i ? HOT : COLD, i);
      }
    if (m.clip === 'Beats' && m.t > 1.35 && m.t < HEARTBEATS.flight + 1.66)
      this.gather(s, now, unit((m.t - 1.35) / 0.6));
  }
  /** Sparks drawn into the heart in the silent half beat. */
  private gather(s: Brood, now: number, u: number): void {
    const p = this.body.bone('Heart').clone();
    for (let i = 0; i < 26; i++) {
      const v = (now * (1.6 + dice(i, 1)) + dice(i, 2)) % 1;
      const r = 5.5 * (1 - v) ** 1.5;
      const [turn, up] = [dice(i, 3) * 6.28, dice(i, 4) - 0.5];
      s.air.fire.spark(p.x + Math.sin(turn) * r, p.y + up * r * 1.6, p.z + Math.cos(turn) * r, 0.22, u * v, 1);
    }
  }
  /** The wing blows backwards from its root: a short blue flame as a rule, a roaring one when it drives him. */
  private jets(s: Brood, m: EngineGod, now: number): void {
    const root = this.wing.copy(this.body.bone('WRh'));
    const chest = this.blade.copy(this.body.bone('Chest'));
    const drive = JETS[m.clip]?.find(([a, b]) => m.t > a && m.t < b)?.[2] ?? 0;
    const power = m.clip === 'Ram' && passAt(m.t) >= 0 ? 1.7 : m.down ? 0 : drive || 0.16 + 0.12 * this.felt;
    if (power <= 0) return;
    const [bx, bz] = [-Math.sin(m.yaw), -Math.cos(m.yaw)];
    const up = m.clip === 'Birth' && m.t < 3 ? -1 : -0.15;
    const long = 4.4 * power + 0.6;
    const n = Math.hypot(bx, up, bz);
    for (let i = 0; i < (power > 0.5 ? 7 : 2); i++) {
      const v = 0.5 * dice(i, Math.floor(now * 24)) + 0.75;
      const [x, y, z] = [
        root.x + (chest.x - root.x) * 0.15 * i,
        root.y - 0.25 * i,
        root.z + (chest.z - root.z) * 0.15 * i,
      ];
      s.air.jet(x, y, z, bx / n, up / n, bz / n, long * v, 0.7 + power * 1.3, FLAME, i * 13, 0.3);
    }
  }
  /** Molten drops off the bone hand and wing; they smoke where they fall. */
  private drips(s: Brood, m: EngineGod, now: number): void {
    const wild = 1 + 2 * this.dials.rage.value;
    for (const [i, name] of ['HandL', 'WLb', 'ForeL', 'WLc'].entries()) {
      const p = this.body.bone(name);
      const [x, y, z] = [p.x, p.y, p.z];
      const every = 1.7 / wild;
      const u = ((now + i * 0.43) % every) / 0.8;
      const j = Math.floor((now + i * 0.43) / every) * 7 + i;
      const fell = 9 * u * u;
      const floor = floorY(x, z);
      if (u < 1 && y - fell > floor)
        s.corona.gob(x + dice(j, 1) - 0.5, y - fell, z + dice(j, 2) - 0.5, 0, -14 * u, 0, 0.2 + 0.16 * dice(j, 3), 0.8);
      else if (u < 1.9 && m.clip === 'Idle')
        s.air.fire.smoke(x, floor + 0.4 + u * 0.8, z, 0.7, j, 0.35 + 0.33 * (u - 0.8));
    }
  }
}
/** He comes out of the melt red hot, and goes on cooling till he stands. */
const birthHeat = (t: number): number => (t < 1.72 ? 0.95 : 0.95 * Math.exp(-(t - 1.72) * 0.55));
