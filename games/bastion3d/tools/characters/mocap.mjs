// Bring existing rigged characters into the same review scene with their in-game prop sockets and motion.
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three/webgpu';
import kingUrl from '../../src/assets/models/plague-king.glb?url';
import { GLB_HEROES } from '../../src/data/hero-glb.ts';
import { UDEF } from '../../src/data/units.ts';
import { BOSS_DEF } from '../../src/data/zombies.ts';
import { finishHeroSurface, heroFlare, mountProp, shapeClips } from '../../src/heroes/clip-motion.ts';
import { GLB_HERO_URLS } from '../../src/heroes/hero-glb-urls.ts';

export const cast = {
  '04': { key: 'hero', name: '守夜人', title: '巡望' },
  '05': { key: 'iron', name: '铸铁守卫', title: '沉肩重击' },
  '06': { key: 'blademaster', name: '烈刃剑圣', title: '断岳斩' },
  '07': { key: 'lichking', name: '霜誓骑士', title: '拖剑凝霜' },
  '08': { key: 'ghoul', name: '食尸鬼', title: '嗅探突袭' },
  19: { key: 'king', name: '原尸王', title: '重压' },
};
export async function rigged(key) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const urls = key === 'king' ? { body: kingUrl, props: [] } : GLB_HERO_URLS[key];
  const spec = GLB_HEROES[key];
  const { scene: group, animations } = await loader.loadAsync(urls.body);
  shapeClips(animations, key);
  const box = new T.Box3().setFromObject(group);
  const size = (spec?.perSc ?? 2.12) / (box.max.y - box.min.y);
  group.scale.setScalar(size);
  group.position.y = -box.min.y * size;
  const lights = new Map();
  for (const [i, url] of urls.props.entries()) {
    const socket = spec.props[i];
    const { scene } = await loader.loadAsync(url);
    scene.traverse((o) => {
      if (o.isMesh) lights.set(o.material, [socket.glow, 2.3]);
    });
    group.getObjectByName(socket.bone).add(mountProp(scene, socket));
  }
  group.traverse((o) => {
    if (o.isMesh) {
      if (spec) finishHeroSurface(o.material);
      else o.material.side = T.DoubleSide;
      if (spec && !lights.has(o.material)) lights.set(o.material, [spec.bodyGlow, 0.75]);
      o.frustumCulled = false;
    }
  });
  const mixer = new T.AnimationMixer(group);
  const actions = [spec?.walk.clip ?? 'Walk', 'Attack', 'Die', 'Idle'].map((name) => {
    const clip = animations.find((a) => a.name === name);
    const a = mixer.clipAction(clip);
    a.play();
    a.paused = true;
    return a;
  });
  const periods = actions.map((a) => a.getClip().duration);
  periods[1] = key === 'king' ? BOSS_DEF.attackDur : UDEF[key].rate;
  const contact =
    key === 'king' ? BOSS_DEF.impactAt / BOSS_DEF.attackDur : spec.attack.hit / actions[1].getClip().duration;
  function pose(mode, time) {
    const cycle = (time / periods[mode]) % 1;
    for (let i = 0; i < actions.length; i++) actions[i].weight = Number(i === mode);
    const action = actions[mode];
    action.time = cycle * action.getClip().duration;
    const flare = mode === 1 && spec ? heroFlare(action.time, spec.attack.hit) : 0;
    for (const [m, [gain, peak]] of lights) m.emissiveIntensity = gain * (1 + peak * flare);
    mixer.update(0);
  }
  return { group, periods, pose, contact };
}
