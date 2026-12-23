// The fallen emperor on screen: his two bodies, the one sword in his hand, the night it cuts and the stone in his
// chest.
import { float, mix, normalView, positionViewDirection, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { FACETS, GROWN, SUNDER } from '../data/calamity-eclipse.ts';
import { SUNFALL } from '../data/calamity-sun.ts';
import type { Brood } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { CORONA, jut, NIGHT_VIOLET, unit } from './crags.ts';
import { STONE_BURSTS } from './crystal-show.ts';
import type { FallenEmperor } from './eclipse.ts';
import { calamityModel } from './files.ts';
import { seamOmen } from './firmament-show.ts';
import { BRAND, sheath } from './sun-fire.ts';
import { sheathInk } from './sun-ink.ts';

/** Seconds into the second half of his waking at which the sun lets him go. */
const BURSTS = 0.28;
/** The sun has swallowed him in the first half. */
const SWALLOWED = 2.28;
/** Awake his sword is as many times as thick and as long. */
const BRANDED = [1.18, 1.32] as const;
const BLOWS = ['Cleave', 'Rift', 'Starfall', 'Sunder', 'Arise', 'Birth', 'Reap', 'Flash', 'Pyre', 'Fall'];
/** Seconds into its clip at which a blow lets the light in him go. */
const LOOSE: Readonly<Record<string, number>> = {
  Cleave: 0.74,
  Rift: 0.92,
  Quills: 0.94,
  Starfall: 1.4,
  Sunder: 1.98,
  Reap: 0.6,
  Flash: 0.5,
  Pyre: 0.9,
  Blades: 0.8,
  Fall: 2.3,
};

type Dial = ReturnType<typeof uniform<'float', number>>;
/** As painted; what is violet in the paint is stone, and light stands in it. With `sun` 1 it is black as his sun, and
 *  the light is the gold of its corona. */
function nightStone(
  src: T.MeshStandardMaterial,
  glow: Dial,
  sun: T.Node<'float'>,
  hot: T.Node<'float'> = float(0),
): T.Material {
  const m = new T.MeshStandardNodeMaterial();
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.4, side: T.DoubleSide });
  if (!map) return m;
  // told apart on a blurred picture: the grain of the paint would glitter
  const { r, g, b } = texture(map).bias(float(1.5)).rgb;
  const stone = smoothstep(0.03, 0.24, b.sub(g)).mul(smoothstep(0.05, 0.3, b.add(r).mul(0.5)));
  // he is black against a dark field: a line of light keeps his outline
  const graze = normalView.dot(positionViewDirection).abs().min(1).oneMinus();
  const rim = graze.mul(graze).mul(graze);
  const night = mix(vec3(0.5, 0.1, 1.15), vec3(1.5, 1.2, 2.4), glow.mul(0.35).min(1)).mul(stone);
  const day = mix(vec3(1.25, 0.34, 0.03), vec3(2.6, 1.7, 0.7), glow.mul(0.35).min(1)).mul(stone.mul(0.05));
  // awake he is black, and only his sword burns
  m.colorNode = texture(map).rgb.mul(sun.mul(-0.66).add(1));
  m.emissiveNode = mix(night, day, sun)
    .mul(glow)
    .add(mix(vec3(0.16, 0.14, 0.3), vec3(0.17, 0.06, 0.015), sun).mul(rim))
    .add(vec3(1.9, 0.66, 0.1).mul(graze.mul(graze).add(0.09)).mul(hot));
  return m;
}
/** Inside the crystal or the sun, or too fast to be seen. */
const unseen = (clip: string, t: number): boolean =>
  (clip === 'Birth' && t < STONE_BURSTS) ||
  (clip === 'Shroud' && t > SWALLOWED) ||
  (clip === 'Arise' && t < BURSTS) ||
  (clip === 'Flash' && t > 0.56 && t < 1.3);
/** How much of the sun is in his sword 0..1: he drinks it as he wakes, and lets it out for his greatest blow. */
function drunk(m: FallenEmperor, t: number): number {
  if (!m.awake || m.down) return 0;
  if (m.clip === 'Arise') return unit((t - 0.22) / 0.4);
  const { leaves, slam } = SUNFALL;
  if (m.clip === 'Fall')
    return Math.max(1 - unit((t - leaves + 0.1) / 0.25), unit((t - LOOSE.Fall - slam - 0.6) / 0.7));
  return 1;
}
const aloft = (clip: string, t: number): boolean => clip === 'Birth' || (clip === 'Starfall' && t > 0.6 && t < 1.3);
export class EclipseBody {
  readonly group = new T.Group();
  private readonly glow = uniform(0.3);
  readonly fallen = new CalamityBody('N01', (src) => nightStone(src, this.glow, float(0)));
  readonly god = new CalamityBody('N02', (src) => nightStone(src, this.glow, float(1)));
  /** His sword's own light goes over to gold with him. */
  private readonly gilt = uniform(0);
  private readonly burn = uniform(0);
  private readonly flame = new T.Mesh(sheath(), sheathInk(this.burn));
  private readonly sword = calamityModel('W03').scene;
  private readonly root = new T.Vector3();
  private readonly tip = new T.Vector3();
  private readonly size = new T.Vector3();

  constructor() {
    this.group.add(this.sword);
    this.flame.frustumCulled = false;
    this.flame.renderOrder = 5;
    this.sword.matrixAutoUpdate = false;
    this.sword.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
        o.material = nightStone(o.material, this.glow, this.gilt, this.burn);
    });
    this.sword.add(this.flame);
  }
  hide(): void {
    this.sword.visible = false;
  }
  show(m: FallenEmperor, dt: number, a: number, lag: number, s: Brood): void {
    const body = m.awake ? this.god : this.fallen;
    const { clip } = m;
    const t = Math.max(0, m.t - lag);
    // he grows as he breaks out
    const size = m.awake ? 1 + (GROWN - 1) * (clip === 'Arise' ? jut((t - BURSTS) * 0.45) : 1) : 1;
    body.root.scale.setScalar(size);
    if (!body.show(m, dt, a, lag)) return;
    this.gilt.value = s.cut.sun.value = m.awake ? 1 : 0;
    // inside the crystal only his sword is to be seen, once its point is through
    const hidden = unseen(clip, t);
    body.root.visible = !hidden;
    this.sword.visible = !hidden || (clip === 'Birth' && t > 0.86);
    if (!m.down && !hidden && !aloft(clip, t)) body.mark(m, [0], 3.4);
    this.burn.value += (drunk(m, t) - this.burn.value) * (1 - Math.exp(-dt * 16));
    this.flame.visible = this.burn.value > 0.01;
    this.hold(body, size, m.awake);
    this.kindle(m, t, dt);
    s.cut.follow(dt, this.root, this.tip, BLOWS.includes(clip) && !hidden);
  }
  /** The light in the stone: with every wound-up blow it rises, and it stays with each facet. */
  private kindle(m: FallenEmperor, t: number, dt: number): void {
    const { clip } = m;
    const loose = LOOSE[clip] ?? 0;
    const peak = m.awake ? 0.7 : 1;
    const rise =
      loose && t < loose ? (t / loose) ** 2 * 1.4 * peak : loose ? 1.8 * peak * Math.exp(-(t - loose) * 2.5) : 0;
    const wakes = clip === 'Shroud' ? (t / 1.5) * 1.5 : clip === 'Arise' ? 2 * Math.exp(-t) : 0;
    const calm = m.down ? 0.3 * Math.exp(-m.t) : (m.awake ? 0.95 : 0.55) + 0.22 * m.facets;
    this.glow.value += (calm + rise + wakes - this.glow.value) * (1 - Math.exp(-dt * 14));
  }
  /** The sword goes where the hand is; the hand's own scale does not. */
  private hold(body: CalamityBody, grown: number, awake: boolean): void {
    body.bone('Blade');
    const bone = body.root.getObjectByName('Blade');
    if (!bone) return;
    const { sword, root, tip, size } = this;
    sword.matrix.copy(bone.matrixWorld);
    size.setFromMatrixScale(sword.matrix);
    const [thick, long] = awake ? BRANDED : [1, 1];
    sword.matrix.scale(size.set((grown * thick) / size.x, (grown * long) / size.y, (grown * thick) / size.z));
    sword.matrixWorldNeedsUpdate = true;
    sword.updateMatrixWorld(true);
    root.set(0, BRAND.root, 0).applyMatrix4(sword.matrix);
    tip.set(0, BRAND.tip, 0).applyMatrix4(sword.matrix);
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
      m.awake ? CORONA : NIGHT_VIOLET,
      0.12 + 0.12 * m.facets + full,
    );
    const [starts, seam] = m.clip === 'Fall' ? [SUNFALL.warns, SUNFALL] : [SUNDER.warns, SUNDER];
    const warn = (m.t - starts) / ((LOOSE[m.clip] ?? 0) - starts);
    if ((m.clip === 'Sunder' || m.clip === 'Fall') && warn > 0 && warn < 1)
      seamOmen(s, m, warn, [seam.from, seam.to], m.awake ? CORONA : NIGHT_VIOLET);
  }
}
