// Which model texture goes to the GPU next. A match needs only what its first picture shows: the player waits for
// that, and the rest follows during play, a few MB a frame. Behind the menu they all go, between frames.
import * as THREE from 'three/webgpu';
import { engineUp, menuTurn, nextFrame, playerWaits } from '../app/engine-bridge.ts';
import { LOAD } from '../data/load.ts';
import { scene } from './render.ts';

interface Waiting {
  texture: THREE.Texture;
  go(): void;
}
const queue: Waiting[] = [];
let running = false;

/** Resolves when this texture may be uploaded; a page's model loaders all await it. */
export function textureTurn(texture: THREE.Texture): Promise<void> {
  return new Promise((go) => {
    queue.push({ texture, go });
    if (!running) void serve();
  });
}

async function serve(): Promise<void> {
  running = true;
  let since = 0;
  while (queue.length) {
    if (!playerWaits() && !engineUp()) {
      await menuTurn();
      queue.shift()?.go();
      continue;
    }
    sendShown();
    since = playerWaits() ? 0 : since + 1;
    if (since > LOAD.settleFrames) sendMore();
    await nextFrame();
  }
  running = false;
}
function sendShown(): void {
  const shown = shownTextures();
  for (let i = queue.length - 1; i >= 0; i--) if (shown.has(queue[i].texture)) queue.splice(i, 1)[0].go();
}
/** The next few that nothing shown needs. */
function sendMore(): void {
  for (let mb = 0; mb < LOAD.frameMB && queue.length; ) {
    const { texture, go } = queue.shift() as Waiting;
    go();
    const { width, height } = texture.image as { width: number; height: number };
    mb += (width * height * 4) / 3 / 2 ** 20; // BC7: a byte a pixel, and the smaller sizes
  }
}

/** A material's textures, also those only its nodes or its `userData` hold. */
const known = new WeakMap<THREE.Material, readonly THREE.Texture[]>();
function texturesOf(material: THREE.Material): readonly THREE.Texture[] {
  let all = known.get(material);
  if (!all) {
    const found = new Set<THREE.Texture>();
    for (const v of [...Object.values(material), ...Object.values(material.userData)]) {
      if (v instanceof THREE.Texture) found.add(v);
      // a node that reads its texture from the material shows another material's here
      else if (v instanceof THREE.Node)
        v.traverse((n) => {
          const { value, mergeable } = n as Partial<THREE.TextureNode>;
          if (value instanceof THREE.Texture && mergeable !== false) found.add(value);
        });
    }
    all = [...found];
    known.set(material, all);
  }
  return all;
}
/** Every texture that something shown in the scene uses, in view or not. */
function shownTextures(): Set<THREE.Texture> {
  const shown = new Set<THREE.Texture>();
  scene.traverseVisible((o) => {
    const { material, count } = o as Partial<THREE.InstancedMesh>;
    if (!material || count === 0) return;
    for (const m of [material].flat()) for (const texture of texturesOf(m)) shown.add(texture);
  });
  return shown;
}

/** Waits for the textures: all of them behind the menu, once the player waits those that are shown. `all` settles
 *  when the last one is on the GPU. */
export async function texturesReady(all: Promise<unknown>): Promise<void> {
  let over = false;
  const last = all.finally(() => {
    over = true;
  });
  const enough = async (): Promise<void> => {
    while (!over && !(playerWaits() && [...shownTextures()].every((x) => x.source.dataReady))) await nextFrame();
  };
  await Promise.race([last, enough()]);
}
