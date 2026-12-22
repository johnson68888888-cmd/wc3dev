// The iron guard's own shield falls from the sky as a ring of steel. It stands in the ground while he stands, lifts and
// goes with him when he walks, rings where a zombie beats on it, and bursts outwards at the end.
import { attribute, float, mix, normalView, texture, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import ironShieldUrl from '../assets/models/iron-shield.glb?url';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { between } from '../data/cast-beat.ts';
import { RITE_BLOW, WALL_RITE } from '../data/hero-rites.ts';
import { dice } from '../fx/cards.ts';
import { HotRock } from '../fx/hot-rock.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { prop, unpack } from '../render/prop.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { crossed, DUST, type HeroStage, type Rite } from './hero-stage.ts';
import { ringUp } from './shield-ring.ts';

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

const TAU = Math.PI * 2;
/** Bearing of the first shield. */
const FIRST = 0.33;
/** The ring as last drawn: its middle, how far it is lifted (0 stands in the ground, 1 carried), seconds since it was
 *  set down again, and since each shield was struck. */
const wall = { x: 0, z: 0, up: 0, set: 9, struck: new Float32Array(WALL_RITE.unbowed.n).fill(9) };

/** A zombie at (x, z) beat on the ring: the shield before it rings. */
export function strikeShield(x: number, z: number): void {
  const ring = ringUp();
  if (!ring) return;
  const { n } = WALL_RITE[ring];
  const i = Math.round(((Math.atan2(x - wall.x, z - wall.z) - FIRST) / TAU) * n);
  wall.struck[((i % n) + n) % n] = 0;
}

/** Shield i, `a` s after it began to fall: it drops, bites, and shudders under blows. */
function pavise(s: HeroStage, i: number, a: number, left: number): void {
  if (a <= 0) return;
  const ult = G.hero.st.unbowed > 0;
  const { n, tall, out } = WALL_RITE[ult ? 'unbowed' : 'bulwark'];
  const turn = (i / n) * TAU + FIRST;
  // the burst: thrown outwards, tipping over
  const gone = 1 - between(0, WALL_RITE.burst, left);
  const far = out + gone * WALL_RITE.fling;
  const px = wall.x + Math.sin(turn) * far;
  const pz = wall.z + Math.cos(turn) * far;
  const fall = between(0, WALL_RITE.fall, a);
  const land = Math.min(a - WALL_RITE.fall, wall.up > 0 ? 9 : wall.set);
  const ring = land > 0 ? Math.exp(-land * 9) : 0;
  const hit = wall.struck[i];
  const blow = Math.exp(-hit * 10);
  const shake = 0.13 * ring * Math.sin(land * 60) + 0.16 * blow * Math.cos(hit * 48);
  const lift = wall.up * (WALL_RITE.lift + 0.05 * Math.sin(a * 11 + i * 2));
  const y = groundY(px, pz) - 0.12 + WALL_RITE.drop * (1 - fall * fall) + lift + gone * (1 - gone) * 1.6;
  const size = tall * (1 - gone * gone);
  const lean = -0.13 + 0.12 * wall.up + shake + gone * 1.1;
  shields.push(px, y, pz, size, size, size, turn, lean, shake * 0.5, 0.5 + 2.6 * ring + 1.9 * blow + (ult ? 0.35 : 0));
  s.stand(px, pz, turn);
  if (hit < 0.5) throwSparks(s, 0, 0.2, hit, 5, 2.2, i);
  if (land > 0 && land < 0.75)
    for (let j = 0; j < 3; j++)
      s.dust(px + (j - 1) * 0.5, y + 0.4 + land * 0.5, pz, 0.9 + land * 1.6, i * 3 + j, land / 0.75, DUST);
  if (!ult) return;
  const w = (a * 0.8 + dice(i, 61)) % 1;
  s.spark(px, y + tall * (0.4 + w), pz, 0.09, 2.4 * (1 - w) * (1 - gone), 0.85, 5);
}

/** The wall while 盾墙 or 不屈 holds: read from the sim, so it stands exactly as long as the skill does. */
export function drawWall(s: HeroStage, hero: Soldier, dt: number): void {
  const key = ringUp();
  if (!key) return;
  const left = G.hero.st[key];
  const age = G.hero.stFull[key] - left;
  if (age < WALL_RITE.fall) {
    wall.x = hero.x;
    wall.z = hero.z;
    wall.up = 0;
    wall.set = 9;
    wall.struck.fill(9);
  }
  const walks = hero.mode === ANIM.move && Math.hypot(hero.vx, hero.vz) > 0.4;
  const was = wall.up;
  wall.up = walks ? Math.min(1, was + dt * 9) : Math.max(0, was - dt * 13);
  wall.set = was > 0 && wall.up === 0 ? 0 : wall.set + dt;
  const follow = 1 - Math.exp(-dt * 20);
  wall.x += (hero.x - wall.x) * follow;
  wall.z += (hero.z - wall.z) * follow;
  for (let i = 0; i < wall.struck.length; i++) wall.struck[i] += dt;
  shields.tint(key === 'unbowed' ? GILT : STEEL);
  for (let i = 0; i < WALL_RITE[key].n; i++) pavise(s, i, age - i * WALL_RITE.gap, left);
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
