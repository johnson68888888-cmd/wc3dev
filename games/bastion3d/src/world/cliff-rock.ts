// Rock face of the cliffs (TSL): the Tripo cliff flattened into one tile as high as a terrain step, so every step
// shows its lip at the top and its rubble at the foot (tools/cliff-tile.mjs; colour and height, normals).

import { sstep } from '@wc3dev/render';
import {
  abs,
  clamp,
  cross,
  dFdx,
  dFdy,
  fract,
  length,
  min,
  mix,
  normalize,
  normalWorldGeometry,
  positionWorld,
  texture,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import colourUrl from '../assets/ground/cliff.webp?url';
import reliefUrl from '../assets/ground/cliff-relief.webp?url';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { RELIEF } from '../data/map.ts';
import { CLIFF_LOOK } from '../data/terrain.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

function tile(): THREE.Texture {
  const t = new THREE.Texture();
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
/** rgb = sqrt(albedo), like the baked ground layers. */
const colour = tile();
/** r, g = normal along and up the wall; b = height. */
const relief = tile();

async function fill(t: THREE.Texture, url: string): Promise<void> {
  t.image = (await new THREE.TextureLoader().loadAsync(url)).image;
  t.needsUpdate = true;
}
/** Settles once the rock is loaded; materials can be built before. */
export const cliffReady: Promise<unknown> = BUILDING_ASSETS
  ? Promise.all([fill(colour, colourUrl), fill(relief, reliefUrl)])
  : Promise.resolve();

/** The true face normal (up): the smoothed one also tilts the flat ground beside a cliff. */
function faceNormal(): V3 {
  const n = normalize(cross(dFdx(positionWorld), dFdy(positionWorld)));
  return n.mul(n.y.sign());
}

/** The tile on the walls that face along x (`side` 0) or z (1): colour + height, and the world offset of its normal. */
function wallTile(side: 0 | 1): [V4, V3] {
  const p = positionWorld;
  const uv = vec2(side ? p.x : p.z, p.y).div(vec2(CLIFF_LOOK.length, RELIEF.step));
  const n = texture(relief, uv).toVar();
  const t = n.xy.mul(2).sub(1).mul(CLIFF_LOOK.bump);
  return [vec4(texture(colour, uv).rgb, n.b), side ? vec3(t.x, t.y, 0) : vec3(0, t.y, t.x)];
}

/** Which of two overlapping surfaces shows: `w` 0..1 between them, the higher one winning near the middle (short of it:
 *  a wall at 45° takes one side, not both). */
const over = (w: F, a: F, b: F): F => clamp(w.sub(0.4).mul(8).add(b.sub(a).mul(2)).add(0.5), 0, 1);

/** Lays the rock over the ground's colour (rgb = sqrt(albedo), a = height) and world normal. `on`: its share. */
export function cliffRock(ground: V4, normal: V3): { rgb: V3; nw: V3; on: F } {
  const L = CLIFF_LOOK;
  const face = faceNormal().toVar();
  // smooth round corners, but as steep as the wall is
  const out = normalWorldGeometry.xz.add(face.xz.mul(L.facet)).toVar();
  const way = abs(normalWorldGeometry.xz.add(face.xz.mul(L.flatten))).toVar();
  const across = way.x.div(way.x.add(way.y).max(1e-4));
  const [x, xn] = wallTile(0);
  const [z, zn] = wallTile(1);
  const side = over(across, z.a, x.a).toVar();
  const rock = mix(z, x, side).toVar();
  // the ground climbs into the gaps at the lip and the foot (not halfway up a wall two steps high)
  const y = fract(positionWorld.y.div(RELIEF.step));
  const edge = min(y, y.oneMinus())
    .mul(RELIEF.step)
    .div(L.edge)
    .add(sstep(L.tall[0], L.tall[1], normalWorldGeometry.y));
  const on = sstep(L.steep[0], L.steep[1], face.y)
    .mul(clamp(edge.add(rock.a.sub(ground.a)), 0, 1))
    .toVar();
  const wall = normalize(vec3(out.x, length(out).mul(L.lean), out.y).add(vec3(0, 1e-4, 0)));
  const nw = normalize(mix(normal, wall.add(mix(zn, xn, side)), on));
  return { rgb: mix(ground.rgb, rock.rgb.mul(L.gain), on), nw, on };
}
