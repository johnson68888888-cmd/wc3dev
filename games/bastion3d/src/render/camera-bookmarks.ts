// Camera bookmarks F5–F8: stored look-at target, zoom and yaw per slot (session state: the sim never reads them).
export interface CamPose {
  tx: number;
  tz: number;
  tdist: number;
  tyaw: number;
}
export const camMarks: (CamPose | null)[] = [null, null, null, null];

export function camMarksClear(): void {
  camMarks.fill(null);
}

export function camMarkSave(n: number, cam: CamPose): void {
  if (n < 0 || n >= camMarks.length) return;
  camMarks[n] = { tx: cam.tx, tz: cam.tz, tdist: cam.tdist, tyaw: cam.tyaw };
}

/** Moves the camera targets to bookmark n; false when it is empty. */
export function camMarkRecall(n: number, cam: CamPose): boolean {
  const m = camMarks[n];
  if (!m) return false;
  cam.tx = m.tx;
  cam.tz = m.tz;
  cam.tdist = m.tdist;
  cam.tyaw = m.tyaw;
  return true;
}
