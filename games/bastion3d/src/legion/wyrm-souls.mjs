// Horde combat • wyrm-souls

import { fbm, spellFamily } from '@wc3dev/render';
import { clone as cloneSpirit } from 'three/addons/utils/SkeletonUtils.js';
import {
  float,
  normalView,
  positionViewDirection,
  positionLocal as solidPosition,
  smoothstep as step,
  vec3 as v3,
  vec4 as v4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { bell, ease, ink, mixV, vector } from './geometry.mjs';
import { curve, fx, sheets } from './oak-fx.mjs';
import { BREATH, TONGUE } from './oak-sheet.mjs';
import { arena, noise, parse, sat } from './stage.mjs';
import { wingSpan } from './timing.mjs';
import { abyssClock } from './wyrm-rift.mjs';

const soulActors = [];
const looseSouls = [];

let soulsLoading;

// The wraith's actual skinned arms, fingers and trailing cloth carry the silhouette as it tears free.
function summonSouls() {
  if (soulsLoading) return soulsLoading;
  soulsLoading = parse().then(({ scene, animations }) => {
    const body = cloneSpirit(scene);
    const clip = T.AnimationClip.findByName(animations, 'Cast');
    const mat = spellFamily({
      spirit: () => {
        const rim = normalView.dot(positionViewDirection).abs().oneMinus().pow(1.47);
        const fleck = fbm(v3(solidPosition.xy.mul(8), solidPosition.z.mul(7).sub(abyssClock.mul(1.9))));
        const strands = step(-0.22, 0.3, fleck).mul(0.45);
        return v4(
          v3(0.13, 0.61, 1.04)
            .mul(rim.mul(0.84).add(strands))
            .add(v3(0.031, 0.119, 0.313)),
          float(0.59),
        );
      },
    }).spirit({ t: 0, seed: 0 });
    mat.side = T.FrontSide;
    mat.polygonOffset = false;
    body.traverse((m) => {
      if (m.isMesh) {
        m.material = mat;
        m.frustumCulled = false;
        m.renderOrder = 7;
        m.castShadow = m.receiveShadow = false;
      }
    });
    for (let i = 0; i < 13; i++) {
      const model = i ? cloneSpirit(body) : body;
      const mixer = new T.AnimationMixer(model);
      const spell = mixer.clipAction(clip);
      spell.play();
      model.visible = false;
      arena.add(model);
      const group = i < 5 ? soulActors : looseSouls;
      group.push({ model, mixer, duration: clip.duration });
    }
  });
}

function drawLost(c, drill, t, heart) {
  if (!drill || t < c.s.drawAt || t > c.s.burstAt + 1.28) return;
  const burst = t - c.s.burstAt;
  for (let j = 0; j < Math.min(soulActors.length, drill.states.length); j++) {
    const state = drill.states[j];
    const q = c.floor(state.x, state.z);
    if (!state.hp || q.distanceTo(c.land) > c.s.reach + 0.03) continue;
    const { model, mixer, duration } = soulActors[j];
    const release = c.s.drawAt + 0.173 * j;
    const span = 0.81 + 0.036 * (j % 3);
    const u = sat((t - release) / span);
    const w = ease((u - 0.38) / 0.62);
    const k = j * 2.399 + 0.32;
    const drift = vector(Math.sin(k), 0, Math.cos(k));
    const escapePhase = (burst - 0.048 * j) / (0.82 + 0.065 * j);
    if (u <= 0 || (u >= 1 && (escapePhase <= 0 || escapePhase >= 1))) continue;
    const life = soulLife(burst, u, escapePhase);
    if (life < 0.015) continue;
    q.y += state.y + 0.51;
    const path = soulPath(burst, heart, drift, j, q, k);
    const phase = burst < 0 ? u : escapePhase;
    const dest = path(phase);
    model.visible = true;
    model.position.copy(dest);
    model.rotation.set(
      -0.21 - 0.47 * w,
      c.a.turn + 1.75 + Math.sin(t * 4.4 + k) * 0.62,
      0.45 * Math.sin(t * 5.2 + k),
      'YXZ',
    );
    const scale = (1.64 * life) / model.userData.rigHeight;
    model.scale.set(scale, scale * (1 + 0.32 * phase), scale);
    mixer.setTime(duration * (0.12 + 0.63 * phase + 0.069 * Math.sin(11 * t + j)));
    model.updateMatrixWorld(true);
    spiritTrail(path, phase, burst, j, life, u, q, dest);
  }
}

function soulLife(burst, u, escapePhase) {
  return burst < 0 ? bell(u, 0, 0.13, 0.68, 0.94) : bell(escapePhase, 0, 0.12, 0.49, 1) * 0.72;
}

function soulPath(burst, heart, drift, j, q, k) {
  return (f) => {
    if (burst >= 0) {
      const v = heart.clone().addScaledVector(drift, (1 - (1 - f) ** 2) * (4.1 + 0.35 * j));
      v.y += f * (3 + j * 0.37) + 1.48 * Math.sin(f * Math.PI);
      return v;
    }
    const v = mixV(q, heart, ease((f - 0.31) / 0.69));
    const a = k + f * 1.6;
    const h = Math.sin(f * Math.PI);
    v.y += h * (1.82 + 1.14 * (j % 3));
    v.x += Math.sin(a) * h * 1.65;
    v.z += ([-0.72, 1.27, -0.26, 0.72, 1.25][j] + Math.cos(a) * 0.38) * h * 2.13;
    return v;
  };
}

function spiritTrail(path, phase, burst, j, life, u, q, dest) {
  const plume = (f) => path(Math.max(0, phase - f * (burst < 0 ? 0.48 : 0.19)));
  sheets.plume(BREATH, 11 + j, 0.25, [0.11, 0.51, 1.18], 15, plume, (f) => life * (0.68 - 0.63 * f));
  if (burst < 0) {
    curve((f) => path(f * u), 0, 1, 13, 0.047, [0.25, 0.81, 1.25], 0, 0.31);
    fx.vapour(q, 0.98 * life, j, 0.29 + 0.55 * u, [0.113, 0.38, 0.64]);
  }
  fx.spark(dest, 0.86 * life, 0.6, [0.16, 0.82, 1]);
}

// A sustained spectral fan on either side of the spine. The original animal is wingless.
function phantomWings(c, t) {
  const spread = wingSpan(c.s, t);
  if (spread < 0.01) return;
  const root = c.P('Back0');
  const solo = c.solo;
  for (const sign of [-1, 1]) {
    const wing = sign === 1 ? [0.147, 0.25, 0.94] : [0.53, 0.063, 1];
    const vane = (v, f) => {
      const beat = Math.sin(3.1 * t - 0.86 * f);
      const s = Math.sin(f * Math.PI);
      const along = -(2.88 + 1.64 * v) * f - 0.58 * s - 0.36 * Math.sin(v * 14) * f;
      const p = root.clone().addScaledVector(c.fw, along * spread);
      p.addScaledVector(c.side, sign * spread * ((6.21 - 2.66 * v) * f + 0.22 * beat * s));
      p.y += spread * (f * (4.31 - 5.18 * v) + 1.28 * s + 0.32 * f * beat + 0.19 * Math.sin(v * 19) * f);
      return p;
    };
    for (let j = 0; j < (solo ? 9 : 5); j++) {
      const v = j / (solo ? 8 : 4);
      const arc = (f) => vane(v, f);
      const strength = spread * (1 - 0.64 * v);
      sheets.plume(
        TONGUE,
        5 + j,
        0.31 + 0.15 * Math.sin(t * 4 + j),
        ink(wing, 0.47 * strength),
        13,
        arc,
        (f) => spread * (0.28 + Math.sin(f * Math.PI) * 0.97),
      );
      if (!(j % 2))
        sheets.plume(BREATH, j, 0.26, ink(wing, strength * 0.61), 15, arc, (f) => 0.21 * spread * (1 - f * f));
      const u = (noise(j + 2) + t * 0.64) % 1;
      const p = arc(u);
      fx.spark(p, 0.11, 1.59 * strength, wing);
    }
  }
}

export { drawLost, looseSouls, phantomWings, soulActors, summonSouls };
