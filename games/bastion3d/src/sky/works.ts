// The forge's halls and power plants at work: each runs its own loop on a clock that the supply speeds up or stops.
import * as T from 'three/webgpu';
import { type SkyId, SUPPLY, type Supply } from '../data/sky-lab.ts';
import { prop } from '../render/prop.ts';
import { Arm } from './arm.ts';
import { Machine } from './machine.ts';
import { bayOpen, REPAIR } from './shifts.ts';
import { eased } from './tower-gear.ts';

type P3 = readonly [number, number, number];
const mix = (a: P3, b: P3, k: number): [number, number, number] => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
/** 0..1 between `from` and `to` seconds. */
export const during = (t: number, from: number, to: number): number => eased((t - from) / (to - from));

export class Plant {
  /** Seconds its loop has run at full supply. */
  t = 0;
  /** What reaches it now, 0..1.9; it winds up and runs down. */
  power = 1;
  /** Seconds since it was asked to open, wake or launch; -1: closed and quiet. */
  act = -1;
  supply: Supply = 'on';
  /** It has nothing to do: its loop waits. */
  idle = false;
  /** Its shield is closed. */
  shield = false;
  readonly m: Machine;
  private readonly run: (w: Plant) => void;
  constructor(m: Machine) {
    this.m = m;
    this.run = LOOPS[m.id]?.(m) ?? (() => {});
  }
  frame(dt: number): void {
    this.power += (SUPPLY[this.supply].run - this.power) * Math.min(1, dt * 1.6);
    if (this.power < 0.01) this.power = 0;
    if (!this.idle) this.t += dt * this.power;
    if (this.act >= 0) this.act += dt * Math.min(1, this.power);
    this.run(this);
  }
}

/** Seconds one gun takes through the workshop. */
const SHIFT = 9;
export const SEAT: P3 = [-0.9, 2.05, -0.5];
function workshop(m: Machine): (w: Plant) => void {
  // a turret of the forge's own cannon, its barrel set by the claw and welded in by the drill
  const gun = new Machine('T01');
  const house = gun.part('turret');
  const barrel = gun.part('barrel');
  const cart = new T.Group();
  barrel.removeFromParent();
  house.position.set(0, 0.61, 0);
  cart.add(house);
  m.root.children[0].add(cart);
  const claw = new Arm(m, ['armR', 'fore'], [0.35, -1.75, -2]);
  const drill = new Arm(m, ['armL', 'drill'], [-0.15, -2.45, 0.1], 5);
  const rack: P3 = [1.6, 3.1, 4.6];
  const lift: P3 = [0.9, 5.6, 2.2];
  const set: P3 = [SEAT[0] + 1.25, SEAT[1] + 1.75, SEAT[2]];
  const weld: P3 = [SEAT[0] + 0.7, SEAT[1] + 2.2, SEAT[2] - 1.6];
  const away: P3 = [-0.6, 5.3, -3];
  return ({ t }) => {
    const u = t % SHIFT;
    // up out of the pit, along the rail to its seat, on to the end and down again
    const x = -3.4 + (SEAT[0] + 3.4) * during(u, 0.5, 2) + 7 * during(u, 6.8, 8.3);
    const y = SEAT[1] - 4.4 * (1 - during(u, 0, 0.6) + during(u, 8.3, SHIFT));
    cart.position.set(x, y, SEAT[2]);
    const to =
      u < 3.6
        ? mix(mix(rack, lift, during(u, 1.4, 2.4)), set, during(u, 2.5, 3.5))
        : mix(mix(set, lift, during(u, 4.2, 5.2)), rack, during(u, 5.4, 6.6));
    claw.reach(to);
    m.pose('claw', [0, 0, 0]);
    const held = u > 0.9 && u < 3.8;
    if (held && barrel.parent !== m.part('claw')) m.part('claw').add(barrel);
    if (!held && barrel.parent !== house) house.add(barrel);
    if (held) barrel.position.set(-0.9, -1.9, -0.25);
    else barrel.position.copy(gun.pivot('barrel'));
    barrel.visible = u > 0.9;
    const work = during(u, 3.7, 4.3) * (1 - during(u, 6.2, 6.8));
    const shake = work > 0.9 ? Math.sin(t * 9) * 0.22 : 0;
    drill.reach(mix(away, [weld[0] + shake, weld[1], weld[2]], work));
  };
}
/** Whether the workshop's drill is on the metal. */
export const welding = (w: Plant): boolean => w.t % SHIFT > 4.3 && w.t % SHIFT < 6.2;

/** The station's bay: where its patient stands and the spots that are worked on. */
function station(m: Machine): (w: Plant) => void {
  const claw = new Arm(m, ['armR', 'foreR'], [1, -2.1, -2.7]);
  const drill = new Arm(m, ['armL', 'foreL'], [2.1, -1.9, 1.35]);
  const spots: readonly [P3, P3][] = [
    [
      [1.5, 3, 0.5],
      [1.2, 3.1, -0.8],
    ],
    [
      [0.3, 3.4, 0.6],
      [2.3, 2.7, -0.6],
    ],
    [
      [-0.8, 3, 0.6],
      [0.2, 3.3, -0.7],
    ],
  ];
  return ({ t, power }) => {
    const u = (t % REPAIR) / REPAIR;
    const k = Math.min(2, Math.floor(u * 3));
    const part = u * 3 - k;
    const [a, b] = spots[k];
    const [c, d] = spots[(k + 1) % 3];
    // it works at one spot, then lifts off and swings to the next
    const go = eased((part - 0.72) / 0.28);
    const up = Math.sin(Math.PI * go) * 1.1;
    const jig = go > 0 ? 0 : Math.sin(t * 11) * 0.1;
    const sag = 1.4 * Math.max(0, 0.3 - power);
    const [p, q] = [mix(a, c, go), mix(b, d, go)];
    claw.reach([p[0] + jig, p[1] + up - sag, p[2]]);
    drill.reach([q[0], q[1] + up * 0.8 - sag, q[2] + jig]);
  };
}

/** Seconds of the vault's opening, start to end. */
const VAULT = 5.2;
function vault(m: Machine): (w: Plant) => void {
  const hoard = new T.Group();
  for (const [name, size, x, z] of [
    ['lootChest', 1.7, 0.5, 0],
    ['oathCrystal', 1.5, 0.1, 1.2],
    ['soulStone', 1.2, 0.9, -1.15],
    ['lootChest', 1.2, 1, 1],
  ] as const) {
    const { geo, mat } = prop(name, size, true);
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(1.4 + x, 1.75, z);
    mesh.rotation.y = Math.PI / 2 + z * 0.3;
    hoard.add(mesh);
  }
  hoard.visible = false;
  m.root.children[0].add(hoard);
  return ({ act }) => {
    const a = Math.max(0, act);
    // three locks, each turned against the last, then the door is drawn and rolled aside
    const hub = during(a, 0.2, 0.9) * 2.1 + during(a, 2.5, 2.9) * 1.05;
    const inner = -during(a, 1, 1.7) * 1.57 - during(a, 2.5, 2.9) * 0.5;
    const outer = during(a, 1.8, 2.4) * 1.05;
    const pull = during(a, 3, 3.4) * 0.75;
    const roll = during(a, 3.5, VAULT) * 4.3;
    const move: P3 = [pull, 0, roll];
    m.pose('hub', [hub + roll / 2.45, 0, 0], move);
    m.pose('inner', [inner + roll / 2.45, 0, 0], move);
    m.pose('outer', [outer + roll / 2.45, 0, 0], move);
    hoard.visible = a > 2.9;
    m.charge = during(a, 0.2, 3);
  };
}
const LOOPS: Partial<Record<SkyId, (m: Machine) => (w: Plant) => void>> = {
  B01B: workshop,
  B05: vault,
  P03: station,
  B02: (m) => (w) => {
    const u = (w.t % 6) / 6;
    const c = u < 0.75 ? eased(u / 0.75) : Math.max(0, 1 - (u - 0.75) * 9);
    m.charge = c * Math.min(1, w.power);
    m.pose(
      'crystal',
      [0, w.t * (0.35 + 0.1 * c), 0],
      [0, Math.sin(w.t * 0.9) * 0.22 * Math.min(1, w.power) + c * 0.5, 0],
    );
  },
  B03: (m) => (w) => {
    // asleep the wings are drawn in; woken, they gather and are thrown wide
    const breath = Math.sin(w.t * 0.8) * 0.035;
    const a = w.act;
    const wide =
      a < 0 ? 0.45 + 0.4 * Math.min(1, w.power) : 0.85 - 0.85 * during(a, 0, 1.6) + 1.25 * during(a, 2.5, 2.85);
    const fold = 0.62 * (1 - wide) + breath;
    m.pose('wingR', [fold, -0.35 * (1 - wide), 0]);
    m.pose('wingL', [-fold, 0.35 * (1 - wide), 0]);
    const up = a < 0 ? 0 : during(a, 0.4, 2.5) * 2.2 - during(a, 2.5, 2.7) * 1.4;
    m.pose('core', [0, w.t * (0.4 + up * 1.2), 0], [0, Math.sin(w.t * 1.1) * 0.25 + up, 0]);
    m.charge = a < 0 ? 0.15 : during(a, 0.2, 2.5) * (1 - during(a, 5, 7)) * 1.6;
  },
  B04C: (m) => (w) => {
    m.pose('visor', [0, 0, bayOpen(w.t, 0) * 0.62]);
    m.pose('doorR', [0, 0, bayOpen(w.t, 1) * 1.25]);
    m.pose('doorL', [0, 0, bayOpen(w.t, 2) * 1.25]);
  },
  P01: (m) => (w) => {
    const a = w.t * 2.6;
    m.pose('wheel', [a, 0, 0]);
    m.pose('piston', [0, 0, 0], [0, Math.sin(a) * 0.3, 0]);
  },
  P02: (m) => (w) => {
    const beat = Math.max(0, 1 - ((w.t * 0.7) % 1) * 4);
    m.pose('ring', [w.t * 0.9, 0, 0]);
    m.pose('core', [0, w.t * 2, w.t * 0.7], [0, Math.sin(w.t * 1.7) * 0.1, 0]);
    m.charge = beat * Math.min(1, w.power);
  },
  P04: (m) => (w) => {
    // current walks round the six coils; past full supply the whole crown opens and stays lit
    const over = Math.max(0, Math.min(1, (w.power - 1.05) / 0.7));
    for (let k = 0; k < 6; k++) {
      const a = [0, 1.05, 2.09, 3.14, 4.19, 5.24][k];
      const now = Math.max(over, 1 - Math.min(1, Math.abs(((w.t * 1.6 - k + 9) % 6) - 1)));
      const out = 0.12 * now * Math.min(1, w.power) + over * 0.55;
      const tilt = over * 0.3;
      m.pose(
        `coil${k}`,
        [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt],
        [Math.cos(a) * out, 0.25 * over, Math.sin(a) * out],
      );
    }
    m.pose('lever', [over * 0.7 - 0.25, 0, 0]);
    m.pose('crystal', [0, w.t * (0.8 + over * 5), 0], [0, over * 0.9 + Math.sin(w.t * 1.4) * 0.06, 0]);
    m.charge = over;
  },
  P05: (m) => (w) => {
    const grip = Math.sin(w.t * 1.5) * 0.05 * Math.min(1, w.power);
    m.pose('clawR', [0.14 * Math.min(1, w.power) + grip, 0, 0]);
    m.pose('clawL', [-0.14 * Math.min(1, w.power) - grip, 0, 0]);
  },
  P06: (m) => (w) => m.pose('orb', [0, w.t * 0.7, 0], [0, Math.sin(w.t * 1.3) * 0.12 * Math.min(1, w.power), 0]),
};
