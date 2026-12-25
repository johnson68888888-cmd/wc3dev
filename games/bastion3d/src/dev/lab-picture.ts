// What a lab page shows and when: the last picture stands still while the next one is set up and its shaders are built;
// the shaders of what is not in it follow in the background.
import { showInstances } from '@wc3dev/render';
import { InstancedMesh, type Object3D } from 'three/webgpu';
import { compileShaders, drawOnly, drawScene, PICTURE } from '../app/shader-stage.ts';
import { post } from '../render/render.ts';

const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
/** ms of a frame the background may take. */
const SLICE = 6;
let changes = 0;

/** Runs `change` behind the last picture. The next one is whole from its first frame: nothing in it is still being
 *  built, and nothing holds it up. */
export async function nextPicture(change: () => Promise<void> | void): Promise<void> {
  PICTURE.held = true;
  changes++;
  try {
    await change();
    if (changes === 1) {
      // the views put up what the change has set up
      await frame();
      await frame();
      await compileShaders(() => post.render(), frame);
    }
  } finally {
    PICTURE.held = --changes > 0;
  }
}

const later: (() => void)[] = [];
let building = false;
async function build(): Promise<void> {
  if (building) return;
  building = true;
  for (let draw = later.shift(); draw; draw = later.shift()) await compileShaders(draw, frame, SLICE);
  building = false;
}
/** Builds the shaders of all below `root` in the background, with one piece in every pool: casts then never stall. */
export function buildLater(root: Object3D): void {
  later.push(() => {
    const pools: [InstancedMesh, number][] = [];
    root.traverse((o) => {
      if (o instanceof InstancedMesh && !o.count) pools.push([o, o.count]);
    });
    for (const [o] of pools) showInstances(o, 1);
    drawOnly(root)();
    for (const [o, n] of pools) showInstances(o, n);
  });
  if (!changes) void build();
}
/** Whatever else the scene holds; resolves once nothing is left to build. */
export function buildRest(): Promise<void> {
  later.push(drawScene);
  return build();
}
