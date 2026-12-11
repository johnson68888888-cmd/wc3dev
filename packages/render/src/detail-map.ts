// Image detail maps: a texture filled later from an image file (decoded without premultiplying, so a packed alpha
// channel keeps its own data) and triplanar sampling over rest-pose positions, so a map sticks to animated models
// without UVs.
import { abs, pow, texture, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';

/** An empty repeating data texture (no colour space, mipmapped); `loadImage` fills it. */
export function imageTexture(): THREE.Texture {
  const t = new THREE.Texture();
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Decodes the image at url into tex (every channel as stored) and marks it for upload. */
export async function loadImage(tex: THREE.Texture, url: string): Promise<void> {
  const blob = await (await fetch(url)).blob();
  tex.image = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  tex.needsUpdate = true;
}

/**
 * Triplanar sample of tex at p * scale (three axis-aligned projections blended by the normal n, sharpened by `sharp`):
 * pass rest-pose positionGeometry / normalGeometry so the map rides the skinned surface.
 */
export function triplanar(
  tex: THREE.Texture,
  p: THREE.Node<'vec3'>,
  n: THREE.Node<'vec3'>,
  scale: number,
  sharp = 4,
): THREE.Node<'vec4'> {
  const q = p.mul(scale);
  const w = pow(abs(n), sharp);
  const ws = w.x.add(w.y).add(w.z);
  const x = texture(tex, vec2(q.z, q.y));
  const y = texture(tex, vec2(q.x, q.z));
  const z = texture(tex, vec2(q.x, q.y));
  return x.mul(w.x).add(y.mul(w.y)).add(z.mul(w.z)).div(ws);
}
