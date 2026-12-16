// Read the same attack samples as the GPU. Both sizes use one spider rig and the same palm tracks.
import { type Skeleton, Vector3 } from 'three/webgpu';

const hands = new Float32Array(41 * 6);
const tmp = new Vector3();
export function capturePalms(skin: Skeleton, frame: number): void {
  for (const [j, name] of ['LeftHandIndex1', 'RightHandIndex1'].entries()) {
    const joint = skin.getBoneByName(name);
    if (!joint) throw Error(`Missing spider joint ${name}`);
    tmp.setFromMatrixPosition(joint.matrixWorld).toArray(hands, 6 * frame + 3 * j);
  }
}
export function palmAt(phase: number, side: number, out: Vector3): void {
  const t = Math.min(40, Math.max(0, 40 * phase));
  const i = Math.min(39, Math.floor(t));
  const k = i * 6 + side * 3;
  out.fromArray(hands, k).lerp(tmp.fromArray(hands, k + 6), t - i);
}
