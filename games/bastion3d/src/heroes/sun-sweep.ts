// World-space strokes for the one skinned blademaster. The simulation still owns hit times and areas.
import { TAU } from '@wc3dev/core';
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

/** The blades orbit more slowly than the body. Every damage pulse drives a staggered descent. */
function cyclone(r: number, pulse: number): void {
  const { x, z } = origin;
  const y = groundY(x, z);
  const elapsed = G.hero.stFull.bladestorm - G.hero.st.bladestorm;
  const k = Math.max(0, Math.min(1, elapsed * 5 + 0.22, G.hero.st.bladestorm * 5));
  const energy = k * (0.6 + 0.4 * pulse);
  RITE.seal.stand(x, y + 0.11, z, r, 1, 0.82 * energy, TONE.wind);
  RITE.wind.stand(x, y, z, r * 0.72, 3.64, 0.33 * energy, TONE.wind);
  for (let j = 0; j < 7; j++) {
    const a = (j * TAU) / 7 + elapsed * 3.46;
    const d = r * (0.67 + 0.129 * Math.sin(j * 6.8 + elapsed * 4));
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const lift = 0.49 + 0.49 * Math.cos(j * 2.36 + elapsed * 4.2);
    const py = y + 2.39 + lift * 1.65 - pulse * 0.42;
    const height = (1.92 + 0.38 * lift) * k;
    RITE.blade.stand(px, py, pz, 2.29 * k, height, energy, TONE.wind, a + Math.PI / 2, 3.73, 0.14);
    RITE.star.face(px, py - 0.1, pz, 0.42, energy, TONE.wind);
    helix(x, py - 0.26, z, a, d, -0.83, 1.8, 0.081, CHAR.gold, energy);
  }
}

function storm(yaw: number): void {
  const pulse = Math.min(1, Math.max(0, G.hero.stormNext / SKILL.bladestorm.tick));
  const r = stormRadius();
  cyclone(r, pulse);
  const y = origin.y;
  for (let i = 0; i < 3; i++) {
    origin.y = y + (i - 1) * 0.31;
    sunArc(
      i,
      origin,
      yaw + (i * TAU) / 3,
      1.67 - i * 0.28,
      r * (0.9 + 0.1 * pulse),
      0.52,
      (0.64 + 0.31 * pulse) * (1 - i * 0.32),
      0.72 + 0.27 * pulse,
    );
  }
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
