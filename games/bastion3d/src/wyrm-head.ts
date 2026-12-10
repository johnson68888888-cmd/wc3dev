// Sculpted Frost Wyrm (冰霜巨龙) 2-joint vertebral neck, angular horned dragon skull, recessed cyan eyes & fanged jaw.
import * as THREE from 'three/webgpu';
import { boneMat, boneTube, coreMat, iceMat, wyrmPart } from './wyrm-mats.ts';

function buildSkullHorns(neckTop: THREE.Group, sx: number): void {
  // Heavy angular brow-armor ridge shielding a recessed blazing cyan eye slit
  neckTop.add(
    wyrmPart(new THREE.BoxGeometry(0.14, 0.08, 0.44), boneMat, [sx * 0.22, 0.21, 0.42], [0.14, sx * 0.22, -sx * 0.34]),
  );
  neckTop.add(
    wyrmPart(new THREE.BoxGeometry(0.082, 0.052, 0.16), coreMat, [sx * 0.235, 0.145, 0.55], [0, sx * 0.24, 0]),
  );
  // Colossal ribbed primary swept dragon horn + secondary temple horn + icy cheek frill spike
  neckTop.add(
    boneTube(
      [
        [sx * 0.16, 0.22, 0.18],
        [sx * 0.4, 0.48, -0.22],
        [sx * 0.52, 0.6, -0.78],
        [sx * 0.4, 0.68, -1.26],
      ],
      0.09,
      0.016,
      8,
      6,
    ),
  );
  neckTop.add(
    boneTube(
      [
        [sx * 0.24, 0.12, 0.16],
        [sx * 0.42, 0.16, -0.24],
        [sx * 0.48, 0.22, -0.62],
      ],
      0.052,
      0.014,
      5,
      5,
    ),
  );
  neckTop.add(wyrmPart(new THREE.ConeGeometry(0.055, 0.4, 4), iceMat, [sx * 0.26, 0.02, 0.14], [-0.78, 0, -sx * 0.72]));
  for (let f = 0; f < 5; f++) {
    const len = f === 0 ? 0.18 : 0.13 - f * 0.01;
    neckTop.add(
      wyrmPart(
        new THREE.ConeGeometry(0.024, len, 4),
        boneMat,
        [sx * (0.16 - f * 0.014), -0.09, 0.56 + f * 0.17],
        [Math.PI - 0.12, 0, 0],
      ),
    );
  }
}

function buildSkullDetails(neckTop: THREE.Group): void {
  const cranium = new THREE.CylinderGeometry(0.24, 0.3, 0.62, 6);
  cranium.rotateX(Math.PI / 2);
  cranium.scale(1.06, 0.7, 1);
  neckTop.add(wyrmPart(cranium, boneMat, [0, 0.1, 0.26]));
  const snout = new THREE.CylinderGeometry(0.1, 0.24, 0.86, 6);
  snout.rotateX(Math.PI / 2);
  snout.scale(1.02, 0.64, 1);
  neckTop.add(wyrmPart(snout, boneMat, [0, 0.03, 0.9]));
  neckTop.add(wyrmPart(new THREE.BoxGeometry(0.08, 0.12, 0.82), boneMat, [0, 0.16, 0.78], [0.12, 0, 0]));
  neckTop.add(wyrmPart(new THREE.ConeGeometry(0.075, 0.32, 4), iceMat, [0, 0.18, 1.24], [0.52, 0, 0]));
  for (const sx of [-1, 1]) buildSkullHorns(neckTop, sx);
}

/** Builds the Frost Wyrm's 2-joint vertebral neck, angular horned dragon skull & articulated fanged lower jaw. */
export function buildWyrmHead(): { neckBase: THREE.Group; neckTop: THREE.Group; jaw: THREE.Group } {
  const neckBase = new THREE.Group();
  neckBase.position.set(0, 0.2, 1.05);
  neckBase.add(
    boneTube(
      [
        [0, 0, 0],
        [0, 0.16, 0.42],
        [0, 0.26, 0.82],
      ],
      0.16,
      0.14,
      6,
      6,
    ),
  );
  for (let i = 0; i < 4; i++) {
    const ny = 0.04 + i * 0.07;
    const nz = 0.14 + i * 0.22;
    neckBase.add(wyrmPart(new THREE.TorusGeometry(0.18 - i * 0.01, 0.045, 5, 8), boneMat, [0, ny, nz], [0.22, 0, 0]));
    neckBase.add(wyrmPart(new THREE.ConeGeometry(0.06, 0.34, 4), iceMat, [0, ny + 0.24, nz], [-0.48, 0, 0]));
  }
  const neckTop = new THREE.Group();
  neckTop.position.set(0, 0.26, 0.82);
  buildSkullDetails(neckTop);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.07, 0.24);
  const mandible = new THREE.CylinderGeometry(0.085, 0.19, 0.9, 6);
  mandible.rotateX(Math.PI / 2);
  mandible.scale(1, 0.46, 1);
  jaw.add(wyrmPart(mandible, boneMat, [0, -0.04, 0.52]));
  jaw.add(wyrmPart(new THREE.ConeGeometry(0.055, 0.28, 4), iceMat, [0, -0.14, 0.86], [-2.4, 0, 0]));
  jaw.add(wyrmPart(new THREE.SphereGeometry(0.15, 7, 5), coreMat, [0, 0.02, 0.44]));
  for (const sx of [-1, 1]) {
    for (let f = 0; f < 4; f++) {
      jaw.add(
        wyrmPart(
          new THREE.ConeGeometry(0.02, 0.11, 4),
          boneMat,
          [sx * (0.13 - f * 0.014), 0.04, 0.4 + f * 0.17],
          [0.14, 0, 0],
        ),
      );
    }
  }
  neckTop.add(jaw);
  neckBase.add(neckTop);
  return { neckBase, neckTop, jaw };
}
