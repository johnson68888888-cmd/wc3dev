// Three practice posts for the mountain lord's casts in the lab. Each reads the same strike clock as the field combat.
import * as T from 'three/webgpu';
import { CALDERA_DAMAGE, type Spell, strikeAt, TARGETS } from '../data/caldera.ts';
import { prop } from '../render/prop.ts';
import { camera } from '../render/render.ts';

const clamp = (t: number) => T.MathUtils.clamp(t, 0, 1);

function post({ x, z }: (typeof TARGETS)[number]) {
  const { geo, mat } = prop('campTotem', 0.314, true);
  const target = new T.Mesh(geo, mat);
  target.position.set(x, 0, z);
  target.rotation.y = -Math.PI / 2;
  target.castShadow = target.receiveShadow = true;
  const bar = new T.Mesh(new T.PlaneGeometry(0.173, 0.019), new T.MeshBasicMaterial({ color: 0x140d07 }));
  const hp = new T.Mesh(new T.PlaneGeometry(0.166, 0.011), new T.MeshBasicMaterial({ color: 0xacc97c }));
  bar.position.set(x, 0.348, z);
  hp.position.z = 0.002;
  bar.add(hp);
  return { x, z, target, bar, hp };
}

export class CalderaDrill {
  private readonly group = new T.Group();
  private readonly posts = TARGETS.map(post);

  constructor() {
    for (const p of this.posts) this.group.add(p.target, p.bar);
  }

  /** Stands the posts before `root` for a spell; none takes them away. */
  attach(root: T.Object3D, spell?: Spell): void {
    if (spell) root.add(this.group);
    else this.group.removeFromParent();
  }

  update(spell: Spell, phase: number, duration: number): void {
    const turn = this.group.parent?.rotation.y ?? 0;
    for (const { x, z, target, bar, hp } of this.posts) {
      const age = (phase - strikeAt(spell, x, z)) * duration;
      const t = clamp(age / 0.46);
      target.rotation.x = 0.38 * Math.sin(t * Math.PI * 1.6) * (1 - t);
      bar.quaternion.setFromAxisAngle(T.Object3D.DEFAULT_UP, -turn).multiply(camera.quaternion);
      hp.scale.x = age < 0 ? 1 : 1 - CALDERA_DAMAGE[spell] / 100;
      hp.position.x = (hp.scale.x - 1) * 0.083;
      hp.material.color.setHex(age < 0 ? 0xacc97c : 0xfc9440);
    }
  }
}
