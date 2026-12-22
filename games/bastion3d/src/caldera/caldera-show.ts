// The mountain lord's fire on one clock, shared by the wild guardian, the recruit and the lab. The ground is stepped
// through time; a jump in time or place starts it afresh and replays the running cast, so scrubbing stays exact.
import * as T from 'three/webgpu';
import { BOLIDE, CAST_TIME, FLAME_AURA, landing, MOUNTAIN_LORD, RIFT, type Spell, TARGETS } from '../data/caldera.ts';
import { BEAT, hushAt, stillness } from '../data/caldera-beat.ts';
import { scene } from '../render/render.ts';
import { CalderaBody, draught } from './caldera-body.ts';
import { CalderaFire } from './caldera-fire.ts';
import { burnCast } from './caldera-marks.ts';
import { drawCast } from './caldera-spells.ts';
import { coreHeat } from './canyon-surface.ts';

export interface BurnTargets {
  update(host: T.Group, t: number, fire: CalderaFire): void;
}

/** A longer gap (s) or a longer step (m) than these is a cut, not motion. */
const CUT = { time: 0.5, step: 3 };
const TICK = 1 / 30;
const S = MOUNTAIN_LORD.sc;

export class CalderaShow {
  readonly fire = new CalderaFire();
  private readonly body = new CalderaBody();
  private readonly last = new T.Vector3(Number.NaN);
  private clock = Number.NaN;
  private spell?: Spell;
  private root?: T.Group;
  private drawn = false;

  constructor(drill = false) {
    if (drill) this.fire.group.add(this.body.heart, this.body.ground);
    this.fire.group.visible = false;
    scene.add(this.fire.group);
  }

  detach(): void {
    this.root = undefined;
    this.fire.group.visible = false;
    this.clock = Number.NaN;
    coreHeat.value = 1.65;
  }

  attach(root: T.Group, spell?: Spell): void {
    this.body.attach(root);
    this.root = root;
    this.spell = spell;
  }

  update(phase: number, duration: number, t: number, guests?: BurnTargets): void {
    const { root, fire, spell } = this;
    if (!root) return;
    this.drawn = fire.group.visible = true;
    const { position, rotation } = root;
    const cast = spell ? phase * duration : 0;
    const still = t - stillness(spell, cast);
    fire.begin(position, rotation.y, still, hushAt(spell, cast));
    this.age(t, cast);
    fire.scorch.place(position.x, position.z, rotation.y, spell ? 0.7 : 1);
    this.body.draw(fire, still, draught(spell, phase), spell);
    drawCast(fire, spell, phase);
    if (spell) this.flash(spell, phase, duration);
    guests?.update(root, t, fire);
    fire.groundFire(still);
    fire.end();
    this.body.lend();
  }

  /** Once a frame before the lord is drawn: where he no longer is, his fires burn out on their own. */
  rest(t: number): void {
    const { fire } = this;
    if (this.drawn || !fire.group.visible) {
      this.drawn = false;
      return;
    }
    const dt = t - this.clock;
    this.clock = t;
    if (dt < 0 || dt > CUT.time || !fire.field.alive) {
      fire.group.visible = false;
      return;
    }
    fire.begin(this.last, fire.yaw, t);
    fire.field.cool(dt);
    fire.scorch.place(this.last.x, this.last.z, fire.yaw, 0);
    drawCast(fire, undefined, 0);
    fire.groundFire(t);
    fire.end();
  }

  /** Brings the ground to time `t`, `cast` seconds into the running spell. */
  private age(t: number, cast: number): void {
    const { last, fire } = this;
    const at = (this.root as T.Group).position;
    const dt = t - this.clock;
    const cut = !(dt >= 0 && dt <= CUT.time && Math.hypot(at.x - last.x, at.z - last.z) < CUT.step);
    this.clock = t;
    last.copy(at);
    if (cut) {
      fire.field.clear();
      fire.field.centre(at.x, at.z);
      this.kindle(1);
      for (let s = TICK; s < cast; s += TICK) this.burn(s - TICK, s, TICK);
      this.body.tread(fire, 1);
      fire.field.cool(0);
    } else if (dt > 0) {
      fire.field.centre(at.x, at.z);
      this.burn(Math.max(0, cast - dt), cast, dt);
      this.body.tread(fire, 1 - Math.exp(-dt * 14));
    }
  }

  private burn(from: number, to: number, dt: number): void {
    this.fire.field.cool(dt);
    this.kindle(1 - Math.exp(-dt * 5));
    if (this.spell && to > 0) burnCast(this.fire, this.spell, from, to);
  }

  /** Ground within the aura catches over a fifth of a second: smouldering inside, in flames towards the edge. */
  private kindle(gain: number): void {
    const { x, z } = this.last;
    const r = FLAME_AURA.radius;
    const { field } = this.fire;
    const calm = this.spell ? 0.75 : 1;
    field.ring(x, z, 0, r - 2.1, 0.44 * calm, 0, gain);
    field.ring(x, z, r - 2.2, r - 1.1, 0.66 * calm, 0, gain);
    field.ring(x, z, r - 1.2, r - 0.05, 0.92 * calm, 0, gain);
  }

  /** The second light leaves his feet for the strike. */
  private flash(spell: Spell, phase: number, duration: number): void {
    if (spell === 'Fissure') {
      const t = (phase - RIFT.start) / RIFT.travel;
      if (t > 0)
        this.throwLight(RIFT.x, RIFT.z + RIFT.length * Math.min(1, t), 90 * Math.max(0, 1 - Math.abs(t - 0.5)));
    } else if (spell === 'Eruption') {
      const t = phase * duration - BEAT.burst;
      if (t > 0) this.throwLight(0, 0.5, 260 * Math.exp(-t * 3.2));
    } else
      for (let i = 0; i < TARGETS.length; i++) {
        const since = (phase - landing(i)) * duration;
        const near = since < 0 ? 1 + since / (BOLIDE.fall * CAST_TIME.Barrage * 0.4) : Math.exp(-since * 5);
        this.throwLight(TARGETS[i].x, TARGETS[i].z, 110 * near);
      }
  }

  private throwLight(x: number, z: number, power: number): void {
    const { ground } = this.body;
    if (power < ground.intensity) return;
    const p = this.fire.at(x * S, z * S);
    ground.position.set(p.x, p.y + 1.5, p.z);
    ground.intensity = power;
  }
}
