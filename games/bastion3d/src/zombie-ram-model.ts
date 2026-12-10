// Ram / breacher figure (ZRANK.ram) on the walker rig (FIG_PIV): iron-yoked siege brute carrying a forward-slung
// spiked battering ram log on WEAPON_PART so the ramming attack thrusts it straight ahead.
import { FIG_COL, type Figure, JOINT, PART, SKIN, WEAPON_PART as W } from '@wc3dev/figure';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';

const RM = {
  skin: [0.17, 0.16, 0.14],
  iron: [0.13, 0.14, 0.16],
  ironHi: [0.3, 0.32, 0.36],
  harness: [0.22, 0.07, 0.04],
  timber: [0.46, 0.3, 0.13],
  timberEnd: [0.58, 0.42, 0.22],
  pants: [0.06, 0.055, 0.05],
} as const satisfies Record<string, Rgb>;

/** Heavy iron shoulder yoke and crimson-brown leather siege straps across the chest. */
function siegeYoke(F: Figure): void {
  F.box(0.56, 0.09, 0.18, [0, 1.5, -0.02], PART.torso, RM.iron, [0.1, 0, 0], SKIN.metal);
  F.strap({ sx: 1, col: RM.harness, w: 0.045 });
  F.strap({ sx: -1, col: RM.harness, w: 0.045 });
  for (const sx of [-1, 1]) {
    F.put(
      new THREE.ConeGeometry(0.036, 0.13, 5),
      [sx * 0.26, 1.59, -0.01],
      PART.torso,
      RM.ironHi,
      [0, 0, -sx * 0.35],
      SKIN.metal,
    );
  }
}

/** Massive forward-slung battering ram attached to WEAPON_PART (along -y in rest space, aimed forward by ram pose). */
function batteringRam(F: Figure): void {
  const [hx, hy, hz] = JOINT.hand(-1);
  const a: Vec3 = [hx + 0.06, hy + 0.55, hz + 0.08];
  const b: Vec3 = [hx + 0.06, hy - 0.95, hz + 0.08];
  F.T([a, b], 0.115, W, RM.timber, SKIN.leather, { tub: 3, rad: 7, lump: 0.06, freq: 3 });
  // heavy spiked iron ram cap at the striking tip (-y end)
  F.put(
    new THREE.CylinderGeometry(0.135, 0.125, 0.24, 7),
    [b[0], b[1] - 0.04, b[2]],
    W,
    RM.iron,
    [0, 0, 0],
    SKIN.metal,
  );
  F.put(new THREE.ConeGeometry(0.11, 0.2, 6), [b[0], b[1] - 0.24, b[2]], W, RM.ironHi, [Math.PI, 0, 0], SKIN.metal);
  F.B([0.1, 0.025, 0.1], a, W, RM.timberEnd, SKIN.leather, 0.04, [6, 4]);
  F.fine(() => {
    for (const dy of [0.22, -0.24, -0.62]) {
      F.put(
        new THREE.CylinderGeometry(0.126, 0.126, 0.055, 7),
        [b[0], hy + dy, b[2]],
        W,
        RM.ironHi,
        [0, 0, 0],
        SKIN.metal,
      );
    }
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      F.put(
        new THREE.ConeGeometry(0.026, 0.09, 4),
        [b[0] + Math.cos(ang) * 0.14, b[1] - 0.04, b[2] + Math.sin(ang) * 0.14],
        W,
        RM.ironHi,
        [Math.sin(ang) * (Math.PI / 2), 0, -Math.cos(ang) * (Math.PI / 2)],
        SKIN.metal,
      );
    }
  });
}

/** The ram figure (rig pivots FIG_PIV): hulking siege breacher unmistakable by its forward iron-capped log. */
export const walkerRam = (F: Figure): void => {
  F.torso({ col: RM.skin, skin: 1, hunch: 0.26, w: 0.25, d: 0.17, chest: 0.22, lump: 0.09 });
  F.hips({ col: RM.pants, w: 0.22 });
  F.skirt({ col: RM.harness, y0: 0.99, h: 0.28, r0: 0.21, r1: 0.26, jag: 0.1, seed: 29 });
  F.belt({ col: RM.iron, buckle: RM.ironHi, w: 0.23 });
  F.neck({ col: RM.skin, r: 0.075 });
  F.head({ col: RM.skin, zombie: true, jaw: 0.04, s: 1.06 });
  siegeYoke(F);
  for (const sx of [-1, 1]) {
    F.arm(sx, { col: RM.skin, skin: RM.skin, sleeve: 'none', bracer: RM.iron, claw: true, r: 1.24, seed: 51 + sx });
    F.leg(sx, { col: RM.pants, skin: RM.skin, pants: 'long', boot: FIG_COL.dark, bootH: 0.22, r: 1.2, seed: 55 + sx });
  }
  batteringRam(F);
};
