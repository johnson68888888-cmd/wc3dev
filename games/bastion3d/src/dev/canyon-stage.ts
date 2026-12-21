// Review both neutral collections in world space, without enrolling preview-only actors in the match.
import * as T from 'three/webgpu';
import { CalderaShow } from '../caldera/caldera-show.ts';
import { pulseCanyon } from '../caldera/canyon-surface.ts';
import { CALDERA, isSpell, type Spell } from '../data/caldera.ts';
import { circuit, LAP } from '../data/canyon-drill.ts';
import { CANYON_MODELS, CANYON_VIEW, STRIKE_PHASE } from '../data/canyon-lab.ts';
import type { Exhibit } from '../data/model-lab.ts';
import { THORNWOOD_MODELS, THORNWOOD_VIEW } from '../data/thornwood-lab.ts';
import { camera, scene } from '../render/render.ts';
import { siteInk } from '../scenario/site-ink.ts';
import { groundY } from '../world/heights.ts';
import { CalderaDrill } from './caldera-drill.ts';
import { CalderaGuests } from './caldera-guests.ts';
import { Practice } from './canyon-hit.ts';
import { mount, type Stand, swapStand } from './lab-stands.ts';

export type Motion = 'Idle' | 'Walk' | 'Attack' | 'Spar' | 'Aura' | Spell;
function pose(stand: Stand, motion: Motion) {
  const { item, mixer, clips, root } = stand;
  if (!('actor' in item)) return;
  const name = motion === 'Spar' ? 'Attack' : motion === 'Aura' ? 'Idle' : motion;
  const clip = clips.find((c) => c.name === name);
  if (!clip) throw Error(`${item.name}: missing ${name}`);
  mixer.stopAllAction();
  stand.action = mixer.clipAction(clip).reset().play();
  mixer.update(0);
  root.position.set(item.x, groundY(item.x, item.z), item.z);
  root.rotation.y = 0;
}

const path = { x: 0, z: 0, yaw: 0 };
const routine = ['Fissure', 'Barrage', 'Eruption', 'Idle', 'Attack'] as const;
function walk({ root, item }: Stand, distance: number, overview = false) {
  circuit(path, distance, overview ? 0.92 : 1.56, overview ? 4.8 : 6.1);
  root.rotation.y = path.yaw;
  const x = item.x + path.x - (overview ? 0.92 : 0);
  const z = item.z + path.z - (overview ? 2.4 : 0);
  root.position.set(x, groundY(x, z), z);
}

export class CanyonStage {
  readonly group = new T.Group();
  readonly practice = new Practice();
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
    this.group.add(this.guests.group);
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
    const boss = this.current?.item.model === CALDERA;
    const special = isSpell(this.motion) || this.motion === 'Aura';
    const base = !boss && special ? 'Attack' : this.motion;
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
        this.practice.attach(s.root, s.item.actor, false);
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
    if (motion === 'Spar' || motion === 'Attack') {
      this.practice.attach(s.root, s.item.actor, motion === 'Spar');
      this.practice.update(0, 1);
    }
    this.step(0);
  }

  get fraction(): number {
    if (this.guests.group.visible) return this.elapsed / LAP.seconds;
    const clip = this.current?.action;
    return clip ? clip.time / clip.getClip().duration : 0;
  }

  seek(fraction: number): void {
    const s = this.current;
    if (!s?.action || !('actor' in s.item)) return;
    const duration = s.action.getClip().duration;
    const t = Math.min(fraction, 0.99999);
    this.elapsed = t * (this.motion === 'Aura' ? LAP.seconds : duration);
    if (this.motion === 'Walk') this.distance = t * s.item.scale * s.item.actor.stride;
    if (s.item.actor.shot && t >= STRIKE_PHASE) {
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
    const offset = this.motion === 'Spar' ? s.item.actor.contact[2] * 0.52 : 0.13;
    return s.root.localToWorld(look.set(0, 0, offset));
  }

  private scenery(s: Stand) {
    if (!s.action) s.effects?.update(this.time, 0);
    if (s.gate) s.gate.rotation.z = this.time * 0.48;
    if (!s.label) return;
    s.label.paint(siteInk(!this.current || s === this.current, false, s.owned));
    if (s.label.visible) s.label.anchor(camera, s.item.x, s.top, s.item.z);
  }

  private autoPlay(s: Stand) {
    if (!s.action || !('actor' in s.item)) return;
    let duration = s.action.getClip().duration;
    if (s.item.model === 'crown-stag') {
      const t = this.time % (duration + 2.2);
      s.mixer.setTime(t < duration ? t : 0);
      const phase = s.action.time / duration;
      s.effects?.update(this.time, phase);
      this.practice.update(phase, duration);
      return;
    }
    if (s.item.model !== CALDERA) {
      s.effects?.update(this.time, 0);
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
    s.mixer.setTime(this.elapsed);
    this.burn(this.elapsed / duration, duration, this.time);
  }

  step(dt: number): void {
    if (!this.group.visible) return;
    const delta = dt * this.rate;
    this.time += delta;
    this.elapsed += delta;
    if (this.guests.group.visible) this.elapsed %= LAP.seconds;
    pulseCanyon(this.overview ? this.time : this.elapsed);
    for (const s of this.stands) {
      if (!s.root.visible) continue;
      this.scenery(s);
      if (!s.action || !('actor' in s.item)) continue;
      if (this.overview) {
        this.autoPlay(s);
        continue;
      }
      if (this.current === s) this.runActor(s, delta);
    }
  }

  private runActor(s: Stand, delta: number) {
    if (!s.action || !('actor' in s.item)) return;
    if (this.guests.group.visible) s.mixer.setTime(this.elapsed);
    else s.mixer.update(delta);
    const duration = s.action.getClip().duration;
    if (this.motion === 'Walk') {
      this.distance += (delta * s.item.scale * s.item.actor.stride) / duration;
      walk(s, this.distance);
    }
    const phase = s.action.time / duration;
    s.effects?.update(this.elapsed, this.motion === 'Attack' || this.motion === 'Spar' ? phase : 0);
    this.practice.update(phase, duration);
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
