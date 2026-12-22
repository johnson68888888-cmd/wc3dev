// The forge accents use the final mixed pose. A visible hero needs no extra material pass or private particle pool.
import * as THREE from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { FORGE_ART, FORGE_LIGHT } from '../data/forge-art.ts';
import type { HeroKind } from '../data/hero.ts';
import type { GlbHeroKey } from '../data/hero-glb.ts';
import { chargeWeapon } from '../fx/awakening-arrows.ts';
import { FX } from '../fx/particles.ts';
import { camera } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { AWAKE, awakeHeat, awakening } from './awaken-state.ts';
import { frostArc } from './forge-frost.ts';
import { bloodSwords, groundMist, vents } from './forge-mantle.ts';
import { ForgePen } from './forge-pen.ts';
import { ForgePower, signature } from './forge-power.ts';
import { forgeSurface } from './forge-surface.ts';
import { forgeWeapon, shieldLight } from './forge-weapon.ts';
import { pinions } from './forge-wings.ts';
import { guardian } from './frost-guardian.ts';
import { FrostTrace } from './frost-trace.ts';
import type { HeroGlbAnim } from './hero-glb-anim.ts';
import { sunlight } from './sun-brush.ts';

type Channel = ReturnType<typeof forgeSurface>;
/** Where the light gathers, metres up the weapon from its socket. */
const TIP: Record<HeroKind, number> = { watcher: 0, iron: 0.6, blademaster: 0.7, lichking: 0.8 };
const at = new THREE.Vector3();
type Tick = (dt: number, flare: number, anim: HeroGlbAnim) => void;
const mantle = { watcher: pinions, iron: vents, blademaster: bloodSwords };

function channel(
  root: THREE.Object3D,
  mats: THREE.MeshStandardMaterial[],
  color: THREE.Color,
  weapon: boolean,
): Channel[] {
  const list: Channel[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const i = mats.indexOf(mesh.material as THREE.MeshStandardMaterial);
    if (i < 0) return;
    const s = forgeSurface(mesh, color, weapon);
    mats[i] = s.m;
    list.push(s);
  });
  return list;
}

function sockets(root: THREE.Object3D) {
  function joint(name: string): THREE.Object3D {
    const socket = root.getObjectByName(name);
    if (!socket) throw new Error(`Missing equipment socket ${name} on ${root.name}`);
    return socket;
  }
  return {
    head: joint('head'),
    grip: root.getObjectByName('sword-edge') ?? joint('forge-edge'),
    shield: root.getObjectByName('forge-shield'),
    neck: joint('neck'),
    left: joint('upperarm_l'),
    right: joint('upperarm_r'),
  };
}
type Sockets = ReturnType<typeof sockets>;

function surfaces(
  k: HeroKind,
  bone: THREE.Object3D,
  body: Channel[],
  weapon: Channel[],
  power: ForgePower,
  p: ForgePen,
): void {
  const art = FORGE_ART[k];
  const [y, z] = art.eye;
  const h = signature(power.helm);
  const w = power.weapon;
  for (const s of weapon) s.light.set(w * (0.67 + p.hit), 0, Math.max(0, w - FORGE_LIGHT.low) * 2.4, 0);
  bone.updateWorldMatrix(true, false);
  for (const s of body) {
    s.visor.copy(bone.matrixWorld).invert();
    s.visor.elements[13] -= y;
    s.visor.elements[14] -= z;
    s.light.set(
      bone.matrixWorld.elements[13],
      power.suit ** 2 * art.rim,
      power.helm * (0.44 + h * (1.48 + p.hit + 0.24 * Math.sin(p.time * 3.3))),
      k === 'lichking' ? signature(power.suit) * (1 + 0.65 * p.hit) : 0,
    );
  }
}

function cloak(p: ForgePen, k: HeroKind, root: THREE.Object3D, s: Sockets, glow: number): void {
  if (k === 'lichking') {
    p.place(root);
    groundMist(p, 1, glow);
    groundMist(p, -1, glow);
    return;
  }
  p.place(k === 'iron' ? s.left : s.neck, root);
  mantle[k](p, 1, glow);
  if (k === 'iron') p.place(s.right, root);
  mantle[k](p, -1, glow);
  if (s.shield) {
    p.place(s.shield);
    shieldLight(p, glow);
  }
}

function armour(p: ForgePen, k: HeroKind, root: THREE.Object3D, s: Sockets, b: number): void {
  const glow = signature(b);
  if (glow > 0) cloak(p, k, root, s, glow);
  if (!p.tick || (k === 'lichking' && !p.hit)) return;
  p.place(root);
  const a = p.time * 43.71;
  const d = 0.28 + 0.18 * Math.sin(p.time * 21.3);
  const pool = k === 'lichking' ? FX.souls : k === 'blademaster' ? FX.wisps : FX.embers;
  p.mote(pool, d * Math.cos(a), glow ? 0.064 : 0.91, d * Math.sin(a), 0.47 + d, 0.46, b * 0.058);
  if (k === 'lichking' && glow) p.mote(pool, 0.5 * Math.cos(a), 0.12, 0.37 * Math.sin(a), 0.27, 0.76, glow * 0.31);
}
function weaponLight(p: ForgePen, k: HeroKind, s: Sockets, w: number): void {
  const strength = signature(w);
  if (k === 'blademaster') sunlight.material.color.setRGB(1, 1 - 0.89 * strength, 1 - 0.68 * strength);
  if (w <= FORGE_LIGHT.low || (!strength && !p.hit)) return;
  p.place(s.grip);
  forgeWeapon[k](p, strength + (1 - strength) * p.hit * w);
}

function frostStrike(
  p: ForgePen,
  root: THREE.Object3D,
  power: ForgePower,
  anim: HeroGlbAnim,
  neck: THREE.Object3D,
): void {
  const suitPower = signature(power.suit);
  if (suitPower) guardian(p, root, suitPower, anim, neck, true);
  else if (signature(power.weapon) && anim.cur === anim.idx.Attack)
    guardian(p, root, signature(power.weapon) * anim.w[0][anim.cur], anim, neck, false);
}
function shadowArmour(color: THREE.Color, suit: Channel[], active: boolean): void {
  color.setHex(active ? 0x9681ff : 0x45ccff);
  for (const b of suit) b.m.color.setHex(active ? 0xb6a8ce : 0xffffff);
}
function backView(k: HeroKind, root: THREE.Object3D): boolean {
  const e = root.matrixWorld.elements;
  return (
    (k === 'watcher' || k === 'lichking') &&
    (camera.position.x - e[12]) * e[8] + (camera.position.z - e[14]) * e[10] < 0
  );
}
function markTip(k: HeroKind, grip: THREE.Matrix4): void {
  if (AWAKE.t >= 0) AWAKE.tip.setFromMatrixColumn(grip, 1).multiplyScalar(TIP[k]).add(at.setFromMatrixPosition(grip));
}
export function forgeLook(
  key: GlbHeroKey,
  root: THREE.Object3D,
  body: THREE.MeshStandardMaterial[],
  weapon?: THREE.MeshStandardMaterial[],
  shield?: THREE.MeshStandardMaterial[],
): Tick {
  // Keep the 65-joint pipeline shared with non-upgradable bodies. Their light stays at zero.
  if (key === 'ghoul' || !weapon) {
    channel(root, body, new THREE.Color(0), false);
    return () => {};
  }
  const k = key === 'hero' ? 'watcher' : key;
  const color = new THREE.Color(FORGE_ART[k].color);
  const s = sockets(root);
  const suit = channel(root, body, color, false);
  const blade = channel(root, weapon, color, true);
  const guard = shield ? channel(root, shield, color, true) : [];
  const power = new ForgePower();
  const p = new ForgePen();
  const trace = k === 'lichking' ? new FrostTrace() : null;
  let beat = 0;
  return (dt, flare, anim) => {
    power.update(G.hero.upgrades[k], PREFS.gearGlow && anim.cur !== anim.idx.Die, dt, awakening());
    p.hit = flare + awakeHeat();
    markTip(k, s.grip.matrixWorld);
    p.time += dt;
    beat += dt;
    p.tick = beat >= FORGE_LIGHT.period;
    if (p.tick) beat %= FORGE_LIGHT.period;
    surfaces(k, s.head, suit, blade, power, p);
    for (const g of guard) g.light.set(signature(power.suit) * (0.085 + 0.14 * flare), 0, 1.4, 0);
    // The weapon and mantle share a transparent batch. Paint the farther accent first.
    const behind = backView(k, root);
    if (behind) weaponLight(p, k, s, power.weapon);
    if (power.suit > 0) armour(p, k, root, s, power.suit);
    if (!behind) weaponLight(p, k, s, power.weapon);
    if (signature(power.weapon)) chargeWeapon(k, s.grip, anim.cur === anim.idx.Attack);
    if (trace) {
      shadowArmour(color, suit, signature(power.suit) > 0);
      frostStrike(p, root, power, anim, s.neck);
      const force = signature(power.weapon) * flare;
      trace.sample(s.grip.matrixWorld, p.time, force > 0);
      frostArc(trace, p, force);
    }
  };
}
