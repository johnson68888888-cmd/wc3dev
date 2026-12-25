// Pictures for textures, decoded off the main thread: an <img> is decoded where it is uploaded and holds the page for
// 15-20 ms each.
import type { Texture } from 'three/webgpu';

/** Gives `texture` the picture at `url`; until then it is blank. */
export async function fillPicture(texture: Texture, url: string): Promise<void> {
  const file = await fetch(url);
  if (!file.ok) throw new Error(`${url}: ${file.status}`);
  texture.image = await createImageBitmap(await file.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  texture.needsUpdate = true;
}
