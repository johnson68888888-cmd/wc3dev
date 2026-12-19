// All point lights of a scene in one shader loop over the lit ones in view, instead of three's full lighting code per
// light in every lit shader: idle lights and those out of range cost a pixel next to nothing.
import {
  float,
  getDistanceAttenuation,
  If,
  Loop,
  positionView,
  renderGroup,
  uniform,
  uniformArray,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

/** Lights drawn at most per view; the rest of the lit ones are left out. */
const MAX = 32;

/** What a light's setup reads from the builder. */
interface LightingContext {
  positionView?: THREE.Node<'vec3'>;
  lightingModel: { direct(light: object, builder: THREE.NodeBuilder): void };
  reflectedLight: { directDiffuse: THREE.Node<'vec3'>; directSpecular: THREE.Node<'vec3'> };
}

const vec4s = (): THREE.Vector4[] => Array.from({ length: MAX }, () => new THREE.Vector4());
const frustum = new THREE.Frustum();
const viewProjection = new THREE.Matrix4();
const bounds = new THREE.Sphere();

/** Writes the lit lights whose sphere touches `camera`'s view: `spheres` (view-space position, range) and `colors`
 *  (colour × intensity, decay). Returns how many. A light without a range (distance 0) is left out. */
export function packLights(
  lights: readonly THREE.PointLight[],
  camera: THREE.Camera,
  spheres: readonly THREE.Vector4[],
  colors: readonly THREE.Vector4[],
): number {
  viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(viewProjection, camera.coordinateSystem, camera.reversedDepth);
  let n = 0;
  for (const L of lights) {
    if (n === spheres.length) break;
    if (L.intensity <= 0 || L.distance <= 0) continue;
    const at = bounds.center.setFromMatrixPosition(L.matrixWorld);
    bounds.radius = L.distance;
    if (!frustum.intersectsSphere(bounds)) continue;
    at.applyMatrix4(camera.matrixWorldInverse);
    spheres[n].set(at.x, at.y, at.z, L.distance);
    const k = L.intensity;
    colors[n++].set(L.color.r * k, L.color.g * k, L.color.b * k, L.decay);
  }
  return n;
}

/** The loop: per view, the lit lights whose sphere touches the view frustum, as uniform arrays. */
class PointLightLoop extends THREE.Node {
  static get type(): string {
    return 'PointLightLoop';
  }

  lights: THREE.PointLight[] = [];
  private readonly spheres = vec4s();
  private readonly colors = vec4s();
  private readonly sphere = uniformArray(this.spheres, 'vec4').setGroup(renderGroup);
  private readonly color = uniformArray(this.colors, 'vec4').setGroup(renderGroup);
  private readonly count = uniform(0, 'int').setGroup(renderGroup);

  constructor() {
    super();
    this.updateType = THREE.NodeUpdateType.RENDER;
  }

  override isCacheable(): boolean {
    return false;
  }

  override update({ camera }: THREE.NodeFrame): undefined {
    if (camera) this.count.value = packLights(this.lights, camera, this.spheres, this.colors);
  }

  override setup(builder: THREE.NodeBuilder): undefined {
    const context = builder.context as LightingContext;
    const { reflectedLight } = context;
    const at = context.positionView ?? positionView;
    const directDiffuse = vec3(0).toVar();
    const directSpecular = vec3(0).toVar();
    Loop(this.count, ({ i }: { i: THREE.Node<'int'> }) => {
      const sphere = this.sphere.element(i) as unknown as THREE.Node<'vec4'>;
      const toLight = sphere.xyz.sub(at).toVar();
      const d = toLight.length().toVar();
      If(d.lessThan(sphere.w), () => {
        const color = this.color.element(i) as unknown as THREE.Node<'vec4'>;
        const fade = getDistanceAttenuation({
          lightDistance: d,
          cutoffDistance: sphere.w,
          decayExponent: float(color.w),
        });
        context.lightingModel.direct(
          {
            lightDirection: toLight.div(d).toVar(),
            lightColor: color.rgb.mul(fade).toVar(),
            lightNode: { light: {}, shadowNode: null },
            reflectedLight: { directDiffuse, directSpecular },
          },
          builder,
        );
      });
    });
    reflectedLight.directDiffuse.addAssign(directDiffuse);
    reflectedLight.directSpecular.addAssign(directSpecular);
  }
}

/** A scene's lights: point lights without a shadow go to the loop, every other light keeps three's own code. */
class LoopedLightsNode extends THREE.LightsNode {
  static get type(): string {
    return 'LoopedLightsNode';
  }

  private readonly loop = new PointLightLoop();
  private readonly others: THREE.Light[] = [];

  /** Called every render: reuses its arrays. */
  override setLights(lights: THREE.Light[]): this {
    const points = this.loop.lights;
    points.length = 0;
    this.others.length = 0;
    for (const L of lights) {
      if (L instanceof THREE.PointLight && !L.castShadow) points.push(L);
      else this.others.push(L);
    }
    return super.setLights(lights);
  }

  override getBuiltinLights(): THREE.Light[] {
    return this.others;
  }

  override setupLightsNode(builder: THREE.NodeBuilder): THREE.LightingNode[] {
    return [...super.setupLightsNode(builder), this.loop as unknown as THREE.LightingNode];
  }
}

/** The renderer's lighting (`renderer.lighting`): adding, removing or hiding a point light recompiles nothing. */
export class LoopedLighting extends THREE.Lighting {
  override createNode(lights: THREE.Light[] = []): THREE.LightsNode {
    return new LoopedLightsNode().setLights(lights);
  }
}
