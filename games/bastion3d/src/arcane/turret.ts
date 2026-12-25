// The lance's turret bows its barrel: the ring stays flat on the tower, and only what stands on it tips forward.
import { cos, positionLocal, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { LANCE_HINGE } from '../data/arcane-lab.ts';

const at = new T.Vector3();
type Bow = ReturnType<typeof uniform<'float', number>>;
/** Its meshes in the turret's own metres, so that heights mean the same in all of them; returns the bow of its barrel
 *  (radians). */
export function hinge(own: T.Object3D): Bow {
  const bow = uniform(0);
  own.updateMatrixWorld(true);
  own.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const from = o.geometry.getAttribute('position');
    const to = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i++)
      at.fromBufferAttribute(from, i)
        .applyMatrix4(o.matrixWorld)
        .toArray(to, i * 3);
    o.geometry = o.geometry.clone().setAttribute('position', new T.BufferAttribute(to, 3));
    o.geometry.computeBoundingSphere();
    const turn = bow.mul(smoothstep(0.55, 1.35, positionLocal.y));
    const [y, z] = [positionLocal.y.sub(LANCE_HINGE.y), positionLocal.z.sub(LANCE_HINGE.z)];
    (o.material as T.MeshStandardNodeMaterial).positionNode = vec3(
      positionLocal.x,
      y
        .mul(cos(turn))
        .sub(z.mul(sin(turn)))
        .add(LANCE_HINGE.y),
      z
        .mul(cos(turn))
        .add(y.mul(sin(turn)))
        .add(LANCE_HINGE.z),
    );
  });
  own.traverse((o) => {
    o.position.set(0, 0, 0);
    o.quaternion.identity();
    o.scale.set(1, 1, 1);
  });
  return bow;
}
