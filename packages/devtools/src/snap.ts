// Dev helper: saves what the canvas shows to <repo>/.snaps/<name>.png through the dev server (POST /__snap).

/**
 * Resolves to the saved file path. Works with preserveDrawingBuffer: false because the read happens in a
 * requestAnimationFrame callback queued after the page's own render callback.
 */
export function devSnap(canvas: HTMLCanvasElement, name = 'snap'): Promise<string> {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  requestAnimationFrame(() => {
    const url = canvas.toDataURL('image/png');
    fetch(`/__snap?name=${encodeURIComponent(name)}`, { method: 'POST', body: url })
      .then((r) => r.text())
      .then(resolve, reject);
  });
  return promise;
}
