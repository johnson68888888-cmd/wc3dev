// A single skinned dragon. Blend its beat with the breath clip, keeping the phase while the jaws open.
import { uRgb } from '@wc3dev/render';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { abs, normalView, pow, smoothstep, texture, uniform, uv } from 'three/tsl';
import * as T from 'three/webgpu';
import wyrmUrl from '../assets/models/frost-wyrm.glb?url';
import { padRig } from '../heroes/rig-pad.ts';

const glow = uniform(1);
export const wyrmBody = new T.Group();
const mixer = new T.AnimationMixer(wyrmBody);
const actions: T.AnimationAction[] = [];
let socket: T.Object3D;
let loaded: Promise<void> | undefined;

function iceMaterial(map: T.Texture): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0.08, side: T.DoubleSide });
  map.anisotropy = 4;
  const tex = texture(map, uv()).rgb;
  const ice = smoothstep(0.04, 0.2, tex.b.sub(tex.r));
  const rim = pow(abs(normalView.z).oneMinus(), 2.2);
  m.colorNode = tex;
  m.emissiveNode = uRgb([0.1, 0.42, 0.8])
    .mul(ice.mul(0.55).add(rim.mul(0.5)))
    .mul(glow);
  return m;
}
export function loadWyrm(): Promise<void> {
  loaded ??= new GLTFLoader().loadAsync(wyrmUrl).then(({ scene, animations }) => {
    const mesh = scene.getObjectByName('lod0') as T.SkinnedMesh<
      T.BufferGeometry,
      T.MeshStandardMaterial | T.MeshStandardNodeMaterial
    >;
    const mouth = scene.getObjectByName('Mouth');
    if (!mouth || !mesh.material.map || !mesh.isSkinnedMesh) throw Error('Invalid wyrm rig');
    socket = mouth;
    mesh.frustumCulled = false;
    const mat = iceMaterial(mesh.material.map);
    mesh.material.dispose();
    mesh.material = mat;
    padRig(scene);
    wyrmBody.add(scene);
    for (const name of ['Hover', 'Fly', 'Breath']) {
      const clip = T.AnimationClip.findByName(animations, name);
      if (!clip) throw Error(`Missing dragon clip ${name}`);
      if (name === 'Breath') {
        // The breath clip is self-contained for asset viewers. In game only its head chain overlays flight.
        isolateBreath(clip);
      }
      actions.push(mixer.clipAction(clip).play());
    }
  });
  return loaded;
}
export function poseWyrm(phase: number, breath: number, brightness: number, hover: number): void {
  const hold = Math.sin(Math.PI * breath) ** 2;
  glow.value = brightness + 0.85 * hold;
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];
    action.weight = i === 2 ? Math.min(1, hold * 3) : i === 0 ? hover : 1 - hover;
    action.time = (i === 2 ? breath : phase % 1) * action.getClip().duration;
  }
  mixer.update(0);
}
export function mouthPosition(v: T.Vector3): void {
  socket.getWorldPosition(v);
}
export function isolateBreath(clip: T.AnimationClip): void {
  clip.tracks = clip.tracks.filter((t) => /^(Neck|Throat|Head|Jaw)\./.test(t.name));
  T.AnimationUtils.makeClipAdditive(clip);
}
