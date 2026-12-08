// Player capture tools: PNG screenshot of the game canvas and fullscreen toggle (no fallbacks).

/** Download name of a screenshot: seed and wave identify the game moment. */
export function screenshotName(seed: number, wave: number): string {
  return `bastion3d-${seed}-${wave}.png`;
}

/** Renders one frame via `draw`, then saves the canvas as a PNG download; false if the browser gave no blob. */
export async function screenshot(canvas: HTMLCanvasElement, draw: () => void, name: string): Promise<boolean> {
  draw();
  // toBlob snapshots the canvas synchronously, so the frame just drawn is the one saved
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url));
  return true;
}

/** Enters fullscreen, or leaves it when already in. */
export async function toggleFullscreen(): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
}
