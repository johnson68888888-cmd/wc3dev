// A fixed damage boundary under moving ash, lava and flame. Use the clip clock, including in pause and scrubbing.
import { TAU } from '@wc3dev/core';
import { fbm, snoise, spellFamily, sstep, voronoiEdge } from '@wc3dev/render';
import {
  abs,
  attribute,
  cos,
  fract,
  materialOpacity,
  mix,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { FLAME_AURA } from '../data/caldera.ts';
import { glowLine, runeRing, turnOf } from '../heroes/spell-ink.ts';

type F = T.Node<'float'>;
const cinder = (k: F) =>
  mix(vec3(0.82, 0.024, 0.001), vec3(1.55, 0.33, 0.008), smoothstep(0.02, 0.7, k)).add(
    vec3(1.3, 1.09, 0.46).mul(smoothstep(0.64, 1.38, k)),
  );

// Shear and erode both edges of each tongue. Keep dark red tips and a compact, hot base even when jets overlap.
function lavaJet(time: F) {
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
  return vec4(cinder(glow).mul(body.add(0.32)).mul(intensity), 0);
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
function crown(time: F, heat: F, violent: boolean) {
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
  return vec4(cinder(k).mul(k.add(0.36)).mul(alpha), 0);
}

function smoke() {
  const s = attribute<'vec2'>('aSeed');
  const p = uv().mul(2).sub(1);
  const n = fbm(vec3(p.mul(1.6), s.x.add(s.y.mul(1.6))));
  const body = sstep(0.91, 0.2, p.length().add(n.mul(0.37))).mul(sstep(1, 0.86, p.length()));
  const ember = sstep(0.34, 0, s.y).mul(smoothstep(-0.6, 0.5, n));
  const color = mix(vec3(0.035, 0.026, 0.024).mul(n.add(1.13)), vec3(0.44, 0.065, 0.01), ember);
  return vec4(color, body.mul(s.y.oneMinus()).mul(0.76));
}

function falloff() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Fire sprites need Canvas 2D');
  const fade = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.19, '#ffffffa0');
  fade.addColorStop(0.53, '#ffffff38');
  fade.addColorStop(1, '#ffffff00');
  c.fillStyle = fade;
  c.fillRect(0, 0, 96, 96);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function shade(layer: T.Node<'vec4'>) {
  return vec4(layer.rgb.mul(layer.a), layer.a);
}

type Layer = 'seal' | 'flame' | 'crest' | 'jet' | 'smoke' | 'glow' | 'ground';

/** One premultiplied pipeline. Smoke and ground cover the scene, flame and sparks add light without occlusion. */
export class FurnaceInk {
  readonly time = uniform(0);
  readonly heat = uniform(1);
  readonly crestHeat = uniform(1);
  private readonly soft = falloff();
  private readonly layers = this.family(this.soft);

  private family(map: T.Texture) {
    return spellFamily({
      seal: () => shade(calderaSeal(this.time, this.heat)),
      flame: () => crown(this.time, this.heat, false),
      crest: () => crown(this.time, this.crestHeat, true),
      jet: () => lavaJet(this.time),
      smoke: () => shade(smoke()),
      glow: () => vec4(attribute<'vec3'>('aTint').mul(texture(map).a), 0),
      ground: () => {
        const mark = texture(map);
        return vec4(mark.rgb.mul(mark.a).mul(materialOpacity), mark.a);
      },
    });
  }

  material(geo: T.BufferGeometry, count: number, kind: Layer, map?: T.Texture): T.MeshBasicNodeMaterial {
    if (!geo.hasAttribute('aSeed'))
      geo.setAttribute('aSeed', new T.InstancedBufferAttribute(new Float32Array(count * 2), 2));
    geo.setAttribute('aTint', new T.InstancedBufferAttribute(new Float32Array(count * 3), 3));
    const data = attribute<'vec2'>('aSeed', 'vec2');
    const mat = (map ? this.family(map) : this.layers)[kind]({ t: data.y, seed: data.x });
    mat.polygonOffset = false;
    return mat;
  }

  surface(geo: T.BufferGeometry, kind: Layer, count = 1, map?: T.Texture) {
    return new T.InstancedMesh(geo, this.material(geo, count, kind, map), count);
  }
}
