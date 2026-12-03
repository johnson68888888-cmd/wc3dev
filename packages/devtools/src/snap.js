// dev helper: save what the WebGL canvas shows to <repo>/.snaps/<name>.png through the dev server (POST /__snap),
// so the image can be opened from disk. Works with preserveDrawingBuffer:false because the read happens in a
// requestAnimationFrame callback queued after the page's own render callback.
//   await devSnap(renderer.domElement, 'houses')   -> resolves to the saved file path
export function devSnap(canvas, name = 'snap') {
  return new Promise((res, rej) =>
    requestAnimationFrame(() => {
      const url = canvas.toDataURL('image/png');
      fetch('/__snap?name=' + encodeURIComponent(name), { method: 'POST', body: url })
        .then((r) => r.text())
        .then(res, rej);
    }),
  );
}
