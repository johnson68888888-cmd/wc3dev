// The fallen emperor on screen: his two bodies, the one sword in his hand, the night it cuts and the stone in his
// chest.
import { mix, normalView, positionViewDirection, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { FACETS, SUNDER } from '../data/calamity-eclipse.ts';
import type { Brood } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { STONE_BURSTS } from './crystal-show.ts';
import type { FallenEmperor } from './eclipse.ts';
import { NIGHT_VIOLET } from './eclipse-show.ts';
import { calamityModel } from './files.ts';
import { seamOmen } from './firmament-show.ts';

/** Metres from the grip to where the edge begins and to the point. */
const BLADE = { root: 3.4, tip: 10.5 } as const;
const BLOWS = ['Cleave', 'Rift', 'Starfall', 'Sunder', 'Arise', 'Birth'];
/** Seconds into its clip at which a blow lets the light in him go. */
const LOOSE: Readonly<Record<string, number>> = { Cleave: 0.74, Rift: 0.92, Quills: 0.94, Starfall: 1.4, Sunder: 1.98 };

/** As painted; what is violet in the paint is stone, and light stands in it. */
function nightStone(src: T.MeshStandardMaterial, glow: ReturnType<typeof uniform<'float', number>>): T.Material {
  const m = new T.MeshStandardNodeMaterial();
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.4, side: T.DoubleSide });
  if (!map) return m;
  const { r, g, b } = texture(map).rgb;
  const stone = smoothstep(0.03, 0.24, b.sub(g)).mul(smoothstep(0.05, 0.3, b.add(r).mul(0.5)));
  // he is black against a dark field: a cold line of light keeps his outline
  const rim = normalView.dot(positionViewDirection).abs().min(1).oneMinus().pow(3);
  m.emissiveNode = mix(vec3(0.5, 0.1, 1.15), vec3(1.5, 1.2, 2.4), glow.mul(0.35).min(1))
    .mul(stone)
    .mul(glow)
    .add(vec3(0.16, 0.14, 0.3).mul(rim));
  return m;
}
export class EclipseBody {
  readonly group = new T.Group();
  private readonly glow = uniform(0.3);
  readonly fallen = new CalamityBody('N01', (src) => nightStone(src, this.glow));
  readonly god = new CalamityBody('N02', (src) => nightStone(src, this.glow));
  private readonly sword = calamityModel('W03').scene;
  private readonly root = new T.Vector3();
  private readonly tip = new T.Vector3();
  private readonly size = new T.Vector3();

  constructor() {
    this.group.add(this.sword);
    this.sword.matrixAutoUpdate = false;
    this.sword.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
        o.material = nightStone(o.material, this.glow);
    });
  }
  hide(): void {
    this.sword.visible = false;
  }
  show(m: FallenEmperor, dt: number, a: number, lag: number, s: Brood): void {
    const body = m.awake ? this.god : this.fallen;
    if (!body.show(m, dt, a, lag)) return;
    const { clip } = m;
    const t = Math.max(0, m.t - lag);
    // inside the crystal only his sword is to be seen, once its point is through
    const hidden = clip === 'Birth' && t < STONE_BURSTS;
    body.root.visible = !hidden;
    this.sword.visible = !hidden || t > 0.86;
    if (!m.down && clip !== 'Birth' && !(clip === 'Starfall' && t > 0.6 && t < 1.3)) body.mark(m, [0], 3.4);
    this.hold(body);
    this.kindle(m, t, dt);
    s.cut.follow(dt, this.root, this.tip, BLOWS.includes(clip) && !hidden);
  }
  /** The light in the stone: with every wound-up blow it rises, and it stays with each facet. */
  private kindle(m: FallenEmperor, t: number, dt: number): void {
    const { clip } = m;
    const loose = LOOSE[clip] ?? 0;
    const rise = loose && t < loose ? (t / loose) ** 2 * 1.4 : loose ? 1.8 * Math.exp(-(t - loose) * 2.5) : 0;
    const wakes = clip === 'Shroud' ? (t / 1.5) * 1.5 : clip === 'Arise' ? 2 * Math.exp(-t) : 0;
    const calm = m.down ? 0.3 * Math.exp(-m.t) : (m.awake ? 0.8 : 0.55) + 0.22 * m.facets;
    this.glow.value += (calm + rise + wakes - this.glow.value) * (1 - Math.exp(-dt * 14));
  }
  /** The sword goes where the hand is; the hand's own scale does not. */
  private hold(body: CalamityBody): void {
    body.bone('Blade');
    const bone = body.root.getObjectByName('Blade');
    if (!bone) return;
    const { sword, root, tip, size } = this;
    sword.matrix.copy(bone.matrixWorld);
    size.setFromMatrixScale(sword.matrix);
    sword.matrix.scale(size.set(1 / size.x, 1 / size.y, 1 / size.z));
    sword.matrixWorldNeedsUpdate = true;
    sword.updateMatrixWorld(true);
    root.set(0, BLADE.root, 0).applyMatrix4(sword.matrix);
    tip.set(0, BLADE.tip, 0).applyMatrix4(sword.matrix);
  }
  breathe(s: Brood, m: FallenEmperor): void {
    s.cut.draw();
    if (m.down || m.buried || (m.clip === 'Birth' && m.t < STONE_BURSTS)) return;
    const p = (m.awake ? this.god : this.fallen).bone('Chest');
    const [dx, dz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    const full = m.facets >= FACETS.full ? 0.35 : 0;
    s.air.glow(
      p.x + dx * 1.6,
      p.y + 0.6,
      p.z + dz * 1.6,
      1.3 + 0.3 * m.facets,
      NIGHT_VIOLET,
      0.12 + 0.12 * m.facets + full,
    );
    const warn = (m.t - SUNDER.warns) / (LOOSE.Sunder - SUNDER.warns);
    if (m.clip === 'Sunder' && warn > 0 && warn < 1) seamOmen(s, m, warn);
  }
}
