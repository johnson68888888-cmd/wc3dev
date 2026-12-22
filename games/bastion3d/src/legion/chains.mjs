// Horde combat • chains
import * as T from 'three/webgpu';
import { vector } from './geometry.mjs';
import { fx } from './oak-fx.mjs';

// A single batch of interlocked, alternating iron loops along the changing restraint paths.

let jailIron;

const ironPose = new T.Object3D();
const ironAxis = new T.Vector3(1, 0, 0);

function forgeLinks() {
  const curve = new T.CatmullRomCurve3(
    [
      [0.5, 0],
      [0.43, 0.155],
      [0.25, 0.196],
      [-0.25, 0.196],
      [-0.43, 0.155],
      [-0.5, 0],
      [-0.43, -0.155],
      [-0.25, -0.196],
      [0.25, -0.196],
      [0.43, -0.155],
    ].map(([x, y]) => vector(x, y, 0)),
    true,
  );
  const mesh = new T.TubeGeometry(curve, 16, 0.067, 6, true);
  const metal = new T.MeshStandardMaterial({ color: 0x876653, metalness: 0.73, roughness: 0.48, emissive: 0x200903 });
  jailIron = new T.InstancedMesh(mesh, metal, 400);
  jailIron.count = 0;
  jailIron.frustumCulled = false;
  jailIron.castShadow = true;
  jailIron.receiveShadow = true;
  fx.group.add(jailIron);
}

function ironLine(path, n, seed, size = 1) {
  if (!jailIron) forgeLinks();
  let prev = path(0);
  for (let j = 1; j <= n && jailIron.count < 400; j++) {
    const p = path(j / n);
    const dir = p.clone().sub(prev);
    const d = dir.length();
    if (d > 0.014) {
      ironPose.position.copy(p).lerp(prev, 0.5);
      ironPose.quaternion.setFromUnitVectors(ironAxis, dir.normalize());
      ironPose.rotateX((j % 2) * Math.PI * 0.5 + 0.32 * Math.sin(j * 0.49 + seed) + seed);
      ironPose.scale.set(d * 1.31, 0.44 * size, 0.44 * size);
      ironPose.updateMatrix();
      jailIron.setMatrixAt(jailIron.count++, ironPose.matrix);
    }
    prev = p;
  }
  jailIron.instanceMatrix.needsUpdate = true;
}

const CHAIN_HEAT = [1, 0.115, 0.024];
const VENOM_GLOW = [0.45, 1, 0.032];

export { CHAIN_HEAT, ironLine, jailIron, VENOM_GLOW };
