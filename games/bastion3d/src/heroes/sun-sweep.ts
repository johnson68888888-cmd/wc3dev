// World-space strokes for the one skinned blademaster. The simulation still owns hit times and areas.
import { emit } from '@wc3dev/render';
import { type Object3D, Vector3 } from 'three/webgpu';
import { SKILL } from '../data/skills.ts';
import { FX } from '../fx/particles.ts';
import { RITE } from '../fx/ritual-batch.ts';
import { TONE } from '../fx/ritual-mats.ts';
import { CHAR, helix } from '../fx/ritual-motion.ts';
import { HERO_ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { stormRadius } from './blade-skills.ts';
import type { HeroGlbAnim } from './hero-glb-anim.ts';
import { heroCastMode, heroCastTime } from './hero-view.ts';
import { sunArc, sunDash } from './sun-brush.ts';

const start = new Vector3();
const end = new Vector3();
const origin = new Vector3();
const tip = new Vector3();
const light = new Vector3();

export function startSunDash(x: number, z: number, tx: number, tz: number): void {
  start.set(x, groundY(x, z) + 1.14, z);
  end.set(tx, groundY(tx, tz) + 1.14, tz);
}

function edge(socket: Object3D): void {
  for (let k = 0; k < 12; k++) {
    const u = (k * 0.618) % 1;
    light.set(0, 0.58 + u * 0.71, 0).applyMatrix4(socket.matrixWorld);
    emit(
      FX.sparks,
      light.x,
      light.y,
      light.z,
      Math.cos(k) * 1.6,
      1 + u * 1.8,
      Math.sin(k) * 1.6,
      0.19 + u * 0.2,
      0.135 - u * 0.061,
    );
  }
}

/** Pull embers into the stroke. The strongest light follows the tip, with a short echo on each damage beat. */
function cyclone(yaw: number, r: number, pulse: number): void {
  const { x, y, z } = origin;
  const age = G.hero.stFull.bladestorm - G.hero.st.bladestorm;
  const k = Math.max(0, Math.min(1, age * 6 + 0.24, G.hero.st.bladestorm * 5));
  const a = yaw - 0.17;
  const px = x + Math.sin(a) * r * 0.945;
  const pz = z + Math.cos(a) * r * 0.945;
  RITE.star.face(px, y, pz, 0.86 + 0.71 * pulse, k, TONE.wind);
  for (let j = 0; j < 4; j++) {
    const u = (age * 1.87 + j * 0.26) % 1;
    const start = a - j * 0.41;
    const d = r * (1 - 0.36 * u);
    helix(x, y + 0.19 - j * 0.21, z, start, d, 1.72 * u - 0.67, 1.45 + j * 0.37, 0.068, CHAR.gold, k * (1 - u) * 0.81);
  }
  const echo = k * pulse ** 2;
  if (echo > 0.015) {
    RITE.blade.stand(
      x + Math.sin(a) * r * 0.42,
      y,
      z + Math.cos(a) * r * 0.42,
      2.26 * echo,
      r * 0.52,
      echo,
      TONE.wind,
      a,
      1.52,
    );
    for (let j = 0; j < 8; j++) {
      const b = a - j * 0.167;
      const d = r * (1 - j * 0.026);
      const sx = x + Math.sin(b) * d;
      const sz = z + Math.cos(b) * d;
      RITE.column.link(sx, y, sz, sx - Math.cos(b) * 1.9, y + 0.36, sz + Math.sin(b) * 1.9, 0.11, echo, TONE.wind);
    }
  }
}

function storm(yaw: number): void {
  const pulse = Math.min(1, Math.max(0, G.hero.stormNext / SKILL.bladestorm.tick));
  const r = stormRadius();
  cyclone(yaw, r, pulse);
  const power = pulse ** 2;
  sunArc(0, origin, yaw, 2.46 + 0.87 * pulse, r, 0.84, 1.03 + power * 0.48, 0.92);
  sunArc(1, origin, yaw - 0.14, 1.87, r * 0.72, -0.61, 0.63, 0.56);
  sunArc(2, origin, yaw + Math.PI, 1.75, r * 0.84, -1.32, 0.74, 0.59 * power);
}

function sweep(yaw: number, delta: number, radius: number): void {
  const t = Math.min(1, Math.max(0, (delta + 0.155) / 0.286));
  const fade = Math.min(1, Math.max(0, (0.38 - delta) / 0.225));
  const angle = 3.36 * t * t * (3 - 2 * t);
  sunArc(0, origin, yaw, angle, radius, 0.36 * angle, 0.98 * fade, fade);
  sunArc(1, origin, yaw - 0.09 * angle, angle * 0.76, radius * 0.83, 0.29 * angle, 0.28 * fade, 0.74 * fade);
}

/** Capture the actual tip after both mixer layers, so the leading edge follows the model during blends. */
export function sunTrail(root: Object3D, socket: Object3D, hit: number): (anim: HeroGlbAnim, dt: number) => void {
  let flashed = false;
  return (anim, dt) => {
    socket.updateWorldMatrix(true, false);
    tip.set(0, 1.29, 0).applyMatrix4(socket.matrixWorld);
    origin.copy(root.position);
    origin.y = tip.y;
    const yaw = Math.atan2(tip.x - origin.x, tip.z - origin.z);
    const delta = anim.t[anim.cur] - hit;
    const attack = anim.cur === anim.idx.Attack;
    if (!attack || delta < 0) flashed = false;
    if (attack && delta >= -0.155 && delta < 0.38) {
      sweep(yaw, delta, origin.distanceTo(tip));
      if (!flashed && delta >= 0 && dt > 0) {
        edge(socket);
        flashed = true;
      }
    } else if (anim.cur === anim.idx.Spin) storm(yaw);
    else if (anim.cur === anim.idx.Cast) castStroke(root, yaw);
  };
}

function castStroke(root: Object3D, yaw: number): void {
  const t = heroCastTime();
  if (heroCastMode() === HERO_ANIM.dash) {
    sunDash(start, end, t / 0.36, SKILL.dash.width);
    for (let i = 0; i < 7; i++) {
      const u = i / 7;
      const f = Math.max(0, 1 - Math.abs(t * 3 - u) * 1.44);
      light.lerpVectors(start, end, u);
      RITE.star.face(light.x, light.y + 0.47 * Math.sin(i * 3.68), light.z, 0.98, f, TONE.wind);
    }
  } else {
    origin.y = root.position.y + 0.25 + t * 0.95;
    sunArc(0, origin, yaw + t * 10, 4.7, 1.65 - t, 1.15, 0.56, Math.sin(Math.PI * Math.min(1, t / 0.55)));
  }
}
