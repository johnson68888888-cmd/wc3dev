// Clocked material masks and bone sockets for the Thornwood collection.
import { dot, max, smoothstep, texture, uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { halo, StagHeart, swell } from './woodland-heart.ts';

const channels: Record<string, string> = {
  'tomb-oak': 'cyan',
  'antler-stone': 'red',
  'web-spider': 'violet',
  'spider-brood': 'violet',
  'iron-stag-beetle': 'green',
  'tusk-boar': 'red',
  'resin-jar': 'amber',
  'amber-staff': 'amber',
};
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

/** What shines on a model: colour · `by` + max(green, blue) · `cool`, from `edge` up. Numbers, so that the creatures
 *  share one shader. */
const SHINE: Record<string, { by: [number, number, number]; cool: number; edge: number }> = {
  red: { by: [1, 0, 0], cool: -1.6, edge: 0.2 },
  violet: { by: [0, -1.45, 1], cool: 0, edge: 0.2 },
  cyan: { by: [-1.65, 0, 0], cool: 1, edge: 0.115 },
  green: { by: [0, 1, -1.1], cool: 0, edge: 0.2 },
};
function shine(c: T.Node<'vec3'>, tone: string) {
  const of = SHINE[tone];
  if (!of) return smoothstep(0.52, 0.73, c.r.sub(c.b.mul(3)).mul(smoothstep(0.075, 0.31, c.g)));
  const mask = dot(c, uniform(new T.Vector3(...of.by))).add(max(c.g, c.b).mul(uniform(of.cool)));
  const edge = uniform(of.edge);
  return smoothstep(edge, edge.add(0.21), mask);
}

export class WoodlandLights {
  private readonly light = uniform(1);
  private readonly stag?: StagHeart;
  private readonly animate?: (time: number, phase: number) => void;

  constructor(root: T.Group, key: string) {
    if (key === 'crown-stag') {
      this.stag = new StagHeart(root);
      return;
    }
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
      const tone = key === 'ivory-priestess' && !(o instanceof T.SkinnedMesh) ? 'amber' : channels[key];
      if (!tone || !o.material.map) return;
      const m = new T.MeshStandardNodeMaterial();
      m.copy(o.material);
      // the beetle's plates are polished chitin: tighter highlights than the bark and fur beside it
      if (key === 'iron-stag-beetle') m.roughness *= 0.55;
      const c = texture(o.material.map).rgb;
      m.emissiveNode = c.mul(shine(c, tone)).mul(this.light);
      o.material = m;
    });
    if (key === 'ivory-priestess') this.animate = prayer(root);
    if (key === 'resin-works') this.animate = resin(root);
  }

  update(time: number, phase: number): void {
    this.stag?.update(time, phase);
    this.light.value = 1.42 + 0.22 * Math.sin(time * 2.65) + 0.9 * swell(phase, STRIKE_PHASE, 0.057);
    this.animate?.(time, phase);
  }
}
