// Drag to turn, wheel to zoom: the camera of every lab page. It looks at a point `rise` metres above the ground.
import { createInput } from '@wc3dev/input';
import { LAB_KEYS, LAB_PAGE, LAB_PAGES } from '../data/lab-pages.ts';
import { CAM } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';

export const orbit = { yaw: 0, pitch: 0.3, r: 10 };

/** Puts the camera on its orbit round (x, z). */
export function orbitAt(x: number, z: number, rise: number): void {
  const { yaw, pitch, r } = orbit;
  const y = groundY(x, z) + rise;
  const d = r * Math.cos(pitch);
  CAM.fix = { pos: [x + d * Math.sin(yaw), y + r * Math.sin(pitch), z + d * Math.cos(yaw)], at: [x, y, z] };
}

/** The surface under the lab's controls that takes the mouse. */
export function orbitSurface(root: HTMLElement, moved: () => void): void {
  const stage = document.createElement('div');
  stage.className = 'lab-stage';
  root.append(stage);
  createInput(stage, { orbit: ['mouse:left:drag'], zoom: ['wheel'] }).on({
    orbit: (g) => {
      orbit.yaw -= (g.x - g.px) * 0.006;
      orbit.pitch = Math.min(1.52, Math.max(0.02, orbit.pitch + (g.y - g.py) * 0.005));
      moved();
    },
    zoom: (g) => {
      orbit.r = Math.min(115, Math.max(1.1, orbit.r * Math.exp(g.wheel * 0.001)));
      moved();
    },
  });
}

/** Links to the other lab pages, which lie beside this one. */
export function pageLinks(nav: HTMLElement): void {
  for (const key of LAB_KEYS) {
    if (key === LAB_PAGE) continue;
    const a = document.createElement('a');
    a.textContent = LAB_PAGES[key];
    a.href = `./${encodeURIComponent(LAB_PAGES[key])}.html`;
    nav.append(a);
  }
}
