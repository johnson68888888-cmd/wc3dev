// The fallen emperor on screen: his two bodies, the one sword in his hand, the night it cuts and the stone in his
// chest.
import { float, mix, normalView, positionViewDirection, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { eclipseClip, FACETS, GROWN, SUNDER } from '../data/calamity-eclipse.ts';
import { groundY } from '../world/heights.ts';
import { BlackSun, WAKES } from './black-sun.ts';
import type { Brood } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import { CORONA, jut, NIGHT_VIOLET } from './crags.ts';
import { STONE_BURSTS } from './crystal-show.ts';
import type { FallenEmperor } from './eclipse.ts';
import { calamityModel } from './files.ts';
import { seamOmen } from './firmament-show.ts';
import { WingFire } from './wing-fire.ts';

/** Metres from the grip to where the edge begins and to the point. */
const BLADE = { root: 3.4, tip: 10.5 } as const;
/** Seconds into the second half of his waking at which the black sun lets him go. */
const BURSTS = 0.28;
const SHUTS = eclipseClip('Shroud').seconds;
const BLOWS = ['Cleave', 'Rift', 'Starfall', 'Sunder', 'Arise', 'Birth'];
/** Seconds into its clip at which a blow lets the light in him go. */
const LOOSE: Readonly<Record<string, number>> = { Cleave: 0.74, Rift: 0.92, Quills: 0.94, Starfall: 1.4, Sunder: 1.98 };

type Dial = ReturnType<typeof uniform<'float', number>>;
/** As painted; what is violet in the paint is stone, and light stands in it. With `sun` 1 he is black as his sun, and
 *  the light is the gold of its corona. */
function nightStone(src: T.MeshStandardMaterial, glow: Dial, sun: T.Node<'float'>): T.Material {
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
  const day = mix(vec3(1.25, 0.34, 0.03), vec3(2.6, 1.7, 0.7), glow.mul(0.35).min(1)).mul(stone.mul(0.55));
  // awake he is black as the disc behind him
  m.colorNode = texture(map).rgb.mul(sun.mul(-0.72).add(1));
  m.emissiveNode = mix(night, day, sun)
    .mul(glow)
    .add(mix(vec3(0.16, 0.14, 0.3), vec3(0.62, 0.27, 0.07), sun).mul(rim));
  return m;
}
/** Inside the crystal, or inside his own black sun. */
const unseen = (clip: string, t: number): boolean =>
  (clip === 'Birth' && t < STONE_BURSTS) || (clip === 'Shroud' && t > WAKES.shut) || (clip === 'Arise' && t < BURSTS);
const aloft = (clip: string, t: number): boolean => clip === 'Birth' || (clip === 'Starfall' && t > 0.6 && t < 1.3);
export class EclipseBody {
  readonly group = new T.Group();
  private readonly glow = uniform(0.3);
  readonly fallen = new CalamityBody('N01', (src) => nightStone(src, this.glow, float(0)));
  readonly god = new CalamityBody('N02', (src) => nightStone(src, this.glow, float(1)));
  private readonly sun = new BlackSun();
  private readonly flames = new WingFire(this.god.root);
  /** How far his black sun has risen 0..1. */
  private risen = 0;
  /** His sword's own light goes over to gold with him. */
  private readonly gilt = uniform(0);
  private readonly sword = calamityModel('W03').scene;
  private readonly root = new T.Vector3();
  private readonly tip = new T.Vector3();
  private readonly size = new T.Vector3();

  constructor() {
    this.group.add(this.sword, this.sun.group);
    this.sword.matrixAutoUpdate = false;
    this.sword.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
        o.material = nightStone(o.material, this.glow, this.gilt);
    });
  }
  hide(): void {
    this.sword.visible = false;
    this.sun.hide();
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
    // inside the crystal only his sword is to be seen, once its point is through    const hidden = unseen(clip, t);
    const hidden = unseen(clip, t);
    this.flames.show(m.awake && !m.down && !hidden ? 1 : 0, dt);
    body.root.visible = !hidden;
    this.sword.visible = !hidden || (clip === 'Birth' && t > 0.86);
    if (!m.down && !hidden && !aloft(clip, t)) body.mark(m, [0], 3.4);
    this.hold(body, size);
    this.kindle(m, t, dt);
    this.shine(m, t, dt, body);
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
  /** The black sun stands behind his head from the moment he breaks out, and goes out as he dies. */
  private shine(m: FallenEmperor, t: number, dt: number, body: CalamityBody): void {
    const wakes = m.clip === 'Shroud' ? t : m.clip === 'Arise' ? t + SHUTS : WAKES.there;
    if (wakes < WAKES.there) {
      this.risen = 1;
      const at = body.bone('Chest');
      at.y += 3.6 * (m.awake ? 1 : 0);
      this.sun.swallow(wakes, at, m.x, groundY(m.x, m.z), m.z);
      return;
    }
    const up = m.awake && !m.down;
    this.risen += ((up ? 1 : 0) - this.risen) * (1 - Math.exp(-dt * (up ? 7 : 2.2)));
    if (!m.awake) this.risen = 0;
    const at = body.bone('Chest');
    at.y += 3.6;
    this.sun.show(at, this.risen, 0.55 + 0.5 * this.glow.value);
  }
  /** The sword goes where the hand is; the hand's own scale does not. */
  private hold(body: CalamityBody, grown: number): void {
    body.bone('Blade');
    const bone = body.root.getObjectByName('Blade');
    if (!bone) return;
    const { sword, root, tip, size } = this;
    sword.matrix.copy(bone.matrixWorld);
    size.setFromMatrixScale(sword.matrix);
    sword.matrix.scale(size.set(grown / size.x, grown / size.y, grown / size.z));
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
      m.awake ? CORONA : NIGHT_VIOLET,
      0.12 + 0.12 * m.facets + full,
    );
    const warn = (m.t - SUNDER.warns) / (LOOSE.Sunder - SUNDER.warns);
    if (m.clip === 'Sunder' && warn > 0 && warn < 1) seamOmen(s, m, warn);
  }
}
