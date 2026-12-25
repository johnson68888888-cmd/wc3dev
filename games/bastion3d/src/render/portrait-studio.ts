// One additional canvas on the main GPU device. Share GLB geometry / textures, isolate the idle skeleton.
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { HEADLESS, PORTRAITS, type PortraitKey, STUDIO as S } from '../data/portraits.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { portraitSlot } from '../hud/portrait-image.tsx';
import { renderer } from './render.ts';

const screen = document.createElement('canvas');
const output = new T.CanvasTarget(screen);
output.setSize(S.pixels, S.pixels, false);
const stage = new T.Scene();
stage.background = new T.Color(S.background);
const camera = new T.PerspectiveCamera(S.fov, 1, S.near, S.far);
const keyLight = new T.DirectionalLight(S.key);
const rim = new T.DirectionalLight();
keyLight.position.set(...S.keyPos);
rim.position.set(...S.rimPos);
rim.intensity = S.edge;
stage.add(new T.HemisphereLight(S.sky, S.ground, S.fill), keyLight, rim);

interface Bust {
  model: T.Object3D;
  mixer: T.AnimationMixer;
  center: T.Vector3;
}
const cache = new Map<PortraitKey, Bust>();
let active: Bust | undefined;

/** The same buffers without the shapes that only its blows take on: a shader fewer. */
function unmorphed(from: T.BufferGeometry): T.BufferGeometry {
  const geo = new T.BufferGeometry().setIndex(from.index);
  for (const [name, a] of Object.entries(from.attributes)) geo.setAttribute(name, a);
  return geo;
}

export function registerPortrait(key: PortraitKey, source: T.Object3D, clips: T.AnimationClip[]): void {
  if (!('isWebGPUBackend' in renderer.backend) || cache.has(key)) return;
  const model = clone(source);
  padRig(model);
  const mixer = new T.AnimationMixer(model);
  const idle = T.AnimationClip.findByName(clips, 'Idle');
  const own = HEADLESS[key];
  const head = own
    ? model.getObjectByName(own)
    : (model.getObjectByName('head') ??
      model.getObjectByName('Head') ??
      model.getObjectByName('tripoHead_0') ??
      model.getObjectByName('body'));
  if (!idle || !head) throw new Error(`Missing portrait rig: ${key}`);
  model.traverse((obj) => {
    if (!(obj instanceof T.SkinnedMesh)) return;
    const map = (obj.material as T.MeshStandardMaterial).map;
    obj.material = new T.MeshStandardMaterial({ map, side: T.DoubleSide });
    obj.frustumCulled = false;
    if (obj.geometry.morphAttributes.position) obj.geometry = unmorphed(obj.geometry);
  });
  mixer.clipAction(idle).play();
  mixer.update(0);
  const center = head.getWorldPosition(new T.Vector3());
  center.y -= PORTRAITS[key][1];
  cache.set(key, { model, mixer, center });
}

/** The portrait of a body modelled facing +x, turned to the studio's camera as every other rig stands. */
export function registerTurned(key: PortraitKey, { scene, animations }: Pick<GLTF, 'scene' | 'animations'>): void {
  const turned = new T.Group();
  const body = clone(scene);
  body.rotation.y = -Math.PI / 2;
  turned.add(body);
  registerPortrait(key, turned, animations);
}

function compose(key: PortraitKey, b: Bust): void {
  if (active) stage.remove(active.model);
  active = b;
  stage.add(b.model);
  const [span, , yaw, pitch, power, tint] = PORTRAITS[key];
  keyLight.intensity = power;
  rim.color.setHex(tint);
  const distance = span / (2 * Math.tan(T.MathUtils.degToRad(S.fov / 2)));
  camera.position.setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw).add(b.center);
  camera.lookAt(b.center);
}

function draw(): void {
  const main = renderer.getCanvasTarget();
  renderer.setCanvasTarget(output);
  try {
    renderer.render(stage, camera);
  } finally {
    renderer.setCanvasTarget(main);
  }
}

export function warmPortraits(): void {
  for (const [key, b] of cache) {
    compose(key, b);
    draw();
  }
}

export function drawPortrait(dt: number): void {
  const { host, key } = portraitSlot;
  if (!host || !key) return;
  const b = cache.get(key);
  if (!b) return;
  if (active !== b) compose(key, b);
  b.mixer.update(dt * S.speed);
  draw();
  if (screen.parentElement !== host) host.append(screen);
}
