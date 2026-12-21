// One reusable practice target. Dust, muzzle fire and target recoil use the selected clip's clock, even at half speed.
import * as T from 'three/webgpu';
import { type CanyonModel, STRIKE_PHASE } from '../data/canyon-lab.ts';
import { prop } from '../render/prop.ts';

type Fighter = Extract<CanyonModel, { actor: object }>['actor'];
type Vec = T.Vector3;

export function plumeMap(): T.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Dust texture needs a 2D context');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.47, '#ffffff95');
  g.addColorStop(1, '#ffffff00');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(canvas);
}

function motes(group: T.Group, map: T.Texture, count: number, sparks = false) {
  const pool = Array.from({ length: count }, (_, i) => {
    const color = sparks ? (i % 2 ? 0xffb14c : 0xffef97) : 0xcbbb9e;
    const blending = sparks ? T.AdditiveBlending : T.NormalBlending;
    const bit = new T.Sprite(new T.SpriteMaterial({ map, color, blending, depthWrite: false }));
    group.add(bit);
    return bit;
  });
  const life = sparks ? 0.17 : 0.32;
  const alpha = sparks ? 1 : 0.52;
  return (age: number, at: Vec, size: number) => {
    for (const [i, bit] of pool.entries()) {
      const t = (age / life) * (1 + (i % 4) * 0.11);
      bit.visible = t >= 0 && t < 1;
      if (!bit.visible) continue;
      const angle = i * 2.4;
      const r = (1 - (1 - t) ** 2) * (0.45 + 0.09 * (i % 5)) * size;
      const y = sparks ? Math.sin(angle * 4) * r - t * t * size * 0.58 : r * (0.35 + 0.27 * (i % 3));
      bit.position.set(at.x + Math.cos(angle) * r, at.y + y, at.z + Math.sin(angle) * r);
      bit.scale.setScalar(size * (sparks ? 0.2 - 0.125 * t : 0.29 + t * 0.52));
      bit.material.opacity = alpha * (1 - t);
    }
  };
}

function display(key: string, size: number, grounded: boolean) {
  const { geo, mat } = prop(key, size, grounded);
  const item = new T.Mesh(geo, mat);
  item.castShadow = item.receiveShadow = true;
  return item;
}

// Taper along the outgoing trajectory. A short bright core sits inside the uneven outer flame.
function muzzleBlast(map: T.Texture) {
  const group = new T.Group();
  for (const core of [false, true]) {
    const shape = [0.105, 0.16, 0.093, 0.067, 0].map((radius, i) => new T.Vector2(radius, i * 0.25));
    const mesh = new T.LatheGeometry(shape, 13);
    const vertices = mesh.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      const side = Math.floor(i / shape.length) % 13;
      vertices.setY(i, vertices.getY(i) * (1 + 0.24 * Math.sin(side * 2.4)));
    }
    const mat = new T.MeshBasicMaterial({
      color: core ? 0xfff2b3 : 0xff7619,
      transparent: true,
      opacity: core ? 0.95 : 0.54,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const flame = new T.Mesh(mesh, mat);
    if (core) flame.scale.set(0.65, 0.73, 0.65);
    group.add(flame);
  }
  const halo = new T.Sprite(
    new T.SpriteMaterial({ map, color: 0xff9133, opacity: 0.65, blending: T.AdditiveBlending, depthWrite: false }),
  );
  halo.position.y = 0.23;
  halo.scale.setScalar(1.27);
  group.add(halo);
  return group;
}

export class Practice {
  readonly group = new T.Group();
  private readonly target = display('campTotem', 1, true);
  private readonly stone = display('siegeStone', 0.116, false);
  private readonly tracer = new T.Mesh(new T.SphereGeometry(0.016), new T.MeshBasicMaterial({ color: 0xffdb81 }));
  private readonly map = plumeMap();
  private readonly flare = muzzleBlast(this.map);
  private readonly dust = Array.from({ length: 4 }, () => motes(this.group, this.map, 7));
  private readonly sparks = motes(this.group, this.map, 18, true);
  private readonly smoke = motes(this.group, this.map, 11);
  private readonly aim = new T.Vector3();
  private readonly muzzle = new T.Vector3();
  private readonly point = new T.Vector3();
  private fighter?: Fighter;
  private weapon?: T.Object3D;
  private flight = 0;
  /** The actor draws its own projectile and hit (the Thornwood lab); the target still recoils. */
  private own = false;
  private last = -1;

  constructor() {
    this.group.add(this.target, this.stone, this.tracer, this.flare);
    this.target.rotation.y = -Math.PI / 2;
    this.tracer.scale.z = 7;
  }

  get standing(): boolean {
    return this.group.visible && this.target.visible;
  }

  /** Preserve a projectile's launch position while comparing two rigs midway through the shot. */
  rebind(root: T.Group, actor: Fighter): void {
    root.add(this.group);
    const socket = actor.shot === 'grace' ? 'PalmLight' : actor.shot === 'bolt' ? 'Muzzle' : 'Weapon';
    this.weapon = root.getObjectByName(socket);
  }

  /** `flight` overrides the shot's time in the air (a lobbed skill). */
  attach(root: T.Group, actor: Fighter, spar: boolean, own = false, flight?: number): void {
    this.group.visible = true;
    this.own = own;
    this.rebind(root, actor);
    this.fighter = actor;
    this.last = -1;
    this.aim.fromArray(actor.contact);
    const height = Math.max(0.38, this.aim.y / 0.73);
    this.target.visible = spar;
    this.target.scale.setScalar(height);
    this.target.position.set(this.aim.x, 0, this.aim.z + height * 0.099);
    this.flare.rotation.x = actor.shot === 'mortar' ? 0.67 : Math.PI / 2;
    const slow = actor.shot === 'grace' || actor.shot === 'bolt';
    this.flight = flight ?? (actor.shot === 'mortar' ? 0.65 : slow ? 0.29 : actor.shot ? 0.14 : 0);
    this.tracer.scale.setScalar(actor.shot === 'grace' ? 2.7 : 1);
    if (actor.shot !== 'grace') this.tracer.scale.z = 7;
    this.stone.visible = this.tracer.visible = this.flare.visible = false;
  }

  update(phase: number, duration: number): void {
    const fighter = this.fighter;
    if (!fighter || !this.group.visible) return;
    const age = (phase - STRIKE_PHASE) * duration;
    for (const [i, show] of this.dust.entries()) {
      const hit = fighter.dust[i];
      if (hit) this.point.set(hit[1], 0.016, hit[2]);
      show(hit ? (phase - hit[0]) * duration : -1, this.point, fighter.dust.length > 2 ? 0.16 : 0.225);
    }
    if (fighter.shot) this.fire(age, fighter.shot);
    else this.smoke(-1, this.muzzle, 0);
    const hit = age - this.flight;
    const t = T.MathUtils.clamp(hit / 0.31, 0, 1);
    this.target.rotation.z = Math.sin(t * Math.PI * 1.42) * (1 - t) * 0.26;
    this.sparks(this.target.visible && !this.own ? hit : -1, this.aim, fighter.shot === 'mortar' ? 0.68 : 0.37);
    this.last = age;
  }

  private origin(weapon: T.Object3D, shot: NonNullable<Fighter['shot']>) {
    if (shot === 'mortar') this.muzzle.set(0, 0.318, -0.014);
    else if (shot === 'rifle') this.muzzle.set(0.002, 0.06, 0.474);
    else this.muzzle.setScalar(0);
    this.group.worldToLocal(weapon.localToWorld(this.muzzle));
  }

  private fire(age: number, shot: NonNullable<Fighter['shot']>) {
    const mortar = shot === 'mortar';
    const gun = mortar || shot === 'rifle';
    if (!this.weapon) return;
    if (age >= 0 && this.last < 0) this.origin(this.weapon, shot);
    this.flare.visible = gun && age >= 0 && age < 0.09;
    this.flare.position.copy(this.muzzle);
    this.flare.scale.setScalar((mortar ? 0.35 : 0.23) * Math.max(0, 1 - age / 0.09));
    this.smoke(gun ? age : -1, this.muzzle, mortar ? 0.32 : 0.19);
    const t = age / this.flight;
    const ball = mortar ? this.stone : this.tracer;
    ball.visible = !this.own && t >= 0 && t <= 1;
    if (!ball.visible) return;
    ball.position.lerpVectors(this.muzzle, this.aim, t);
    ball.position.y += (mortar ? 6.6 : 0.041) * t * (1 - t);
    if (mortar) ball.rotation.x = t * 7;
  }
}
