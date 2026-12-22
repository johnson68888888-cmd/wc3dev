// One weapon by itself on a slow turntable.
import * as T from 'three/webgpu';
import { ARMS } from '../../data/tide-lab.ts';
import { tideModel } from '../../tide/files.ts';
import { groundY } from '../../world/heights.ts';
import { SHORE } from './shore-fixture.ts';

export class Rack {
  readonly group = new T.Group();
  constructor() {
    const [x, z] = [SHORE.x + 11, SHORE.z];
    for (const { id } of ARMS) {
      const arm = tideModel(id).scene.clone();
      const box = new T.Box3().setFromObject(arm);
      const mid = box.getCenter(new T.Vector3());
      const stand = new T.Group();
      stand.name = id;
      stand.visible = false;
      arm.position.set(-mid.x, -box.min.y + 0.1, -mid.z);
      stand.position.set(x, groundY(x, z), z);
      stand.add(arm);
      this.group.add(stand);
    }
  }
  show(id: string): void {
    for (const s of this.group.children) s.visible = s.name === id;
  }
  turn(dt: number): void {
    for (const s of this.group.children) s.rotation.y += dt * 0.5;
  }
}
