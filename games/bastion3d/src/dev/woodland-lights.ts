// Clocked material masks and bone sockets for the Thornwood collection, only loaded in the model lab.
import { max, smoothstep, texture, uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { plumeMap } from './canyon-hit.ts';

const channels: Record<string, string> = {
  'crown-stag': 'red',
  'tomb-oak': 'cyan',
  'antler-stone': 'red',
  'web-spider': 'violet',
  'spider-brood': 'violet',
  'iron-stag-beetle': 'green',
  'tusk-boar': 'red',
  'resin-jar': 'amber',
  'amber-staff': 'amber',
};
let soft: T.CanvasTexture | undefined;
function halo(root: T.Group, name: string, color: number, width: number) {
  const mount = root.getObjectByName(name);
  if (!mount) throw Error(`Missing light socket ${name}`);
  soft ??= plumeMap();
  const glow = new T.Sprite(
    new T.SpriteMaterial({ map: soft, color, depthWrite: false, blending: T.AdditiveBlending }),
  );
  mount.add(glow);
  const axes = new T.Vector3();
  mount.getWorldScale(axes);
  const size = (root.scale.x * width) / Math.max(0.00001, axes.x);
  return (gain: number) => {
    glow.visible = gain > 0.01;
    glow.material.opacity = Math.min(1, gain);
    glow.scale.setScalar(size * (0.77 + 0.29 * gain));
  };
}
function resin(root: T.Group) {
  const mat = new T.MeshStandardMaterial({ color: 0xbe6215, emissive: 0x9f3302, roughness: 0.16 });
  const a = new T.Vector3(0.355, 0.187, 0.003);
  const b = new T.Vector3(0.34, 0.11, 0.044);
  const path = new T.QuadraticBezierCurve3(a, new T.Vector3(0.371, 0.175, 0.006), new T.Vector3(0.368, 0.111, 0.016));
  const drop = new T.Mesh(new T.SphereGeometry(0.0075, 12, 10), mat);
  const pool = new T.Mesh(new T.CylinderGeometry(0.058, 0.056, 0.012, 36), mat);
  pool.position.copy(b);
  const ripple = new T.Mesh(new T.TorusGeometry(0.019, 0.0009, 6, 28), mat);
  ripple.rotation.x = Math.PI / 2;
  ripple.position.set(0.368, 0.117, 0.016);
  root.add(drop, pool, ripple, new T.Mesh(new T.TubeGeometry(path, 12, 0.0064, 10, false), mat));
  return (time: number) => {
    const t = (time * 1.31) % 1;
    path.getPoint(0.06 + 0.87 * t * t, drop.position);
    drop.scale.y = 1 + 0.66 * t;
    ripple.scale.setScalar(0.11 + 0.89 * ((t + 0.06) % 1));
    mat.emissiveIntensity = 0.32 + 0.073 * Math.sin(time * 4.2);
  };
}
const swell = (x: number, center: number, width: number) => Math.exp(-(((x - center) / width) ** 2));

/** The resting heart: beats a second, and where in each the first stroke peaks. */
export const PULSE = { rate: 0.87, peak: 0.26 } as const;

/** The crowned stag's heart: a double beat at rest, quickening through the windup and peaking on the blow. */
export function heartbeat(time: number, phase: number): number {
  const t = (time * PULSE.rate) % 1;
  return (
    0.48 +
    0.35 * swell(t, PULSE.peak, 0.061) +
    0.21 * swell(t, 0.45, 0.055) +
    0.86 * swell(phase, 0.36, 0.122) +
    1.54 * swell(phase, STRIKE_PHASE, 0.041)
  );
}

function heart(root: T.Group) {
  const glow = halo(root, 'HeartCore', 0xff2814, 0.115);
  const left = halo(root, 'Redspark_L', 0xff250e, 0.034);
  const right = halo(root, 'Redspark_R', 0xff250e, 0.034);
  return (time: number, phase: number) => {
    const k = heartbeat(time, phase);
    glow(k);
    left(k * 0.62);
    right(k * 0.62);
  };
}

function prayer(root: T.Group) {
  const gem = halo(root, 'Amber', 0xffae31, 0.158);
  const palm = halo(root, 'PalmLight', 0xffce61, 0.195);
  const from = root.getObjectByName('Amber');
  const to = root.getObjectByName('PalmLight');
  if (!from || !to) throw Error('Missing staff or palm');
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(0.0052, 5, 4),
    new T.MeshBasicMaterial({ color: 0xffda7e }),
    24,
  );
  dots.frustumCulled = false;
  root.add(dots);
  const start = new T.Vector3();
  const end = new T.Vector3();
  const pos = new T.Vector3();
  const m = new T.Matrix4();
  return (time: number, t: number) => {
    const cast = swell(t, 0.37, 0.15);
    gem(0.38 + 0.11 * Math.sin(3.7 * time) + 0.61 * cast);
    palm(cast * 0.45 + swell(t, STRIKE_PHASE, 0.077));
    dots.visible = cast > 0.03;
    if (!dots.visible) return;
    root.worldToLocal(from.getWorldPosition(start));
    root.worldToLocal(to.getWorldPosition(end));
    for (let j = 0; j < dots.count; j++) {
      const f = (t * 3.84 + j * 0.417) % 1;
      const angle = 3.56 * f + j * 2.4;
      pos.lerpVectors(start, end, f);
      const r = 0.058 * Math.sin(Math.PI * f);
      pos.x += Math.sin(angle) * r;
      pos.y += Math.cos(angle) * r;
      pos.z += 1.27 * r;
      const size = cast * (0.48 + (j % 5) * 0.21);
      dots.setMatrixAt(j, m.makeScale(size, size, size).setPosition(pos));
    }
    dots.instanceMatrix.needsUpdate = true;
  };
}

function threshold(tone: string) {
  return tone === 'amber' ? 0.52 : tone === 'cyan' ? 0.115 : 0.2;
}
function lightMask(c: T.Node<'vec3'>, tone: string) {
  if (tone === 'red') return c.r.sub(max(c.g, c.b).mul(1.6));
  if (tone === 'violet') return c.b.sub(c.g.mul(1.45));
  if (tone === 'cyan') return max(c.b, c.g).sub(c.r.mul(1.65));
  if (tone === 'green') return c.g.sub(c.b.mul(1.1));
  return c.r.sub(c.b.mul(3)).mul(smoothstep(0.075, 0.31, c.g));
}

export class WoodlandLights {
  private readonly light = uniform(1);
  private readonly animate?: (time: number, phase: number) => void;

  constructor(root: T.Group, key: string) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
      const tone = key === 'ivory-priestess' && !(o instanceof T.SkinnedMesh) ? 'amber' : channels[key];
      if (!tone || !o.material.map) return;
      const m = new T.MeshStandardNodeMaterial();
      m.copy(o.material);
      // the beetle's plates are polished chitin: tighter highlights than the bark and fur beside it
      if (key === 'iron-stag-beetle') m.roughness *= 0.55;
      const c = texture(o.material.map).rgb;
      const mask = lightMask(c, tone);
      const edge = threshold(tone);
      m.emissiveNode = c.mul(smoothstep(edge, edge + 0.21, mask)).mul(this.light);
      o.material = m;
    });
    if (key === 'crown-stag') this.animate = heart(root);
    if (key === 'ivory-priestess') this.animate = prayer(root);
    if (key === 'resin-works') this.animate = resin(root);
  }

  update(time: number, phase: number): void {
    this.light.value = 1.42 + 0.22 * Math.sin(time * 2.65) + 0.9 * swell(phase, STRIKE_PHASE, 0.057);
    this.animate?.(time, phase);
  }
}
