// Textures still on their way to the GPU. A model is built and its shaders compile while they land; whoever draws for
// the player waits for them here first.
const landing = new Set<Promise<unknown>>();

/** Nobody has to wait for `done` until the picture is shown. */
export function texturesLater(done: Promise<unknown>): void {
  landing.add(done);
  // whoever waits in texturesLanded hears of a failure
  done.then(
    () => landing.delete(done),
    () => {},
  );
}
/** Every texture handed over so far is on the GPU; fails as they do, once. */
export async function texturesLanded(): Promise<void> {
  const all = [...landing];
  landing.clear();
  await Promise.all(all);
}
