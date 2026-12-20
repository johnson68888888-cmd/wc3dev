// Review the portable Iron Canyon rigs in world space, without enrolling preview-only actors in the match.
import * as T from 'three/webgpu';
import { CALDERA, isSpell, type Spell } from '../data/caldera.ts';
import { CANYON_MODELS, type CanyonModel, STRIKE_PHASE } from '../data/canyon-lab.ts';
import type { Exhibit } from '../data/model-lab.ts';
import { camera, scene } from '../render/render.ts';
import { siteInk } from '../scenario/site-ink.ts';
import { SiteLabel } from '../scenario/site-label.ts';
import { groundY } from '../world/heights.ts';
import { CalderaShow } from './caldera-show.ts';
import { canyonFile } from './canyon-files.ts';
import { Practice } from './canyon-hit.ts';
import { finishCanyon, pulseCanyon } from './canyon-surface.ts';

export type Motion = 'Idle' | 'Walk' | 'Attack' | 'Spar' | Spell;
type Stand = {
  item: CanyonModel;
  root: T.Group;
  top: number;
  label?: SiteLabel;
  owned: boolean;
  gate?: T.Mesh;
  mixer: T.AnimationMixer;
  clips: T.AnimationClip[];
  action?: T.AnimationAction;
};

async function mount(item: CanyonModel): Promise<Stand> {
  const { scene: root, animations: clips } = await canyonFile(item.model);
  root.position.set(item.x, groundY(item.x, item.z) + (item.lift ?? 0), item.z);
  root.scale.setScalar(item.scale);
  root.rotation.y = item.yaw ?? ('actor' in item ? 0 : -Math.PI / 2);
  const gate = finishCanyon(root, item.model);
  // Bridge the gap between the standalone rail section and the mine's built-in rails.
  if (item.model === 'rails') {
    const extension = root.clone();
    extension.rotation.set(0, 0, 0);
    extension.scale.setScalar(1);
    extension.position.set(-0.975, 0, 0);
    root.add(extension);
  }
  const label = 'landmark' in item ? new SiteLabel(item.name) : undefined;
  const top = label ? new T.Box3().setFromObject(root).max.y : 0;
  return { item, root, top, owned: false, label, gate, mixer: new T.AnimationMixer(root), clips };
}

function pose(stand: Stand, motion: Motion) {
  const { item, mixer, clips, root } = stand;
  if (!('actor' in item)) return;
  const name = motion === 'Spar' ? 'Attack' : motion;
  const clip = clips.find((c) => c.name === name);
  if (!clip) throw Error(`${item.name}: missing ${name}`);
  mixer.stopAllAction();
  stand.action = mixer.clipAction(clip).reset().play();
  mixer.update(0);
  root.position.set(item.x, groundY(item.x, item.z), item.z);
  root.rotation.y = 0;
}

// A stadium-shaped route keeps a planted stride on the straightaways and avoids teleporting on repeat.
function walk({ root, item }: Stand, distance: number) {
  const r = 1.56;
  const straight = 6.1;
  const half = straight + Math.PI * r;
  const travel = distance % (2 * half);
  const back = travel >= half;
  const along = travel % half;
  const angle = Math.max(along - straight, 0) / r;
  root.rotation.y = (back ? Math.PI : 0) + angle;
  const x = item.x + r * (1 - Math.cos(root.rotation.y));
  const progress = Math.min(straight, along) + Math.sin(angle) * r;
  const z = item.z + (back ? straight - progress : progress);
  root.position.set(x, groundY(x, z), z);
}

export class CanyonStage {
  readonly group = new T.Group();
  readonly practice = new Practice();
  private current?: Stand;
  private readonly spells = new CalderaShow();
  private time = 0;
  private distance = 0;
  motion: Motion = 'Attack';
  rate = 1;

  private readonly stands: Stand[];

  constructor(stands: Stand[]) {
    this.stands = stands;
    for (const s of stands) {
      this.group.add(s.root);
      if (s.label) this.group.add(s.label);
      pose(s, 'Idle');
    }
    this.group.visible = false;
    scene.add(this.group);
  }

  focus(a: Exhibit): void {
    if (this.current) pose(this.current, 'Idle');
    this.current = this.stands.find((s) => s.item === a);
    for (const s of this.stands) s.root.visible = !this.current || s === this.current || !('actor' in s.item);
    this.group.visible = !!this.current || ('overview' in a && a.overview === 'canyon');
    const actor = this.current && 'actor' in this.current.item;
    const boss = this.current?.item.model === CALDERA;
    if (actor && !boss && isSpell(this.motion)) this.play('Attack');
    else this.play(actor ? this.motion : 'Idle');
  }

  play(motion: Motion): void {
    this.spells.detach();
    this.practice.group.visible = false;
    this.distance = 0;
    const s = this.current;
    if (!s || !('actor' in s.item)) return;
    this.motion = motion;
    pose(s, motion);
    if (s.item.model === CALDERA) this.spells.attach(s.root, isSpell(motion) ? motion : undefined);
    if (motion === 'Spar' || motion === 'Attack') {
      this.practice.attach(s.root, s.item.actor, motion === 'Spar');
      this.practice.update(0, 1);
    }
  }

  get fraction(): number {
    const clip = this.current?.action;
    return clip ? clip.time / clip.getClip().duration : 0;
  }

  seek(fraction: number): void {
    const s = this.current;
    if (!s?.action || !('actor' in s.item)) return;
    const duration = s.action.getClip().duration;
    const t = Math.min(fraction, 0.99999);
    if (this.motion === 'Walk') this.distance = t * s.item.scale * s.item.actor.stride;
    if (s.item.actor.shot && t >= STRIKE_PHASE) {
      s.mixer.setTime(STRIKE_PHASE * duration);
      this.practice.update(-1, duration);
      this.practice.update(STRIKE_PHASE, duration);
    }
    s.mixer.setTime(t * duration);
    this.step(0);
  }

  toggle(): void {
    if (this.current?.label) this.current.owned = !this.current.owned;
  }

  reset(): void {
    for (const s of this.stands) s.owned = false;
    this.time = 0;
    this.rate = 1;
    this.motion = 'Attack';
  }

  aim(): T.Vector3 | undefined {
    const s = this.current;
    if (!s || !('actor' in s.item)) return;
    if (isSpell(this.motion)) return s.root.localToWorld(look.set(0, 0, 0.52));
    const offset = this.motion === 'Spar' ? s.item.actor.contact[2] * 0.52 : 0.13;
    return s.root.localToWorld(look.set(0, 0, offset));
  }

  private scenery(s: Stand) {
    if (s.gate) s.gate.rotation.z = this.time * 0.48;
    if (!s.label) return;
    s.label.paint(siteInk(!this.current || s === this.current, false, s.owned));
    if (s.label.visible) s.label.anchor(camera, s.item.x, s.top, s.item.z);
  }

  step(dt: number): void {
    if (!this.group.visible) return;
    const delta = dt * this.rate;
    this.time += delta;
    pulseCanyon(this.time);
    for (const s of this.stands) {
      if (!s.root.visible) continue;
      this.scenery(s);
      if (!s.action || !('actor' in s.item)) continue;
      s.mixer.update(delta);
      if (this.current !== s) continue;
      const duration = s.action.getClip().duration;
      if (this.motion === 'Walk') {
        this.distance += (delta * s.item.scale * s.item.actor.stride) / duration;
        walk(s, this.distance);
      }
      const phase = s.action.time / duration;
      this.practice.update(phase, duration);
      if (s.item.model === CALDERA) this.spells.update(phase, duration);
    }
  }
}
const look = new T.Vector3();

export async function canyonStage(): Promise<CanyonStage> {
  return new CanyonStage(await Promise.all(CANYON_MODELS.map(mount)));
}
