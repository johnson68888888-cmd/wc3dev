// The cocoon's skin: it swells with the heartbeat and bulges wherever a limb pushes from within.
import { normalGeometry, positionGeometry, positionLocal, uniform, uniformArray, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';

const PUSHES = 8;
/** x, y, z of the push in the delivered coordinates and how far (all shares of the cocoon's size). */
export const pushes = Array.from({ length: PUSHES }, () => new T.Vector4());
export const swell = uniform(0);

export function skin(mat) {
  const list = uniformArray(pushes, 'vec4');
  const pivot = uniform(new T.Vector3()).onObjectUpdate(({ object }, self) =>
    self.value.copy(object.userData.pivot ?? object.position),
  );
  const p = positionGeometry.add(pivot);
  let out = normalGeometry.mul(swell);
  const away = vec3(p.x, 0, p.z).normalize();
  for (let i = 0; i < PUSHES; i++) {
    const c = list.element(i);
    const d = p.sub(c.xyz).length().div(0.085);
    out = out.add(away.mul(c.w).mul(d.mul(d).negate().exp()));
  }
  mat.positionNode = positionLocal.add(out);
}
