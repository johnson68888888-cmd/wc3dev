// A fixed damage boundary under moving ash, lava and flame. Use the clip clock, including in pause and scrubbing.
import { TAU } from '@wc3dev/core';
import { fbm, snoise, sstep, voronoiEdge } from '@wc3dev/render';
import { abs, attribute, cos, fract, mix, sin, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { FLAME_AURA } from '../data/caldera.ts';
import { glowLine, runeRing, turnOf } from '../heroes/spell-ink.ts';

type F = T.Node<'float'>;
const cinder = (k: F) =>
  mix(vec3(0.82, 0.024, 0.001), vec3(1.55, 0.33, 0.008), smoothstep(0.02, 0.7, k)).add(
    vec3(1.3, 1.09, 0.46).mul(smoothstep(0.64, 1.38, k)),
  );

export function lavaInk(layer: T.Node<'vec4'>, additive = false): T.MeshBasicNodeMaterial {
  const mat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide });
  mat.forceSinglePass = true;
  if (additive) mat.blending = T.AdditiveBlending;
  mat.colorNode = layer;
  return mat;
}

// Shear and erode both edges of each tongue. Keep dark red tips and a compact, hot base even when jets overlap.
export function lavaJet(time: F): T.MeshBasicNodeMaterial {
  const { x: seed, y: heat } = attribute<'vec2'>('aSeed');
  const y = uv().y;
  const x = uv().x.sub(0.5).mul(2);
  const up = y.mul(3.64).sub(time.mul(3.9));
  const eddy = fbm(vec3(x.mul(1.65), up.mul(0.68), seed));
  const wave = sin(up.mul(1.46).add(seed)).mul(0.34).add(eddy.mul(0.91));
  const side = x.add(wave.mul(y.add(0.08)));
  const tears = snoise(vec3(side.mul(4.26), up.mul(1.28), seed.add(eddy.mul(0.93))));
  const edge = side.abs().mul(1.24).add(y.mul(1.11)).sub(eddy.mul(0.42)).add(tears.mul(0.28));
  const body = sstep(1.04, 0.25, edge);
  const fade = sstep(1, 0.72, abs(x))
    .mul(sstep(1, 0.66, y))
    .mul(smoothstep(0, 0.21, y));
  const glow = body.mul(0.89).add(heat.mul(0.25));
  const intensity = smoothstep(0.04, 0.64, body).mul(fade).mul(0.65);
  return lavaInk(vec4(cinder(glow).mul(body.add(0.32)), intensity), true);
}

// The underpainting is translucent soot. Light moves through the cracks and concentrates along the outer lip.
function calderaSeal(time: F, heat: F) {
  const p = uv().sub(0.5).mul(2.32);
  const r = p.length();
  const turn = turnOf(p);
  const angle = turn.mul(TAU);
  const n = fbm(vec3(p.mul(4), time.mul(0.3)));
  const grit = snoise(vec3(p.mul(24), time.mul(0.46)));
  const bank = r.sub(0.97).add(n.mul(0.07)).add(grit.mul(0.014));
  const veins = voronoiEdge(p.mul(5.1).add(n.mul(0.42)).add(grit.mul(0.063)));
  const flow = sin(angle.mul(5).add(time.mul(2.65)).sub(r.mul(8)).add(n.mul(3.4)))
    .mul(0.5)
    .add(0.5);
  const pulse = fract(time.div(FLAME_AURA.interval));
  const front = glowLine(r.sub(pulse), 0.057).mul(pulse.oneMinus()).mul(0.53);
  const cracks = sstep(0.052, 0, veins)
    .mul(flow.mul(0.65).add(0.21).add(front))
    .mul(sstep(0.99, 0.61, r));
  const runes = runeRing(turn.add(time.mul(0.019)), r.sub(0.819).div(0.068), 28, 2.5);
  const brand = runes
    .mul(0.88)
    .add(glowLine(r.sub(0.719), 0.006).mul(0.48))
    .mul(flow.mul(0.46).add(0.55));
  const lip = glowLine(bank, 0.036)
    .mul(flow.add(0.38))
    .add(glowLine(r.sub(1), 0.01).mul(0.81));
  const k = lip.add(brand).add(cracks).add(front.mul(0.34)).mul(heat);
  const soot = sstep(1.085, 0.93, r.add(n.mul(0.075))).mul(n.mul(0.26).add(0.48));
  const bed = vec3(0.058, 0.004, 0.002).add(vec3(0.17, 0.017, 0.001).mul(flow).mul(heat));
  return vec4(
    bed.add(cinder(k).mul(k)),
    soot
      .add(k)
      .saturate()
      .mul(sstep(1.15, 1.02, r)),
  );
}

// A seamless cylinder. Erode twice, first for the heaving body, then for the fine tongues breaking loose.
export function flameCrown(time: F, heat: F, violent = false): T.Mesh<T.CylinderGeometry, T.MeshBasicNodeMaterial> {
  const v = uv().y;
  const a = uv()
    .x.mul(TAU)
    .add(time.mul(violent ? 0.28 : 0.44))
    .add(v.mul(0.24));
  const axis = vec2(cos(a), sin(a));
  const stream = v.mul(2.41).sub(time.mul(violent ? 4.9 : 2.63));
  const current = fbm(vec3(axis.mul(11), stream));
  const grain = snoise(vec3(axis.mul(31).add(current.mul(1.45)), stream.mul(1.68)));
  const plume = current
    .mul(0.68)
    .add(grain.mul(0.29))
    .add(sin(a.mul(8).sub(time)).mul(0.135));
  const k = plume.add(violent ? 0.82 : 0.53).sub(v.mul(1.22));
  const alpha = smoothstep(0.015, 0.34, k)
    .mul(sstep(1, 0.62, v))
    .mul(heat);
  const mat = lavaInk(vec4(cinder(k).mul(k.add(0.36)), alpha), true);
  const geo = new T.CylinderGeometry(violent ? 1.08 : 0.925, 1, 1, 128, 1, true).translate(0, 0.5, 0);
  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = 4;
  return mesh;
}

export class CalderaAura {
  readonly root = new T.Group();
  readonly time = uniform(0);
  private readonly heat = uniform(1);
  private readonly flames = flameCrown(this.time, this.heat);
  private readonly seal = new T.Mesh(new T.PlaneGeometry(), lavaInk(calderaSeal(this.time, this.heat)));
  private radius = 1;

  constructor() {
    this.seal.rotation.x = -Math.PI / 2;
    this.seal.position.y = 0.006;
    this.seal.renderOrder = 1;
    this.root.add(this.seal, this.flames);
  }
  fit(scale: number): void {
    this.radius = FLAME_AURA.radius / scale;
    this.seal.scale.setScalar(2.32 * this.radius);
  }
  update(t: number, emphasis: number): void {
    this.time.value = t;
    this.heat.value = emphasis * (0.84 + 0.16 * Math.cos((TAU * t) / FLAME_AURA.interval));
    this.flames.scale.set(this.radius, 0.174 * emphasis, this.radius);
  }
}
