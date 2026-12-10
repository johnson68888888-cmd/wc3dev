// Sculpted Frost Wyrm (冰霜巨龙 / Sindragosa) 3D rig assembly: hollow curved skeletal ribcage enclosing a spinning
// soul-core, scapula wing-anchors & tucked fore/hind talons, multi-fingered scalloped wings, barbed tail & skull.
import type { Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { buildWyrmHead } from './wyrm-head.ts';
import { boneMat, boneTube, buildBreath, coreMat, iceMat, scallopedPanel, wingMat, wyrmPart } from './wyrm-mats.ts';

interface WingRig {
  inner: THREE.Group;
  outer: THREE.Group;
}

interface WyrmRig {
  root: THREE.Group;
  wingL: WingRig;
  wingR: WingRig;
  neckBase: THREE.Group;
  neckTop: THREE.Group;
  jaw: THREE.Group;
  tailSegs: THREE.Group[];
  coreOrb: THREE.Mesh;
  coreRing: THREE.Mesh;
  breathOuter: THREE.Mesh;
  breathInner: THREE.Mesh;
  breathK: THREE.UniformNode<'float'>;
}

function buildWing(sx: number): WingRig {
  const inner = new THREE.Group();
  inner.position.set(sx * 0.44, 0.24, 0.34);
  inner.add(
    boneTube(
      [
        [0, 0, 0],
        [sx * 0.85, 0.14, 0.14],
        [sx * 1.62, 0.05, 0.22],
      ],
      0.115,
      0.088,
    ),
  );
  inner.add(wyrmPart(new THREE.ConeGeometry(0.078, 0.52, 5), boneMat, [sx * 1.62, 0.15, 0.44], [0.95, 0, -sx * 0.22]));
  inner.add(wyrmPart(new THREE.ConeGeometry(0.055, 0.45, 4), iceMat, [sx * 1.54, 0.22, 0.22], [0.35, 0, -sx * 0.45]));
  inner.add(wyrmPart(new THREE.ConeGeometry(0.048, 0.34, 4), iceMat, [sx * 0.82, 0.24, 0.18], [0.2, 0, -sx * 0.35]));
  inner.add(
    new THREE.Mesh(
      scallopedPanel([0, -0.02, 0], [sx * 1.62, 0.04, 0.2], [sx * 1.38, -0.1, -1.28], [0, -0.16, -1.15], 0.2),
      wingMat,
    ),
  );
  const outer = new THREE.Group();
  outer.position.set(sx * 1.62, 0.05, 0.22);
  const tips: readonly Vec3[] = [
    [sx * 2.32, 0.08, -0.18],
    [sx * 1.94, -0.06, -1.14],
    [sx * 1.15, -0.14, -1.65],
    [sx * 0.22, -0.16, -1.54],
  ];
  for (let i = 0; i < tips.length; i++) {
    const t = tips[i];
    const mid: Vec3 = [t[0] * 0.52, t[1] * 0.5 + 0.09, t[2] * 0.45 + 0.05];
    outer.add(boneTube([[0, 0, 0], mid, t], i === 0 ? 0.084 : 0.05, 0.018, 5, 5));
  }
  for (let i = 0; i < tips.length - 1; i++) {
    outer.add(new THREE.Mesh(scallopedPanel([0, 0, 0], tips[i], tips[i + 1], [0, -0.04, -0.06], 0.16, 0.06), wingMat));
  }
  inner.add(outer);
  return { inner, outer };
}

function buildRibs(root: THREE.Group): void {
  for (let i = 0; i < 6; i++) {
    const rz = 0.84 - i * 0.34;
    const w = 0.55 - Math.abs(i - 2) * 0.055;
    const drop = 0.47 - Math.abs(i - 2) * 0.04;
    for (const sx of [-1, 1]) {
      root.add(
        boneTube(
          [
            [sx * 0.08, 0.26, rz],
            [sx * w, 0.08, rz - 0.05],
            [sx * w * 0.72, -drop * 0.75, rz - 0.02],
            [sx * 0.08, -drop, rz + 0.05],
          ],
          0.056,
          0.036,
          6,
          5,
        ),
      );
    }
    root.add(wyrmPart(new THREE.ConeGeometry(0.088, 0.5 - i * 0.03, 5), iceMat, [0, 0.55, rz], [-0.42, 0, 0]));
  }
}

function buildWyrmLimbs(root: THREE.Group): void {
  for (const sx of [-1, 1]) {
    root.add(wyrmPart(new THREE.BoxGeometry(0.32, 0.12, 0.42), boneMat, [sx * 0.36, 0.26, 0.4], [0.18, 0, -sx * 0.35]));
    root.add(
      boneTube(
        [
          [sx * 0.28, -0.14, 0.52],
          [sx * 0.42, -0.5, 0.32],
          [sx * 0.34, -0.74, 0.58],
        ],
        0.072,
        0.036,
        5,
        5,
      ),
    );
    root.add(wyrmPart(new THREE.ConeGeometry(0.045, 0.26, 4), iceMat, [sx * 0.34, -0.82, 0.68], [1.1, 0, 0]));
    root.add(
      boneTube(
        [
          [sx * 0.24, -0.05, -0.92],
          [sx * 0.44, -0.52, -1.16],
          [sx * 0.36, -0.82, -1.62],
        ],
        0.09,
        0.042,
        5,
        5,
      ),
    );
    root.add(wyrmPart(new THREE.ConeGeometry(0.05, 0.3, 4), iceMat, [sx * 0.36, -0.9, -1.72], [-1.25, 0, 0]));
  }
}

function buildTorso(root: THREE.Group): { coreOrb: THREE.Mesh; coreRing: THREE.Mesh } {
  root.add(
    boneTube(
      [
        [0, 0.12, -1.25],
        [0, 0.26, -0.35],
        [0, 0.28, 0.45],
        [0, 0.22, 1.08],
      ],
      0.16,
      0.18,
      8,
      7,
    ),
  );
  buildRibs(root);
  buildWyrmLimbs(root);
  root.add(
    boneTube(
      [
        [0, -0.34, -0.7],
        [0, -0.44, 0.15],
        [0, -0.26, 0.88],
      ],
      0.075,
      0.11,
      5,
      5,
    ),
  );
  const coreOrb = wyrmPart(new THREE.IcosahedronGeometry(0.36, 1), coreMat, [0, -0.04, 0.16]);
  const coreRing = wyrmPart(new THREE.TorusGeometry(0.46, 0.038, 5, 12), iceMat, [0, -0.04, 0.16], [0.55, 0.25, 0]);
  root.add(coreOrb, coreRing);
  return { coreOrb, coreRing };
}

function buildTail(root: THREE.Group): THREE.Group[] {
  const segs: THREE.Group[] = [];
  let parent: THREE.Object3D = root;
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    g.position.set(0, i === 0 ? 0.08 : 0, i === 0 ? -1.2 : -0.68);
    const s = 1 - i * 0.16;
    const bone = new THREE.CylinderGeometry(0.1 * s, 0.14 * s, 0.72, 6);
    bone.rotateX(Math.PI / 2);
    g.add(wyrmPart(bone, boneMat, [0, 0, -0.36]));
    g.add(wyrmPart(new THREE.ConeGeometry(0.068 * s, 0.36 * s, 4), iceMat, [0, 0.22 * s, -0.34], [-0.55, 0, 0]));
    if (i === 4) {
      g.add(wyrmPart(new THREE.ConeGeometry(0.24, 0.96, 4), iceMat, [0, 0, -1.06], [-Math.PI / 2, 0.78, 0]));
      for (const sx of [-1, 1]) {
        g.add(
          wyrmPart(new THREE.ConeGeometry(0.095, 0.58, 4), iceMat, [sx * 0.22, 0, -0.66], [-Math.PI / 2, sx * 0.45, 0]),
        );
      }
    }
    parent.add(g);
    parent = g;
    segs.push(g);
  }
  return segs;
}

/** Builds the complete sculpted Frost Wyrm 3D rig and dual-layer Frost Breath meshes. */
export function buildWyrmRig(): WyrmRig {
  const root = new THREE.Group();
  root.visible = false;
  const { coreOrb, coreRing } = buildTorso(root);
  const wingL = buildWing(1);
  const wingR = buildWing(-1);
  root.add(wingL.inner, wingR.inner);
  const { neckBase, neckTop, jaw } = buildWyrmHead();
  root.add(neckBase);
  const tailSegs = buildTail(root);
  const { breathOuter, breathInner, breathK } = buildBreath();
  return { root, wingL, wingR, neckBase, neckTop, jaw, tailSegs, coreOrb, coreRing, breathOuter, breathInner, breathK };
}
