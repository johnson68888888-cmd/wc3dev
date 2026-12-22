// Review both neutral collections in world space, without enrolling preview-only actors in the match.
import * as T from 'three/webgpu';
import { CalderaShow } from '../caldera/caldera-show.ts';
import { pulseCanyon } from '../caldera/canyon-surface.ts';
import { CALDERA, isSpell, type Spell } from '../data/caldera.ts';
import { poseAt } from '../data/caldera-beat.ts';
import { LAP } from '../data/canyon-drill.ts';
import { CANYON_MODELS, CANYON_VIEW, STRIKE_PHASE } from '../data/canyon-lab.ts';
import type { Exhibit } from '../data/model-lab.ts';
import { THORNWOOD_MODELS, THORNWOOD_VIEW } from '../data/thornwood-lab.ts';
import { labCast } from '../data/thornwood-skills.ts';
import { camera, scene } from '../render/render.ts';
import { siteInk } from '../scenario/site-ink.ts';
import { CalderaDrill } from './caldera-drill.ts';
import { CalderaGuests } from './caldera-guests.ts';
import { Practice } from './canyon-hit.ts';
import { type Motion, skillOf } from './lab-motions.ts';
import { mount, pose, type Stand, swapStand, walk } from './lab-stands.ts';
import { castClock, castLap, WoodlandStage } from './woodland-stage.ts';

const routine = ['Fissure', 'Barrage', 'Eruption', 'Idle', 'Attack'] as const;
export class CanyonStage {
  readonly group = new T.Group();
  readonly practice = new Practice();
  private readonly woods = new WoodlandStage();
  private current?: Stand;
  private readonly spells = new CalderaShow(true);
  private readonly drill = new CalderaDrill();
  private readonly guests: CalderaGuests;
  private time = 0;
  private elapsed = 0;
  private cast = 0;
  private spell?: Spell;
  private overview = false;
  private distance = 0;
  motion: Motion = 'Attack';
  rate = 1;

  private readonly stands: Stand[];

  constructor(stands: Stand[]) {
    this.stands = stands;
    this.guests = new CalderaGuests(stands);
    this.group.add(this.guests.group, this.woods.fx.group);
    for (const s of stands) {
      this.group.add(s.root);
      if (s.label) this.group.add(s.label);
      pose(s, 'Idle');
    }
    this.group.visible = false;
    scene.add(this.group);
  }

  original = false;
  compare(original: boolean): void {
    if (this.original === original) return;
    this.original = original;
    for (const s of this.stands) {
      const target = this.practice.group.visible && this.practice.group.parent === s.root;
      swapStand(s, original);
      if (!s.root.visible || !('actor' in s.item)) continue;
      if (target) this.practice.rebind(s.root, s.item.actor);
      if (s.item.model === CALDERA) this.cue(s.root, this.overview ? routine[this.cast] : this.motion);
    }
    this.step(0);
  }

  get triangles(): number {
    if (this.current) return this.current.triangles;
    return this.stands.reduce((sum, s) => sum + (s.root.visible ? s.triangles : 0), 0);
  }

  focus(a: Exhibit): void {
    this.current = this.stands.find((s) => s.item === a);
    this.overview = a === CANYON_VIEW || a === THORNWOOD_VIEW;
    this.arrange(a === THORNWOOD_VIEW || !!this.current?.forest);
    this.group.visible = !!this.current || this.overview;
    if (this.rate === 0) this.rate = 1;
    const actor = this.current && 'actor' in this.current.item ? this.current.item.actor : undefined;
    const model = this.current?.item.model;
    const skill = skillOf(this.motion);
    const own = model === CALDERA ? skill < 0 : !!labCast(model, skill);
    const special = isSpell(this.motion) || this.motion === 'Aura' || skill >= 0;
    const base = !own && special ? 'Attack' : this.motion;
    this.play(!actor ? 'Idle' : actor.pacific && base !== 'Idle' ? 'Walk' : base);
  }

  private arrange(forest: boolean) {
    for (const s of this.stands) {
      const active = s.forest === forest;
      const gear = 'scenery' in s.item && s.item.equipment;
      const show = 'actor' in s.item ? this.overview : !gear;
      s.root.visible = active && (show || s === this.current);
      if (s.label) s.label.visible = active;
    }
  }

  private panorama() {
    this.cast = 0;
    for (const s of this.stands) {
      if (!s.root.visible || !('actor' in s.item)) continue;
      if (s.item.model === CALDERA) {
        pose(s, routine[0]);
        this.cue(s.root, routine[0]);
      } else if (s.item.model === 'crown-stag') {
        pose(s, 'Attack');
        this.practice.attach(s.root, s.item.actor, false, true);
      } else pose(s, 'Walk');
    }
  }

  private clearStage(): void {
    this.spells.detach();
    this.practice.group.visible = this.guests.group.visible = false;
    this.distance = this.elapsed = 0;
    for (const stand of this.stands) {
      if ('actor' in stand.item) {
        if (stand.root.visible && stand !== this.current) pose(stand, 'Idle');
        stand.root.visible = (this.overview && stand.root.visible) || stand === this.current;
      }
    }
  }
  play(motion: Motion): void {
    this.clearStage();
    if (this.overview) {
      this.panorama();
      this.step(0);
      return;
    }
    const s = this.current;
    if (!s || !('actor' in s.item)) return;
    this.motion = motion;
    pose(s, motion);
    if (motion === 'Aura')
      this.guests.prepare((key, mobile) => {
        const visitor = this.stands.find((t) => t.item.model === key);
        if (!visitor) return;
        visitor.root.visible = true;
        pose(visitor, mobile ? 'Walk' : 'Idle');
      });
    if (s.item.model === CALDERA) this.cue(s.root, motion);
    const flight = labCast(s.item.model, skillOf(motion))?.flight;
    if (motion === 'Spar' || motion === 'Attack' || flight) {
      this.practice.attach(s.root, s.item.actor, motion !== 'Attack', s.forest, flight);
      this.practice.update(0, 1);
    }
    this.step(0);
  }

  get fraction(): number {
    if (this.guests.group.visible) return this.elapsed / LAP.seconds;
    const s = this.current;
    if (!s?.action) return 0;
    const { duration } = s.action.getClip();
    if (this.spell) return (this.elapsed / duration) % 1;
    if (skillOf(this.motion) < 0) return s.action.time / duration;
    return (this.elapsed / castLap(s.item.model, duration)) % 1;
  }

  seek(fraction: number): void {
    const s = this.current;
    if (!s?.action || !('actor' in s.item)) return;
    const duration = s.action.getClip().duration;
    const t = Math.min(fraction, 0.99999);
    const casting = skillOf(this.motion) >= 0;
    this.elapsed = t * (this.motion === 'Aura' ? LAP.seconds : casting ? castLap(s.item.model, duration) : duration);
    if (this.motion === 'Walk') this.distance = t * s.item.scale * s.item.actor.stride;
    if (s.item.actor.shot && this.elapsed >= STRIKE_PHASE * duration) {
      s.mixer.setTime(STRIKE_PHASE * duration);
      this.practice.update(-1, duration);
      this.practice.update(STRIKE_PHASE, duration);
    }
    s.mixer.setTime(this.elapsed);
    this.step(0);
  }

  toggle(): void {
    if (this.current?.label) this.current.owned = !this.current.owned;
  }

  reset(): void {
    for (const s of this.stands) s.owned = false;
    this.time = 0;
    this.rate = 1;
    if (this.current?.item.model !== CALDERA) this.motion = 'Attack';
  }

  aim(): T.Vector3 | undefined {
    const s = this.current;
    if (!s || !('actor' in s.item)) return;
    if (this.motion === 'Aura') return s.root.localToWorld(look.set(0, 0, 0.115));
    if (isSpell(this.motion)) return s.root.localToWorld(look.set(0, 0, 0.52));
    if (this.motion === 'Cast3') return s.root.localToWorld(look.set(0, 0, 0.6));
    if (this.motion === 'Cast2') return s.root.localToWorld(look.set(0, 0, 0.08));
    if (this.motion === 'Cast') return s.root.localToWorld(look.set(0, 0, s.item.actor.contact[2] * 0.63));
    const offset = this.motion === 'Spar' ? s.item.actor.contact[2] * 0.52 : 0.13;
    return s.root.localToWorld(look.set(0, 0, offset));
  }

  private scenery(s: Stand) {
    if (!s.action) s.effects?.update(this.time, 0);
    if (s.forest) this.woods.site(s);
    if (s.gate) s.gate.rotation.z = this.time * 0.48;
    if (!s.label) return;
    s.label.paint(siteInk(!this.current || s === this.current, false, s.owned));
    if (s.label.visible) s.label.anchor(camera, s.item.x, s.top, s.item.z);
  }

  private autoPlay(s: Stand) {
    if (!s.action || !('actor' in s.item)) return;
    let duration = s.action.getClip().duration;
    if (s.item.model === 'crown-stag') {
      // the overview takes his plain blow and his two thorn skills in turn
      const turn = Math.floor(this.time / castLap(s.item.model, duration)) % 3;
      const cast = castClock(s.mixer, s.item.model, duration, this.time);
      const phase = cast < duration ? cast / duration : -1;
      s.effects?.update(this.time, Math.max(0, phase));
      this.practice.update(Math.max(0, phase), duration);
      this.woods.actor(s, s.item.actor.contact, phase, duration, turn ? cast : -1, turn - 1);
      return;
    }
    if (s.item.model !== CALDERA) {
      s.effects?.update(this.time, 0);
      if (s.forest) this.woods.actor(s, s.item.actor.contact, -1, duration);
      const travel = (this.time * s.item.scale * s.item.actor.stride) / duration + Math.abs(s.item.x * 3.8);
      s.mixer.setTime((travel * duration) / (s.item.scale * s.item.actor.stride));
      walk(s, travel, true);
      return;
    }
    while (this.elapsed >= duration) {
      this.elapsed -= duration;
      this.cast = (this.cast + 1) % routine.length;
      const next = routine[this.cast];
      pose(s, next);
      this.cue(s.root, next);
      duration = s.action.getClip().duration;
    }
    s.mixer.setTime(poseAt(this.spell, this.elapsed));
    this.burn(this.elapsed / duration, duration, this.time);
  }

  step(dt: number): void {
    if (!this.group.visible) return;
    const delta = dt * this.rate;
    this.time += delta;
    this.elapsed += delta;
    if (this.guests.group.visible) this.elapsed %= LAP.seconds;
    pulseCanyon(this.overview ? this.time : this.elapsed);
    this.woods.fx.group.visible = this.overview
      ? this.stands.some((s) => s.forest && s.root.visible)
      : !!this.current?.forest;
    this.woods.begin(this.overview ? this.time : this.elapsed, delta, this.current?.item);
    for (const s of this.stands) {
      if (!s.root.visible) continue;
      this.scenery(s);
      if (!s.action || !('actor' in s.item)) continue;
      if (this.overview) this.autoPlay(s);
      else if (this.current === s) this.runActor(s, delta);
    }
    this.woods.end();
  }

  private runActor(s: Stand, delta: number) {
    if (!s.action || !('actor' in s.item)) return;
    const duration = s.action.getClip().duration;
    const skill = skillOf(this.motion);
    const cast = skill >= 0 ? castClock(s.mixer, s.item.model, duration, this.elapsed) : -1;
    if (this.guests.group.visible) s.mixer.setTime(this.elapsed);
    else if (this.spell) s.mixer.setTime(poseAt(this.spell, this.elapsed % duration));
    else if (cast < 0) s.mixer.update(delta);
    if (this.motion === 'Walk') {
      this.distance += (delta * s.item.scale * s.item.actor.stride) / duration;
      walk(s, this.distance);
    }
    const phase = this.spell ? this.fraction : s.action.time / duration;
    const striking = this.motion === 'Attack' || this.motion === 'Spar' || (cast >= 0 && cast < duration);
    s.effects?.update(this.elapsed, striking ? phase : 0);
    this.practice.update(phase, duration);
    if (s.forest)
      this.woods.actor(s, s.item.actor.contact, striking ? phase : -1, duration, cast, skill, this.practice.standing);
    if (s.item.model === CALDERA) this.burn(phase, duration, this.elapsed);
  }

  private cue(root: T.Group, motion: Motion): void {
    this.spell = isSpell(motion) ? motion : undefined;
    this.spells.attach(root, this.spell);
    this.drill.attach(root, this.spell);
  }

  private burn(phase: number, duration: number, t: number): void {
    if (this.spell) this.drill.update(this.spell, phase, duration);
    this.spells.update(phase, duration, t, this.guests.group.visible ? this.guests : undefined);
  }
}
const look = new T.Vector3();

export async function canyonStage(): Promise<CanyonStage> {
  return new CanyonStage(await Promise.all([...CANYON_MODELS, ...THORNWOOD_MODELS].map(mount)));
}
