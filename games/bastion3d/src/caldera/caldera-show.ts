// Shared world-boss effects. Resolve each target from the baked cast clock, including during reverse scrubbing.

import * as T from 'three/webgpu';
import { BOLIDE, CALDERA_DAMAGE, landing, NOVA, RIFT, type Spell, strikeAt, TARGETS } from '../data/caldera.ts';
import { borrowFirelight } from '../fire/flames.ts';
import { prop } from '../render/prop.ts';
import { camera } from '../render/render.ts';
import { CalderaAura } from './caldera-aura.ts';
import { CalderaFire } from './caldera-fire.ts';
import { calderaRift, dangerZone, meteorSkin } from './caldera-ground.ts';
import type { FurnaceInk } from './caldera-ink.ts';
import { coreHeat } from './canyon-surface.ts';

interface BurnTargets {
  update(host: T.Group, t: number, fire: CalderaFire): void;
}

const clamp = (t: number) => T.MathUtils.clamp(t, 0, 1);
function anchor(root: T.Object3D, name: string, x: number, y: number, z: number) {
  const bone = root.getObjectByName(name);
  if (!bone) throw Error(`Missing furnace socket ${name}`);
  const point = new T.Vector3();
  return () => root.worldToLocal(bone.localToWorld(point.set(x, y, z)));
}

function sockets(root: T.Object3D) {
  return {
    right: anchor(root, 'R_Upperarm', 0.021, -0.059, -0.096),
    left: anchor(root, 'L_Upperarm', 0.025, -0.06, 0.094),
    face: anchor(root, 'Head', -0.003, 0.058, 0.002),
    claw: anchor(root, 'L_Hand', 0.012, 0.047, -0.007),
    heart: anchor(root, 'Spine02', 0.188, 0.02, -0.057),
    fist: anchor(root, 'R_Hand', -0.019, 0.108, 0.003),
  };
}

function targetAt(ink: FurnaceInk, { x, z }: (typeof TARGETS)[number]) {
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
  const zone = dangerZone(ink, x, z);
  const rock = prop('siegeStone', 0.158);
  const stone = new T.InstancedMesh(rock.geo, meteorSkin(rock.mat, true), 1);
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
  private readonly aura = new CalderaAura();
  private readonly fire = new CalderaFire(this.aura.ink);
  private readonly heartLight = new T.PointLight(0xff8730, 0, 8, 1.65);
  private readonly reflected = new T.PointLight(0xff681b, 0, 10, 1.65);
  private readonly crestHeat = this.aura.ink.crestHeat;
  private readonly crest = this.aura.crest;
  private readonly rift = calderaRift(this.aura.ink);
  private readonly warning = this.rift.clone();
  private readonly nova = dangerZone(this.aura.ink, 0, 0, true);
  private readonly marks = TARGETS.map((p) => targetAt(this.aura.ink, p));
  private spell?: Spell;
  private mounts?: ReturnType<typeof sockets>;

  constructor(drill = false) {
    if (drill) this.group.add(this.heartLight, this.reflected);
    this.group.add(this.aura.root, this.fire.mesh, this.fire.jets.mesh, this.fire.ejecta.group, this.field);
    this.field.add(this.crest);
    this.warning.material = this.rift.material.clone();
    this.warning.geometry = this.rift.geometry.clone();
    this.warning.position.y -= 0.004;
    this.field.add(this.rift, this.nova, this.warning);
    for (const m of this.marks) {
      this.field.add(m.zone, m.stone);
      if (drill) this.field.add(m.target, m.bar);
    }
  }

  detach(): void {
    this.group.removeFromParent();
    coreHeat.value = 1.65;
  }

  attach(root: T.Group, spell?: Spell): void {
    this.mounts ??= sockets(root);
    this.aura.fit(root.scale.x);
    this.crest.visible = false;
    this.spell = spell;
    this.field.visible = !!spell;
    this.nova.visible = spell === 'Eruption';
    this.rift.visible = this.warning.visible = spell === 'Fissure';
    for (const m of this.marks) m.zone.visible = m.stone.visible = false;
    root.add(this.group);
  }

  update(phase: number, duration: number, t: number, guests?: BurnTargets): void {
    if (!this.mounts) return;
    const spell = this.spell;
    const host = this.group.parent as T.Group;
    const emphasis = spell ? 0.49 : 1;
    this.aura.update(t, emphasis);
    this.fire.begin(this.group);
    this.fire.sparks(host.scale.x, t, emphasis);
    guests?.update(host, t, this.fire);
    const release = spell === 'Barrage' ? 0.29 : spell === 'Eruption' ? NOVA.start : RIFT.start;
    const power = spell ? clamp(phase / release) ** 2 * clamp((release + 0.23 - phase) / 0.23) : 0;
    this.furnace(this.mounts, t, power);
    if (spell) this.strike(spell, phase, duration);
    this.fire.end();
    if (!this.heartLight.parent) {
      host.localToWorld(this.heartLight.position);
      host.localToWorld(this.reflected.position);
      borrowFirelight(this.heartLight, 0);
      borrowFirelight(this.reflected, 1);
    }
  }

  private strike(spell: Spell, phase: number, duration: number) {
    if (this.marks[0].bar.parent) for (const mark of this.marks) recoil(mark, spell, phase, duration);
    if (spell === 'Fissure') this.slam(phase, duration);
    else if (spell === 'Eruption') this.explode(phase, duration);
    else for (let i = 0; i < this.marks.length; i++) this.meteor(this.marks[i], phase - landing(i), duration);
  }

  private furnace(m: ReturnType<typeof sockets>, t: number, power: number) {
    coreHeat.value = 1.62 + power * 3.2 + 0.22 * Math.sin(t * 4.4);
    this.fire.vent(m.right(), t, power, 0);
    this.fire.vent(m.left(), t + 0.3, power, 5.1);
    this.fire.hand(m.fist(), t, power, true);
    this.fire.hand(m.claw(), t + 0.2, power, false);
    const face = m.face();
    this.fire.glow(face.x, face.y, face.z, 0.074, 0.54 + power);
    this.fire.glow(face.x, face.y, face.z, 0.123, 0.35 + power, 0xff761a, 0.11);
    const { x, y, z } = m.heart();
    this.heartLight.position.set(x, y + 0.018, z + 0.176);
    this.heartLight.intensity = coreHeat.value * 5.4;
    this.reflected.position.set(0, 0.146, 0.435);
    this.reflected.intensity = 12 + 2.8 * Math.sin(t * 6.28);
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + t * 2.1;
      const u = (t * 0.62 + i * 0.337) % 1;
      const r = 0.056 + u * 0.06 * (1 + power * 1.7);
      this.fire.glow(
        x + r * Math.cos(a),
        y + r * Math.sin(a),
        z + 0.006 + u * 0.043,
        0.012 * (1 - u),
        1.6 + power,
        0xffad38,
        1.74,
      );
    }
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
    const age = t * RIFT.travel * duration;
    this.reflected.position.set(x, 0.24, z + length * clamp(t));
    this.reflected.intensity = 96 * clamp(2 - t);
    this.fire.burst(x, z, age, 0.264);
    for (let i = 0; i <= 8; i++) {
      const at = i / 8;
      this.fire.ejecta.fault(x, z + length * at, (age - at * RIFT.travel * duration) / 1.08, halfWidth);
    }
    this.fire.front(x, z + length * clamp(t), halfWidth, phase, clamp(4 - 3 * t));
    for (let i = 1; i <= 6; i++) {
      this.fire.burst(x + 0.107 * Math.sin(i * 4), z + (i * length) / 6, (t - i / 6) * RIFT.travel * duration, 0.15);
    }
  }

  private explode(phase: number, duration: number) {
    const t = (phase - NOVA.start) / NOVA.travel;
    this.crest.visible = t > 0 && t < 1.26;
    this.crestHeat.value = clamp((1.26 - t) / 0.26);
    const reach = NOVA.radius * clamp(t);
    this.reflected.position.set(0, 0.31, 0.46 + reach * 0.59);
    this.reflected.intensity += 86 * clamp(1 - Math.abs(t) * 0.94);
    this.crest.scale.set(reach, (0.36 + 0.23 * Math.sin(t * Math.PI)) * this.crestHeat.value, reach);
    this.nova.material.opacity = t < 0 ? clamp(phase * 2.15) : clamp(0.88 - t * 0.88);
    if (t < 0) return;
    this.fire.burst(0, 0, t * NOVA.travel * duration, 0.52);
    this.fire.wave(clamp(t) * NOVA.radius, phase, clamp(5 - 4 * t));
  }

  private landingLight(x: number, z: number, age: number) {
    if (age >= -0.044 && age < 0.176) {
      const energy = 82 * clamp(1 - Math.abs(age) * 8);
      if (energy > this.reflected.intensity) {
        this.reflected.position.set(x, 0.22 + Math.max(0, -age) * 7, z);
        this.reflected.intensity = energy;
      }
    }
  }
  private meteor(m: Mark, age: number, duration: number) {
    const { zone, stone, x, z } = m;
    zone.visible = age >= -BOLIDE.warning && age < 0.205;
    zone.material.opacity = clamp((age + BOLIDE.warning) * 14) * clamp(1 - age * 5);
    const fall = 1 + age / BOLIDE.fall;
    this.landingLight(x, z, age);
    stone.visible = fall > 0 && fall < 1;
    this.fire.burst(x, z, age * duration, BOLIDE.radius);
    if (age > 0 && age < 0.215) {
      const burn = clamp(1 - age / 0.215);
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + z;
        this.fire.jet(
          x + Math.cos(a) * 0.176,
          0.01,
          z + Math.sin(a) * 0.176,
          burn * (0.13 + 0.16 * Math.sin(a) ** 2),
          i,
          0.42,
        );
      }
    }
    if (!stone.visible) return;
    const h = 1.95 * (1 - fall * fall);
    stone.position.set(x + 0.33 * h, 0.058 + h, z - 0.156 * h);
    stone.rotation.set(fall * 6, fall * 3, fall * 5);
    this.wake(x, z, h, fall);
  }

  private wake(x: number, z: number, h: number, fall: number) {
    for (let i = 0; i < 36; i++) {
      const u = i / 36;
      const y = h + u * 0.86;
      const dx = x + 0.33 * y + 0.063 * Math.sin(i + fall * 16);
      const dz = z - 0.156 * y + 0.059 * Math.cos(i * 2.4 + fall * 21);
      if (i % 4 === 0) this.fire.ejecta.plume(dx, y + 0.24, dz, 0.22 + 0.31 * u, u, i);
      if (i % 3 === 0) this.fire.jet(dx, y + 0.045, dz, (1 - u) * 0.43, i, 0.42);
      this.fire.glow(
        dx,
        y + 0.071,
        dz,
        (1 - u) * (i % 4 ? 0.151 : 0.036),
        (1 - u) * 1.41,
        i % 4 ? 0xff4104 : 0xffe191,
        1.81,
      );
    }
  }
}
