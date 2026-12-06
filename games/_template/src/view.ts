// Template view: WebGPU scene drawn from the world (player interpolated between steps), TSL materials, pickup rings.
import { lerp } from '@wc3dev/core';
import { fitWindow, groundPicker, ShockRings, setInstance, showInstances, warmUp } from '@wc3dev/render';
import { color, floor, mix, positionWorld, sin, time } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { RING_LOOK, VIEW } from './data/view.ts';
import { GAME, type Sim } from './sim.ts';

const { camera: CAM, ring: RING } = VIEW;

export type View = {
  readonly renderer: THREE.WebGPURenderer;
  /** Ground point under the screen point, or null off the ground. */
  pick(clientX: number, clientY: number): { x: number; z: number } | null;
  /** Pickup flash at (x, z). */
  ring(x: number, z: number): void;
  draw(dt: number): void;
};

export function createView(renderer: THREE.WebGPURenderer, sim: Sim): View {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(VIEW.background);
  const camera = new THREE.PerspectiveCamera(CAM.fov, 1, CAM.near, CAM.far);
  camera.position.set(CAM.x, CAM.y, CAM.z);
  camera.lookAt(0, 0, 0);
  const { hemi, sun: s } = VIEW;
  scene.add(new THREE.HemisphereLight(hemi.sky, hemi.ground, hemi.intensity));
  const sun = new THREE.DirectionalLight(s.color, s.intensity);
  sun.position.set(s.x, s.y, s.z);
  scene.add(sun);
  scene.add(groundMesh());
  const player = new THREE.Mesh(
    new THREE.SphereGeometry(VIEW.player.radius, 24, 16),
    new THREE.MeshStandardNodeMaterial(),
  );
  player.material.colorNode = color(VIEW.player.color);
  scene.add(player);
  const coins = coinMesh();
  scene.add(coins);
  const rings = new ShockRings(RING.pool, RING_LOOK);
  scene.add(rings.mesh);
  fitWindow(renderer, camera);
  // compile every pipeline (pooled rings included) behind the loading screen, not on first use
  warmUp(scene, () => renderer.render(scene, camera));
  const pickGround = groundPicker(camera);
  const hit = new THREE.Vector3();
  return {
    renderer,
    pick(cx, cy) {
      return pickGround(cx, cy, hit) ? { x: hit.x, z: hit.z } : null;
    },
    ring(x, z) {
      rings.fire(x, RING.lift, z, RING.size, RING.life);
    },
    draw(dt) {
      const w = sim.world;
      const a = sim.loop.alpha;
      player.position.set(lerp(w.px, w.x, a), VIEW.player.radius, lerp(w.pz, w.z, a));
      placeCoins(coins, sim);
      rings.step(dt);
      renderer.render(scene, camera);
    },
  };
}

/** Checkerboard ground in TSL: no textures. */
function groundMesh(): THREE.Mesh {
  const size = GAME.arena * 2 + 2;
  const g = VIEW.ground;
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: g.roughness });
  const checker = floor(positionWorld.x).add(floor(positionWorld.z)).mod(2);
  mat.colorNode = mix(color(g.dark), color(g.light), checker);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/** One instanced mesh for every coin slot; the glow pulses in the shader. */
function coinMesh(): THREE.InstancedMesh {
  const c = VIEW.coin;
  const mat = new THREE.MeshStandardNodeMaterial({ metalness: c.metalness, roughness: c.roughness });
  mat.colorNode = color(c.color);
  mat.emissiveNode = color(c.glow).mul(sin(time.mul(c.pulse)).mul(c.glowSwing).add(c.glowBase));
  const geo = new THREE.CylinderGeometry(c.radius, c.radius, c.depth, 20).rotateX(Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, mat, GAME.coinsMax);
  mesh.frustumCulled = false;
  showInstances(mesh, 0);
  return mesh;
}

function placeCoins(mesh: THREE.InstancedMesh, sim: Sim): void {
  const { coins } = sim.world;
  const spin = performance.now() / VIEW.coin.spinMs;
  let n = 0;
  for (let i = 0; i < coins.end; i++) {
    if (!coins.alive[i]) continue;
    setInstance(mesh, n++, coins.cols.x[i], VIEW.coin.height, coins.cols.z[i], spin + i);
  }
  showInstances(mesh, n);
}
