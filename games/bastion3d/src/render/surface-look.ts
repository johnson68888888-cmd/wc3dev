// Shared figure surface look (TSL) for the hero and soldiers: per aSkin class woven cloth with a muddy hem, scratched
// and worn plate, cracked leather and skin grain, as colour shade, roughness and bump height.
import { fbm, snoise, sstep } from '@wc3dev/render';
import { abs, attribute, clamp, float, fwidth, mix, positionGeometry, sin, smoothstep, step, vec3 } from 'three/tsl';
import type * as THREE from 'three/webgpu';

type F = THREE.Node<'float'>;

/** aSkin ids of the surface classes a figure uses (eye is optional; any other id shades as cloth). */
export interface SurfIds {
  readonly skin: number;
  readonly metal: number;
  readonly leather: number;
  readonly glow: number;
  readonly eye?: number;
}

/** Roughness per class (eyes and glow get 0.5). */
export interface SurfRough {
  readonly cloth: number;
  readonly metal: number;
  readonly leather: number;
  readonly skin: number;
}

/**
 * 1 while a pattern of `freq` rad/m resolves on screen, easing to 0 once a cycle spans fewer than ~4-8 px: fine
 * weave and scratches would otherwise alias into shimmer and bump sparkle at RTS distance.
 */
function resolves(freq: number): F {
  return sstep(
    0.25,
    0.12,
    fwidth(positionGeometry)
      .length()
      .mul(freq / (2 * Math.PI)),
  );
}

/** Surface class masks (0 / 1 per vertex) and the rest-pose noises shared by colour, roughness and bump. */
export function surfaces(ids: SurfIds) {
  const cls = attribute<'float'>('aSkin', 'float');
  const is = (k: number | undefined): F => (k === undefined ? float(0) : step(k - 0.5, cls).mul(step(cls, k + 0.5)));
  const metal = is(ids.metal);
  const leather = is(ids.leather);
  const glow = is(ids.glow);
  const eye = is(ids.eye);
  const skin = is(ids.skin);
  const cloth = float(1).sub(metal).sub(leather).sub(glow).sub(eye).sub(skin);
  const P = positionGeometry;
  return {
    metal,
    leather,
    glow,
    eye,
    skin,
    cloth,
    wear: fbm(P.mul(7)),
    grain: snoise(P.mul(38)),
    // snoise cells of 1/60 m: hairline scratches fade with them once a cell spans under ~4 px
    scratch: smoothstep(0.012, 0, abs(snoise(P.mul(vec3(60, 5, 60)).add(1.3)))).mul(resolves(60 * 2 * Math.PI)),
    crack: smoothstep(0.04, 0, abs(snoise(P.mul(24).add(5)))),
    weave: sin(P.x.add(P.z).mul(480))
      .mul(sin(P.y.mul(480)))
      .mul(resolves(480).mul(0.5))
      .add(0.5),
    hem: sstep(0.55, 0.08, P.y),
  };
}
export type Surf = ReturnType<typeof surfaces>;

/** Colour multiplier: weave and wear on cloth, grain / worn edges / scratches on plate, cracks on leather. */
export function surfShade(S: Surf): F {
  const cloth = S.weave
    .mul(0.07)
    .add(0.93)
    .mul(S.wear.mul(0.35).add(1))
    .mul(mix(1, 0.5, S.hem));
  const metal = S.grain
    .mul(0.06)
    .add(1)
    .mul(mix(1, 0.62, sstep(0.05, -0.45, S.wear)))
    .add(S.scratch.mul(0.025));
  const leather = S.wear.mul(0.3).add(1).mul(S.crack.mul(0.3).oneMinus());
  return cloth
    .mul(S.cloth)
    .add(metal.mul(S.metal))
    .add(leather.mul(S.leather))
    .add(S.grain.mul(0.05).add(1).mul(S.skin))
    .add(S.glow.add(S.eye));
}

export function surfRough(S: Surf, R: SurfRough): F {
  return clamp(
    S.cloth
      .mul(R.cloth)
      .add(S.metal.mul(S.scratch.mul(0.12).add(S.wear.mul(0.12)).add(R.metal)))
      .add(S.leather.mul(S.grain.mul(0.1).add(R.leather)))
      .add(S.skin.mul(R.skin))
      .add(S.glow.add(S.eye).mul(0.5)),
    0.08,
    1,
  );
}

/** Bump height: weave and wear on cloth, scratches on plate, wear minus cracks on leather. */
export function surfHeight(S: Surf): F {
  return S.weave
    .mul(0.15)
    .add(S.wear.mul(0.4))
    .mul(S.cloth)
    .add(S.scratch.mul(-0.2).add(S.grain.mul(0.15)).mul(S.metal))
    .add(S.wear.mul(0.6).sub(S.crack.mul(0.4)).mul(S.leather));
}
