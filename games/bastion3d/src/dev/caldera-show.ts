// Optional world-boss rehearsal. Resolve each target from the baked cast clock, including during reverse scrubbing.
import * as T from 'three/webgpu';
import { BOLIDE, CALDERA_DAMAGE, landing, NOVA, RIFT, type Spell, strikeAt, TARGETS } from '../data/caldera.ts';
import { prop } from '../render/prop.ts';
import { camera } from '../render/render.ts';
import { CalderaFire } from './caldera-fire.ts';
import { calderaRift, dangerZone } from './caldera-ground.ts';
import { coreHeat } from './canyon-surface.ts';

const clamp = (t: number) => T.MathUtils.clamp(t, 0, 1);
function anchor(root: T.Object3D, name: string, x: number, y: number, z: number) {
  const bone = root.getObjectByName(name);
  if (!bone) throw Error(`Missing furnace socket ${name}`);
  const point = new T.Vector3();
  return () => root.worldToLocal(bone.localToWorld(point.set(x, y, z)));
}

function sockets(root: T.Object3D) {
  return {
    right: anchor(root, 'R_Clavicle', -0.094, 0.138, 0.08),
    left: anchor(root, 'L_Clavicle', 0.05, 0.145, 0.113),
    heart: anchor(root, 'Spine02', 0.188, 0.02, -0.057),
    fist: anchor(root, 'R_Hand', -0.019, 0.108, 0.003),
  };
}

function targetAt({ x, z }: (typeof TARGETS)[number]) {
  const post = prop('campTotem', 0.314, true);
  const target = new T.Mesh(post.geo, post.mat);
  target.position.set(x, 0, z);
  target.rotation.y = -Math.PI / 2;
  target.castShadow = target.receiveShadow = true;
  const bar = new T.Mesh(new T.PlaneGeometry(0.173, 0.019), new T.MeshBasicMaterial({ color: 0x140d07 }));
  const hp = new T.Mesh(new T.PlaneGeometry(0.166, 0.011), new T.MeshBasicMaterial({ color: 0xacc97c }));
  bar.position.set(x, 0.348, z);
  hp.position.z = 0.002;
  bar.add(hp);
  const zone = dangerZone(x, z);
  const rock = prop('siegeStone', 0.158);
  const stone = new T.Mesh(rock.geo, rock.mat.clone());
  stone.material.emissive.setHex(0xac2402);
  stone.material.emissiveIntensity = 0.67;
  return { x, z, target, bar, hp, zone, stone };
}

type Mark = ReturnType<typeof targetAt>;
function recoil(mark: Mark, spell: Spell, phase: number, duration: number) {
  const { target, x, z, hp, bar } = mark;
  const age = (phase - strikeAt(spell, x, z)) * duration;
  const t = clamp(age / 0.46);
  target.rotation.x = 0.38 * Math.sin(t * Math.PI * 1.6) * (1 - t);
  bar.quaternion.copy(camera.quaternion);
  hp.scale.x = age < 0 ? 1 : 1 - CALDERA_DAMAGE[spell] / 100;
  hp.position.x = (hp.scale.x - 1) * 0.083;
  hp.material.color.setHex(age < 0 ? 0xacc97c : 0xfc9440);
}

export class CalderaShow {
  private readonly group = new T.Group();
  private readonly field = new T.Group();
  private readonly fire = new CalderaFire();
  private readonly rift = calderaRift();
  private readonly warning = this.rift.clone();
  private readonly nova = dangerZone(0, 0, true);
  private readonly marks = TARGETS.map(targetAt);
  private spell?: Spell;
  private mounts?: ReturnType<typeof sockets>;

  constructor() {
    this.group.add(this.fire.mesh, this.field);
    this.warning.material = this.rift.material.clone();
    this.warning.geometry = this.rift.geometry.clone();
    this.warning.position.y -= 0.004;
    this.field.add(this.rift, this.nova, this.warning);
    for (const m of this.marks) this.field.add(m.target, m.bar, m.zone, m.stone);
  }

  detach(): void {
    this.group.removeFromParent();
    coreHeat.value = 1.65;
  }

  attach(root: T.Group, spell?: Spell): void {
    this.mounts ??= sockets(root);
    this.spell = spell;
    this.field.visible = !!spell;
    this.nova.visible = spell === 'Eruption';
    this.rift.visible = this.warning.visible = spell === 'Fissure';
    for (const m of this.marks) m.zone.visible = m.stone.visible = false;
    root.add(this.group);
    this.update(0, 1);
  }

  update(phase: number, duration: number): void {
    if (!this.mounts) return;
    const spell = this.spell;
    const t = phase * duration;
    this.fire.begin(this.group);
    const release = spell === 'Barrage' ? 0.29 : spell === 'Eruption' ? NOVA.start : RIFT.start;
    const power = spell ? clamp(phase / release) ** 2 * clamp((release + 0.23 - phase) / 0.23) : 0;
    this.furnace(this.mounts, t, power);
    if (spell) this.strike(spell, phase, duration);
    this.fire.end();
  }

  private strike(spell: Spell, phase: number, duration: number) {
    for (const mark of this.marks) recoil(mark, spell, phase, duration);
    if (spell === 'Fissure') this.slam(phase, duration);
    else if (spell === 'Eruption') this.explode(phase, duration);
    else for (const [i, mark] of this.marks.entries()) this.meteor(mark, phase - landing(i), duration);
  }

  private furnace(m: ReturnType<typeof sockets>, t: number, power: number) {
    coreHeat.value = 1.62 + power * 3.2 + 0.22 * Math.sin(t * 4.4);
    this.fire.vent(m.right(), t, power);
    this.fire.vent(m.left(), t + 0.3, power);
    const { x, y, z } = m.heart();
    const charge = this.spell === 'Eruption' ? power : 0;
    this.fire.glow(x, y, z, 0.235 + charge * 0.54, 0.52 + charge * 1.9);
    this.fire.glow(x, y, z, 0.092 + charge * 0.15, 0.8 + charge * 2.4, 0xffce67);
    if (this.spell === 'Fissure') {
      const fist = m.fist();
      this.fire.glow(fist.x, fist.y, fist.z, 0.49, 1.45 * power);
    }
  }

  private slam(phase: number, duration: number) {
    const t = (phase - RIFT.start) / RIFT.travel;
    const { x, z, halfWidth, length } = RIFT;
    this.warning.material.opacity = 0.5 * clamp(phase * 3) * (1 - clamp(t));
    this.rift.visible = t > 0;
    if (this.rift.visible) this.rift.geometry.setDrawRange(0, 6 * Math.ceil(128 * clamp(t)));
    this.rift.material.opacity = clamp((1 - phase) * 5);
    if (t < 0) return;
    this.fire.burst(x, z, t * RIFT.travel * duration, 0.264);
    this.fire.front(x, z + length * clamp(t), halfWidth, phase, clamp(4 - 3 * t));
    for (let i = 1; i <= 6; i++) {
      this.fire.burst(x + 0.107 * Math.sin(i * 4), z + (i * length) / 6, (t - i / 6) * RIFT.travel * duration, 0.15);
    }
  }

  private explode(phase: number, duration: number) {
    const t = (phase - NOVA.start) / NOVA.travel;
    this.nova.material.opacity = t < 0 ? clamp(phase * 2.15) : clamp(0.88 - t * 0.88);
    if (t < 0) return;
    this.fire.burst(0, 0, t * NOVA.travel * duration, 0.52);
    this.fire.wave(clamp(t) * NOVA.radius, phase, clamp(5 - 4 * t));
  }

  private meteor(m: Mark, age: number, duration: number) {
    const { zone, stone, x, z } = m;
    zone.visible = age >= -BOLIDE.warning && age < 0.205;
    zone.material.opacity = clamp((age + BOLIDE.warning) * 14) * clamp(1 - age * 5);
    const fall = 1 + age / BOLIDE.fall;
    stone.visible = fall > 0 && fall < 1;
    this.fire.burst(x, z, age * duration, BOLIDE.radius);
    if (!stone.visible) return;
    const h = 1.95 * (1 - fall * fall);
    stone.position.set(x + 0.33 * h, 0.058 + h, z - 0.156 * h);
    stone.rotation.set(fall * 6, fall * 3, fall * 5);
    for (let i = 0; i < 26; i++) {
      const a = i / 26;
      const y = h + a * 0.66;
      this.fire.glow(
        x + 0.33 * y + 0.038 * Math.sin(i + fall * 26),
        y + 0.075,
        z - 0.156 * y,
        (1 - a) * 0.265,
        (1 - a) * 1.05,
        i % 4 ? 0xff4508 : 0xffd162,
        1.61,
      );
    }
  }
}
