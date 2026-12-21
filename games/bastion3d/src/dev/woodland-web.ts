// The webbing spider's silk on the ground: a torn orb web that shoots open from the bite, clings to whatever stands on
// it and frays away once the biting stops. One textured sheet, set each frame from when it was laid.
import { fbm, sstep } from '@wc3dev/render';
import { mix, positionGeometry, smoothstep, texture, transformNormalToView, uniform, uv, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { WEB_PATCH as WEB } from '../data/thornwood-skills.ts';
import { groundY } from '../world/heights.ts';
import type { WoodlandFx } from './woodland-fx.ts';
import { webSheet } from './woodland-props.ts';

export class WebPatch {
  private readonly mesh: T.Mesh;
  private readonly open = uniform(0);
  private readonly fray = uniform(0);
  private readonly cling = uniform(0);
  private laid = -1e9;
  private bitten = -1e9;

  constructor() {
    const geo = new T.PlaneGeometry(1, 1, 24, 24).rotateX(-Math.PI / 2);
    const mat = new T.MeshStandardNodeMaterial({ side: T.DoubleSide, roughness: 0.42, transparent: true });
    const p = positionGeometry;
    const r = p.xz.length().mul(2);
    mat.positionNode = p.add(vec3(0, sstep(0.3, 0.02, r).mul(this.cling), 0));
    const silk = texture(webSheet, uv());
    const edge = r.toVarying();
    // strands reach the rim one by one, and holes eat it from the rim back
    const ragged = fbm(vec3(p.xz.mul(5), 2)).toVarying();
    const reach = sstep(0, -0.18, edge.add(ragged.mul(0.25)).sub(this.open.mul(1.7)));
    const whole = smoothstep(-0.05, 0.05, ragged.mul(0.5).add(1).sub(edge.mul(0.35)).sub(this.fray.mul(1.6)));
    mat.opacityNode = silk.a.mul(reach).mul(whole).mul(0.92);
    // venom has run into the silk round the bite
    mat.colorNode = mix(silk.rgb.mul(0.85), vec3(0.16, 0.06, 0.22), sstep(0.42, 0.05, edge.add(ragged.mul(0.3))));
    mat.normalNode = transformNormalToView(vec3(0, 1, 0));
    mat.depthWrite = false;
    this.mesh = new T.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
  }

  clear(): void {
    this.laid = this.bitten = -1e9;
  }

  /** A bite `age` seconds ago at `at`: lays the web, or keeps the one already there alive. */
  bite(t: number, age: number, at: T.Vector3): void {
    if (t - this.bitten > WEB.hold + WEB.fray) {
      this.laid = t - age;
      this.mesh.position.set(at.x, groundY(at.x, at.z) + 0.05, at.z);
    }
    this.bitten = t - age;
  }

  /** `tall` metres of whatever stands in it: the silk climbs that high round its feet. */
  draw(fx: WoodlandFx, t: number, tall: number): void {
    fx.hold(this.mesh);
    const age = t - this.laid;
    const fray = (t - this.bitten - WEB.hold) / WEB.fray;
    if (age < 0 || fray >= 1) return;
    this.mesh.visible = true;
    this.mesh.scale.set(WEB.size, 1, WEB.size);
    this.open.value = 1 - (1 - Math.min(1, age / WEB.open)) ** 3;
    this.cling.value = tall * this.open.value;
    this.fray.value = Math.max(0, fray);
  }
}
