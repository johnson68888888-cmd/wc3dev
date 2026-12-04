// Template view: WebGPU scene drawn from the world (player interpolated between steps), TSL materials, pooled pickup rings.
import { fitWindow, warmUp } from '@wc3dev/render';
import { color, floor, mix, positionWorld, sin, time } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { VIEW } from './data/view.ts';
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
  const rings = ringPool(scene);
  fitWindow(renderer, camera);
  // compile every pipeline (pooled rings included) behind the loading screen, not on first use
  warmUp(scene, () => renderer.render(scene, camera));
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  return {
    renderer,
    pick(cx, cy) {
      ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null;
    },
    ring: rings.start,
    draw(dt) {
      const w = sim.world;
      const a = sim.loop.alpha;
      player.position.set(w.px + (w.x - w.px) * a, VIEW.player.radius, w.pz + (w.z - w.pz) * a);
      placeCoins(coins, sim);
      rings.update(dt);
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
  mat.emissiveNode = color(c.glow).mul(sin(time.mul(c.pulse)).mul(0.4).add(0.8));
  const geo = new THREE.CylinderGeometry(c.radius, c.radius, c.depth, 20).rotateX(Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, mat, GAME.coinsMax);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

const tmp = new THREE.Object3D();
function placeCoins(mesh: THREE.InstancedMesh, sim: Sim): void {
  const { coins } = sim.world;
  const spin = performance.now() / VIEW.coin.spinMs;
  let n = 0;
  for (let i = 0; i < coins.end; i++) {
    if (!coins.alive[i]) continue;
    tmp.position.set(coins.cols.x[i] as number, VIEW.coin.height, coins.cols.z[i] as number);
    tmp.rotation.set(0, spin + i, 0);
    tmp.updateMatrix();
    mesh.setMatrixAt(n++, tmp.matrix);
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
}

/** A fixed pool of expanding, fading rings (no allocation per pickup). */
function ringPool(scene: THREE.Scene): { start(x: number, z: number): void; update(dt: number): void } {
  const geo = new THREE.RingGeometry(RING.inner, RING.outer, 32).rotateX(-Math.PI / 2);
  const pool = Array.from({ length: RING.pool }, () => {
    const mat = new THREE.MeshBasicNodeMaterial({ color: RING.color, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat, age: RING.life as number };
  });
  let next = 0;
  return {
    start(x, z) {
      const r = pool[next] as (typeof pool)[number];
      next = (next + 1) % RING.pool;
      r.age = 0;
      r.mesh.position.set(x, 0.05, z);
      r.mesh.visible = true;
    },
    update(dt) {
      for (const r of pool) {
        if (!r.mesh.visible) continue;
        r.age += dt;
        const k = r.age / RING.life;
        r.mesh.visible = k < 1;
        r.mesh.scale.setScalar(1 + k * 2);
        r.mat.opacity = 1 - k;
      }
    },
  };
}
