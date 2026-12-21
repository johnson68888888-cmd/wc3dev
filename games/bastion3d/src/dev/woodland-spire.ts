// The crowned stag's thorns: how anything torn out of the bleeding ground is painted, and a stand-in spire (black
// strands wound round each other, bone hooks) until the Tripo thorns in thornwood/props/ replace it. Base at y = 0,
// one unit tall, growing up +Y: the same frame as those models.
import { fbm, sstep } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materialColor, mix, positionGeometry, smoothstep, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import type { RockPiece } from '../fx/hot-rock.ts';

/** Blood coats the piece while `wet` is near 1, runs down it in streaks and dries off from the tip. It never glows.
 * `soil` tints
 *  the bare piece. */
export function bloodied(mat: T.MeshStandardNodeMaterial, wet: T.Node<'float'>, soil = vec3(1)): void {
  const p = positionGeometry;
  const run = fbm(p.mul(vec3(7, 1.7, 7)));
  const coat = smoothstep(-0.1, 0.3, wet.mul(1.5).sub(p.y.abs().mul(0.8)).add(run.mul(0.55)).sub(0.35));
  mat.colorNode = mix(materialColor.rgb.mul(soil), vec3(0.075, 0.004, 0.006), coat.mul(0.85));
  mat.roughnessNode = mix(sstep(0.4, -0.4, run).mul(0.25).add(0.62), 0.2, coat);
}

const BARK = new T.Color(0.045, 0.036, 0.034);
const BONE = new T.Color(0.62, 0.54, 0.41);

/** A tapering horn from `from` towards `dir`, curling by `curl` towards `to` over its length. */
function horn(from: T.Vector3, dir: T.Vector3, to: T.Vector3, length: number, r: number, curl: number, c: T.Color) {
  const spine = Array.from({ length: 6 }, (_, i) => {
    const u = i / 5;
    return from
      .clone()
      .addScaledVector(dir, length * u)
      .addScaledVector(to, curl * u * u);
  });
  const geo = new T.TubeGeometry(new T.CatmullRomCurve3(spine), 9, r, 6, false);
  const at = geo.attributes.position;
  const path = geo.parameters.path;
  const v = new T.Vector3();
  for (let i = 0; i < at.count; i++) {
    const u = Math.floor(i / 7) / 9;
    const mid = path.getPointAt(u);
    v.fromBufferAttribute(at, i)
      .sub(mid)
      .multiplyScalar(Math.max(0.02, 1 - u ** 1.4))
      .add(mid);
    at.setXYZ(i, v.x, v.y, v.z);
  }
  const ink = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) c.toArray(ink, i * 3);
  geo.setAttribute('color', new T.BufferAttribute(ink, 3));
  geo.computeVertexNormals();
  return geo;
}

export function standInSpire(): RockPiece {
  const parts: T.BufferGeometry[] = [];
  const up = new T.Vector3(0, 1, 0);
  for (const [a, tall, r] of [
    [0, 1, 0.075],
    [2.3, 0.72, 0.055],
    [4.2, 0.5, 0.05],
  ]) {
    const out = new T.Vector3(Math.cos(a), 0, Math.sin(a));
    const wind = new T.Vector3(-out.z, 0, out.x);
    parts.push(horn(out.clone().multiplyScalar(0.06), up, wind, tall, r, 0.16 * tall + 0.05, BARK));
    for (let i = 0; i < 4; i++) {
      const h = tall * (0.16 + 0.2 * i);
      const b = a + i * 2.2;
      const side = new T.Vector3(Math.cos(b), 0.35, Math.sin(b)).normalize();
      const foot = out
        .clone()
        .multiplyScalar(0.06)
        .addScaledVector(wind, (0.16 * tall + 0.05) * (h / tall) ** 2)
        .setY(h);
      parts.push(horn(foot, side, up, 0.2 - 0.03 * i, 0.017, 0.09, BONE));
    }
  }
  const mat = new T.MeshStandardMaterial({ vertexColors: true });
  return { geo: mergeGeometries(parts), mat };
}
