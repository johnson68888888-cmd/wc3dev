// Template view: WebGPU scene drawn from the world (player interpolated between steps), TSL materials, pooled pickup rings.
import { color, floor, mix, positionWorld, sin, time } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GAME, type Sim } from './sim.ts';

const RINGS = 8;
const RING_LIFE = 0.5;

export type View = {
  readonly renderer: THREE.WebGPURenderer;
  /** Ground point under the screen point, or null off the ground. */
  pick(clientX: number, clientY: number): { x: number; z: number } | null;
  /** Pickup flash at (x, z). */
  ring(x: number, z: number): void;
  draw(dt: number): void;
};

export async function createView(canvas: HTMLCanvasElement, sim: Sim, forceWebGL: boolean): Promise<View> {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL });
  await renderer.init();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10161c);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.set(0, 26, 22);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x203018, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(6, 12, 4);
  scene.add(sun);
  const ground = groundMesh();
  scene.add(ground);
  const player = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), new THREE.MeshStandardNodeMaterial());
  player.material.colorNode = color(0x4fc3f7);
  scene.add(player);
  const coins = coinMesh();
  scene.add(coins);
  const rings = ringPool(scene);
  const resize = (): void => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();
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
      player.position.set(w.px + (w.x - w.px) * a, 0.5, w.pz + (w.z - w.pz) * a);
      placeCoins(coins, sim);
      rings.update(dt);
      renderer.render(scene, camera);
    },
  };
}

/** Checkerboard ground in TSL: no textures. */
function groundMesh(): THREE.Mesh {
  const size = GAME.arena * 2 + 2;
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
  const checker = floor(positionWorld.x).add(floor(positionWorld.z)).mod(2);
  mat.colorNode = mix(color(0x23392c), color(0x2d4a38), checker);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/** One instanced mesh for every coin slot; the glow pulses in the shader. */
function coinMesh(): THREE.InstancedMesh {
  const mat = new THREE.MeshStandardNodeMaterial({ metalness: 0.8, roughness: 0.3 });
  mat.colorNode = color(0xffc640);
  mat.emissiveNode = color(0x7a4a00).mul(sin(time.mul(5)).mul(0.4).add(0.8));
  const geo = new THREE.CylinderGeometry(0.4, 0.4, 0.08, 20).rotateX(Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, mat, GAME.coinsMax);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

const tmp = new THREE.Object3D();
function placeCoins(mesh: THREE.InstancedMesh, sim: Sim): void {
  const { coins } = sim.world;
  const spin = performance.now() / 400;
  let n = 0;
  for (let i = 0; i < coins.end; i++) {
    if (!coins.alive[i]) continue;
    tmp.position.set(coins.cols.x[i] as number, 0.6, coins.cols.z[i] as number);
    tmp.rotation.set(0, spin + i, 0);
    tmp.updateMatrix();
    mesh.setMatrixAt(n++, tmp.matrix);
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
}

/** A fixed pool of expanding, fading rings (no allocation per pickup). */
function ringPool(scene: THREE.Scene): { start(x: number, z: number): void; update(dt: number): void } {
  const geo = new THREE.RingGeometry(0.5, 0.65, 32).rotateX(-Math.PI / 2);
  const pool = Array.from({ length: RINGS }, () => {
    const mat = new THREE.MeshBasicNodeMaterial({ color: 0xffe08a, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat, age: RING_LIFE };
  });
  let next = 0;
  return {
    start(x, z) {
      const r = pool[next] as (typeof pool)[number];
      next = (next + 1) % RINGS;
      r.age = 0;
      r.mesh.position.set(x, 0.05, z);
      r.mesh.visible = true;
    },
    update(dt) {
      for (const r of pool) {
        if (!r.mesh.visible) continue;
        r.age += dt;
        const k = r.age / RING_LIFE;
        r.mesh.visible = k < 1;
        r.mesh.scale.setScalar(1 + k * 2);
        r.mat.opacity = 1 - k;
      }
    },
  };
}
