// Ground: a 240 m terrain plate rising into hills, with noise mud, grass, stones, puddles and slam cracks (TSL).
import { fbm3, smooth } from '@wc3dev/core';
import { bumpNormal, fbm, impactCracks, snoise, sstep } from '@wc3dev/render';
import { clamp, mix, positionGeometry, smoothstep, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { scene } from './stage.ts';
import { GU, IMPACTS } from './uniforms.ts';

/** Terrain height: a flat arena that rises into hills beyond ~22 m. */
export function groundH(x: number, z: number): number {
  const r = Math.hypot(x, z);
  return 0.05 * fbm3(x * 0.4, 0, z * 0.4, 3) + smooth(22, 80, r) * (fbm3(x * 0.025, 5, z * 0.025, 3) * 9 + 4);
}

function groundMat(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  const o = positionGeometry;
  const P = o.mul(0.55);
  const n1 = fbm(P);
  const n2 = fbm(P.mul(3.1).add(7.3));
  const n3 = snoise(P.mul(9).add(3.1));
  const crev = sstep(0.05, -0.45, n2);
  const base = mix(vec3(0.05, 0.042, 0.032), vec3(0.035, 0.03, 0.024), smoothstep(-0.35, 0.45, n1));
  let col = mix(base.mul(n3.mul(0.2).add(0.9)), vec3(0.012, 0.01, 0.008), crev.mul(0.7));
  const puddle = smoothstep(0.4, 0.48, fbm(o.mul(0.09).add(11)));
  const dry = puddle.oneMinus();
  const grass = smoothstep(0, 0.4, fbm(o.mul(0.25).add(4))).mul(dry);
  const stones = smoothstep(0.62, 0.75, snoise(o.mul(1.7))).mul(dry);
  const grassCol = vec3(0.085, 0.08, 0.04).mul(snoise(o.mul(6)).mul(0.4).add(0.8));
  col = mix(col, grassCol, grass.mul(0.85));
  col = mix(col, vec3(0.06, 0.06, 0.058), stones);
  col = col.mul(mix(1, 0.4, puddle));
  const hit = impactCracks(col, o.xz, GU.uTime, IMPACTS).toVar();
  m.colorNode = vec4(hit.rgb, 1);
  const h = n1
    .mul(0.55)
    .add(n2.mul(0.35))
    .add(n3.mul(0.1))
    .add(stones.mul(0.7))
    .sub(puddle.mul(0.5))
    .add(grass.mul(0.2).mul(snoise(o.mul(14))));
  m.normalNode = bumpNormal(h, 0.03);
  m.roughnessNode = mix(clamp(crev.mul(0.15).add(0.92), 0.04, 1), 0.05, puddle);
  m.emissiveNode = vec3(4, 1.3, 0.25).mul(hit.a);
  return m;
}

const geo = new THREE.PlaneGeometry(240, 240, 320, 320);
geo.rotateX(-Math.PI / 2);
{
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, groundH(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  geo.deleteAttribute('uv');
}
const ground = new THREE.Mesh(geo, groundMat());
ground.receiveShadow = true;
scene.add(ground);
