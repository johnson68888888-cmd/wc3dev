// World-space readouts for the aura exercise. Update text only at damage ticks. Reuse the live canyon rigs.
import * as T from 'three/webgpu';
import type { CalderaFire } from '../caldera/caldera-fire.ts';
import { inFlameAura } from '../data/caldera.ts';
import { AuraRun, LAP_SPEED, RING_TEST } from '../data/canyon-drill.ts';
import type { CanyonModel } from '../data/canyon-lab.ts';

function badge(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Aura label needs Canvas 2D');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, depthTest: false, transparent: true }));
  sprite.scale.set(width, height, 1);
  sprite.renderOrder = 18;
  return {
    sprite,
    draw(text: string, tint: string, hp?: number) {
      ctx.clearRect(0, 0, 384, 96);
      if (hp !== undefined) {
        ctx.fillStyle = '#1a0905';
        ctx.fillRect(61, 70, 262, 20);
        ctx.fillStyle = hp === 1 ? '#b3df83' : '#ff8c44';
        ctx.fillRect(65, 74, hp * 254, 12);
      }
      ctx.font = 'bold 55px "Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#170905';
      ctx.lineWidth = 11;
      ctx.strokeText(text, 192, 57);
      ctx.fillStyle = tint;
      ctx.fillText(text, 192, 57);
      map.needsUpdate = true;
    },
  };
}

type Rig = { item: CanyonModel; root: T.Group; mixer: T.AnimationMixer; action?: T.AnimationAction };
function visitor(spec: (typeof RING_TEST)[number], stands: Rig[]) {
  const rig = stands.find((s) => s.item.model === spec.key);
  if (!rig || !('actor' in rig.item)) throw Error(`Aura challenger missing: ${spec.key}`);
  return {
    rig,
    stride: rig.item.scale * rig.item.actor.stride,
    run: new AuraRun(spec),
    value: -1,
    bar: badge(3.1, 0.775),
    loss: badge(2.65, 0.66),
  };
}

export class CalderaGuests {
  readonly group = new T.Group();
  private readonly units: ReturnType<typeof visitor>[];
  constructor(stands: Rig[]) {
    // only the canyon's page has the challengers
    const here = RING_TEST.filter((s) => stands.some((r) => r.item.model === s.key));
    this.units = here.map((s) => visitor(s, stands));
    for (const u of this.units) this.group.add(u.bar.sprite, u.loss.sprite);
    this.group.visible = false;
  }
  prepare(pose: (key: string, moving: boolean) => void): void {
    this.group.visible = true;
    for (const { run } of this.units) {
      run.at(0);
      pose(run.spec.key, run.spec.mobile);
    }
  }
  update(host: T.Group, time: number, fire: CalderaFire): void {
    for (const u of this.units) {
      const { run, rig, bar } = u;
      run.at(time);
      const { x, z, yaw } = run.pose;
      const { root, item, action, mixer } = rig;
      root.position.set(host.position.x + x, host.position.y, host.position.z + z);
      root.rotation.y = yaw;
      const rate = run.spec.mobile ? (LAP_SPEED * (action?.getClip().duration ?? 1)) / u.stride : 1;
      mixer.setTime(time * rate);
      bar.sprite.position.copy(root.position);
      bar.sprite.position.y += item.scale + 0.48;
      if (inFlameAura(run, x * x + z * z)) {
        fire.burn(root.position.x, root.position.z, item.scale, time, time - run.lastHit);
      }
      this.readout(u, time);
    }
  }
  private readout(u: ReturnType<typeof visitor>, time: number) {
    const { run, bar, loss } = u;
    if (u.value !== run.health) {
      u.value = run.health;
      bar.draw(run.boss ? '首领免疫' : String(run.health), run.boss ? '#ffe4a8' : '#fff3d4', u.value / run.maxHealth);
      if (run.lastDamage) loss.draw(`−${run.lastDamage}`, '#ffae60');
    }
    const age = time - run.lastHit;
    loss.sprite.visible = age < 0.78;
    if (!loss.sprite.visible) return;
    loss.sprite.position.copy(bar.sprite.position);
    loss.sprite.position.y += 0.64 + age * 0.94;
    loss.sprite.material.opacity = Math.min(1, (0.78 - age) * 4);
  }
}
