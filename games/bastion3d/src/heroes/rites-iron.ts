// The iron guard: his hammer tears the ground up in rings of slabs, and his own shield falls from the sky as a wall.
import { attribute, float, mix, normalView, texture, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import ironShieldUrl from '../assets/models/iron-shield.glb?url';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { between } from '../data/cast-beat.ts';
import { RITE_BLOW, STOMP_RITE, WALL_RITE } from '../data/hero-rites.ts';
import { dice } from '../fx/cards.ts';
import { HotRock } from '../fx/hot-rock.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { prop, unpack } from '../render/prop.ts';
import { ease } from '../scar/gestures.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { crossed, DUST, type HeroStage, type Rite, upthrust } from './hero-stage.ts';

/** His shield, one metre tall, its face towards +z. */
async function shieldPiece() {
  if (!BUILDING_ASSETS) return prop('iron-shield', 1);
  const { geo, mat } = await unpack(ironShieldUrl);
  geo.computeBoundingBox();
  const span = (geo.boundingBox as T.Box3).getSize(new T.Vector3());
  geo.scale(1 / span.y, 1 / span.y, 1 / span.y).translate(0, 0.5, 0);
  return { geo, mat };
}

/** The shield's own metal; its runes and rim light up in `aTint` with the heat. */
function dress(mat: T.MeshStandardNodeMaterial, heat: T.Node<'float'>, src: T.MeshStandardMaterial): void {
  mat.flatShading = false;
  mat.color.copy(src.color);
  mat.roughnessMap = src.roughnessMap;
  mat.metalnessMap = src.metalnessMap;
  mat.roughness = src.roughness;
  mat.metalness = src.metalness;
  const tint = attribute<'vec3'>('aTint', 'vec3');
  const rim = normalView.z.abs().oneMinus().pow(2.4);
  const runes = src.emissiveMap ? texture(src.emissiveMap).rgb.dot(vec3(0.34)) : float(0);
  mat.emissiveNode = tint.mul(mix(rim.mul(0.55), rim.add(0.4), runes.saturate())).mul(heat);
}

export const shields = new HotRock({ max: 14, shade: 1, tinted: true, piece: await shieldPiece(), dress });
const STEEL = [0.3, 0.62, 1.3] as const;
const GILT = [2.1, 1.05, 0.22] as const;

export function drawStomp(s: HeroStage, c: Rite): void {
  const blow = RITE_BLOW.stomp.at;
  const a = c.t - blow;
  const { r } = c;
  if (a <= 0) {
    // the ground shivers under the raised hammer
    const u = c.t / blow;
    for (let i = 0; i < 22; i++) {
      const turn = i * 2.4;
      const d = r * (0.15 + 0.7 * Math.sqrt(dice(i, 51)));
      const p = s.at(Math.sin(turn) * d, Math.cos(turn) * d);
      const size = (0.12 + 0.2 * dice(i, 52)) * Math.min(1, u * 4);
      s.rock.push(p.x, p.y + u * u * 0.7 * dice(i, 53), p.z, size, size, size, turn, u * 4, u * 3, 0);
    }
    return;
  }
  if (crossed(c, blow)) {
    s.mark(0, 0, 0, r * 0.96, 0.3, 0);
    s.mark(0, 0, 0, r * 0.3, 1, 0);
    for (let i = 0; i < STOMP_RITE.cracks; i++) {
      const turn = ((i + 0.6 * dice(i, c.seed)) / STOMP_RITE.cracks) * Math.PI * 2;
      const far = r * (0.55 + 0.4 * dice(i, c.seed + 1));
      for (let d = r * 0.25; d < far; d += 0.3) {
        const bend = turn + 0.22 * Math.sin(d * 1.7 + i);
        s.mark(Math.sin(bend) * d, Math.cos(bend) * d, 0, 0.42 - (0.2 * d) / far, 0.95, 0);
      }
    }
  }
  slabs(s, c, a);
  s.crown(a, r * 0.42, 3, 13, c.seed);
  throwRock(s, 0, 0, a, 34, 0.55, r * 1.25, c.seed);
  throwSparks(s, 0, 0, a, 26, r * 1.1, c.seed);
  s.dustRing(a, r * 1.15, 26, 1.9, c.seed, DUST, 1.15);
}

/** Slabs upthrust up ring after ring, leaning away from the hammer, and sink back. */
function slabs(s: HeroStage, c: Rite, a: number): void {
  for (const [k, [share, n, long]] of STOMP_RITE.rings.entries()) {
    const own = a - share * STOMP_RITE.spread;
    if (own <= 0) continue;
    for (let i = 0; i < n; i++) {
      const id = i + k * 20 + c.seed;
      const turn = ((i + 0.7 * dice(id, 54)) / n) * Math.PI * 2 + k;
      const d = c.r * share * (0.9 + 0.2 * dice(id, 55));
      const up =
        upthrust(own - 0.03 * dice(id, 56), 0.09) * (1 - ease(between(STOMP_RITE.sink, STOMP_RITE.sink + 0.6, a)));
      const size = long * (0.6 + 0.65 * dice(id, 57) ** 2);
      const p = s.at(Math.sin(turn) * d, Math.cos(turn) * d);
      const lean = -(0.75 + 0.5 * dice(id, 58)) * up;
      s.crust.push(
        p.x,
        p.y - 0.45 + up * size * 0.36,
        p.z,
        size,
        size,
        size * 0.85,
        c.yaw + turn,
        lean,
        (dice(id, 59) - 0.5) * 0.6,
        Math.max(0, 0.95 - a * 1.1),
      );
    }
  }
}

/** One shield of the wall, `a` s after it began to fall: it drops, bites, rings and throws up dust. */
function pavise(s: HeroStage, i: number, a: number, gone: number, x: number, z: number): void {
  const ult = G.hero.st.unbowed > 0;
  const { n, tall, out } = WALL_RITE[ult ? 'unbowed' : 'bulwark'];
  if (a <= 0) return;
  const u = between(0, WALL_RITE.fall, a);
  const land = a - WALL_RITE.fall;
  const turn = (i / n) * Math.PI * 2 + 0.33;
  const px = x + Math.sin(turn) * out;
  const pz = z + Math.cos(turn) * out;
  const y = groundY(px, pz) - 0.12 + WALL_RITE.drop * (1 - u * u) - gone * tall * 0.9;
  const ring = land > 0 ? Math.exp(-land * 9) : 0;
  const shake = 0.13 * ring * Math.sin(land * 60);
  shields.push(px, y, pz, tall, tall, tall, turn, -0.13 + shake, shake * 0.5, 0.5 + 2.6 * ring + (ult ? 0.35 : 0));
  if (land <= 0) return;
  for (let j = 0; j < 3; j++)
    s.dust(px + (j - 1) * 0.5, y + 0.4 + land * 0.5, pz, 0.9 + land * 1.6, i * 3 + j, land / 0.75, DUST);
  if (!ult) return;
  const w = (a * 0.8 + dice(i, 61)) % 1;
  s.spark(px, y + tall * (0.4 + w), pz, 0.09, 2.4 * (1 - w) * (1 - gone), 0.85, 5);
}

/** The wall while 盾墙 or 不屈 holds: read from the sim, so it stands exactly as long as the skill does. */
export function drawWall(s: HeroStage, x: number, z: number): void {
  const ult = G.hero.st.unbowed > 0;
  const key = ult ? 'unbowed' : 'bulwark';
  const left = G.hero.st[key];
  const age = G.hero.stFull[key] - left;
  shields.tint(ult ? GILT : STEEL);
  for (let i = 0; i < WALL_RITE[key].n; i++) pavise(s, i, age - i * WALL_RITE.gap, 1 - between(0, 0.3, left), x, z);
}

/** The shields strike the ground: earth jumps, and the challenge rolls out over everyone it taunts. */
export function drawSlam(s: HeroStage, c: Rite): void {
  const a = c.t - RITE_BLOW[c.kind].at;
  if (a <= 0) return;
  const ult = c.kind === 'bastion';
  const near = WALL_RITE[ult ? 'unbowed' : 'bulwark'].out;
  if (crossed(c, RITE_BLOW[c.kind].at)) s.mark(0, 0, near - 0.7, near + 0.6, ult ? 0.8 : 0.25, 0);
  throwRock(s, 0, 0, a, ult ? 30 : 16, 0.36, near * 2.2, c.seed);
  throwSparks(s, 0, 0, a, ult ? 34 : 18, near * 2, c.seed);
  s.dustRing(a, c.r, ult ? 30 : 20, ult ? 1.9 : 1.4, c.seed, DUST);
}
