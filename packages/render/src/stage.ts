// Moonlit night stage: tone mapping, fog, sky-dome environment, hemisphere fill, shadowed moon, key light, sky dome.
import { float } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { compileAhead } from './compile-ahead.ts';
import { type HeightFog, heightFog } from './fog.ts';
import { shadowTexelSize, snapToShadowTexels } from './math.ts';
import { skipHiddenMatrices } from './shown-matrices.ts';
import { nightSky } from './sky.ts';

type Rgb = readonly [number, number, number];

/** The sky is drawn behind everything, so the dome sits just inside the camera's far plane. */
const SKY_AT = 0.97;

/** All numbers of a stage; games keep them in a data table. */
export interface NightStageOpts {
  exposure: number;
  /** Height fog: exp² `density` at y = 0, thinning as exp(-falloff · y); moon-facing rays tint to `moonTint`. */
  fog: { color: Rgb; density: number; falloff: number; moonTint: Rgb; moonAmount: number; moonPower: number };
  envIntensity: number;
  hemi: { sky: Rgb; ground: Rgb; intensity: number };
  camera: { fov: number; near: number; far: number };
  /** Direction towards the moon (normalised here); `dist` = light distance from the followed point, m. */
  moon: { dir: Rgb; color: Rgb; intensity: number; dist: number };
  /** Half edge of the square shadow box, m; depth range; biases. */
  shadow: { map: number; half: number; far: number; bias: number; normalBias: number };
  /** Warm fill light (no shadow) at a fixed offset from the followed point. */
  key: { color: Rgb; intensity: number; offset: Rgb };
}

export interface NightStage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  moon: THREE.DirectionalLight;
  key: THREE.DirectionalLight;
  fog: THREE.Color;
  /** Live fog uniforms (density, falloff); the weather and night looks drive them. */
  fogLook: HeightFog;
  moonDir: THREE.Vector3;
  /** Settles once the sky's reflections are drawn: wait for it before the player sees a frame. */
  drawn: Promise<void>;
  /** Re-aims the moon / sun light (and the sky and fog glow that share `moonDir`); `follow` uses it from then on. */
  setMoonDir(x: number, y: number, z: number): void;
  /** Moves the moon (and its shadow box) and the key light onto a point. No allocation. */
  follow(x: number, y: number, z: number): void;
  /** This frame's moon shadow-camera frustum (call after follow / shadow box changes), to cull shadow-only casters
   *  (`InstanceCells.update`). The renderer recomputes the same matrices for the shadow pass. No allocation. */
  shadowFrustum(): THREE.Frustum;
}

const rgb = (c: Rgb): THREE.Color => new THREE.Color(...c);

function moonLight(o: NightStageOpts): THREE.DirectionalLight {
  const moon = new THREE.DirectionalLight(rgb(o.moon.color), o.moon.intensity);
  const s = o.shadow;
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(s.map);
  Object.assign(moon.shadow.camera, {
    left: -s.half,
    right: s.half,
    top: s.half,
    bottom: -s.half,
    near: 1,
    far: s.far,
  });
  moon.shadow.bias = s.bias;
  moon.shadow.normalBias = s.normalBias;
  return moon;
}

interface SkyEnvironment {
  texture: THREE.Texture;
  drawn: Promise<void>;
}

/**
 * Prefiltered night sky: one static snapshot of the dome, its shaders compiled in parallel first (the filter's alone
 * holds the GPU process 550 ms when drawn at once, and the menu with it). `drawn` settles once the texture is filled.
 */
function skyEnvironment(renderer: THREE.WebGPURenderer, fog: THREE.Color, moonDir: THREE.Vector3): SkyEnvironment {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  const sky = nightSky({ fog: fog.clone(), moonDir: moonDir.clone(), time: float(0), radius: 50 });
  scene.add(sky);
  let target: THREE.CubeRenderTarget | null = null;
  const draw = (): THREE.CubeRenderTarget => {
    target = pmrem.fromScene(scene, 0.04, 0.1, 100, { renderTarget: target });
    return target;
  };
  const compiled = compileAhead(renderer, draw);
  // the WebGL backend compiles nothing ahead: `draw` hasn't run and fills the texture now
  const ahead = target !== null;
  const { texture } = target ?? draw();
  const drawn = compiled.then(() => {
    if (ahead) draw();
    sky.geometry.dispose();
    (sky.material as THREE.Material).dispose();
    pmrem.dispose();
  });
  return { texture, drawn };
}

/** Sets up the renderer's tone mapping and shadows and builds the scene; the caller fits the camera to the window. */
export function nightStage(renderer: THREE.WebGPURenderer, time: THREE.Node<'float'>, o: NightStageOpts): NightStage {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = o.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  skipHiddenMatrices(scene);
  const fog = rgb(o.fog.color);
  scene.background = fog.clone();
  scene.environmentIntensity = o.envIntensity;
  const camera = new THREE.PerspectiveCamera(o.camera.fov, innerWidth / innerHeight, o.camera.near, o.camera.far);
  scene.add(new THREE.HemisphereLight(rgb(o.hemi.sky), rgb(o.hemi.ground), o.hemi.intensity));
  const moonDir = new THREE.Vector3(...o.moon.dir).normalize();
  const fogLook = heightFog({ ...o.fog, color: fog, moonDir, moonTint: rgb(o.fog.moonTint) });
  scene.fogNode = fogLook.node;
  const sky = skyEnvironment(renderer, fog, moonDir);
  scene.environment = sky.texture;
  const moon = moonLight(o);
  const key = new THREE.DirectionalLight(rgb(o.key.color), o.key.intensity);
  scene.add(moon, moon.target, key, key.target);
  scene.add(nightSky({ fog, moonDir, time, radius: o.camera.far * SKY_AT }));
  const [kx, ky, kz] = o.key.offset;
  const snapIn = new THREE.Vector3();
  const snapOut = new THREE.Vector3();
  const follow = (x: number, y: number, z: number): void => {
    const sc = moon.shadow.camera;
    snapToShadowTexels(
      snapIn.set(x, y, z),
      moonDir,
      shadowTexelSize(sc.left, sc.right, moon.shadow.mapSize.x),
      snapOut,
    );
    moon.target.position.copy(snapOut);
    moon.position.copy(snapOut).addScaledVector(moonDir, o.moon.dist);
    key.target.position.set(x, y, z);
    key.position.set(x + kx, y + ky, z + kz);
  };
  follow(0, 0, 0);
  const setMoonDir = (x: number, y: number, z: number): void => void moonDir.set(x, y, z).normalize();
  const shadowFrustum = (): THREE.Frustum => {
    moon.updateMatrixWorld();
    moon.target.updateMatrixWorld();
    moon.shadow.updateMatrices(moon);
    return moon.shadow.getFrustum();
  };
  return { scene, camera, moon, key, fog, fogLook, moonDir, drawn: sky.drawn, setMoonDir, follow, shadowFrustum };
}
