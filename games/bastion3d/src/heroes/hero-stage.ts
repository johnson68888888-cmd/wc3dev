// The stage all four heroes cast on: one set of capped pools and one patch of ground that remembers. Each cast is an
// age and a place; its pieces are worked out from those every frame (rites-*.ts), only the marks on the ground keep
// state.
import { attribute, mix, smoothstep, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { blaze } from '../caldera/caldera-ink.ts';
import { between } from '../data/cast-beat.ts';
import { isBlow, RITE_BLOW, type RiteKind, riteLife } from '../data/hero-rites.ts';
import { airInk } from '../fx/air-ink.ts';
import type { CardPool } from '../fx/cards.ts';
import { type BladeInk, Crescents } from '../fx/crescents.ts';
import { dice } from '../fx/dice.ts';
import { FireStage, type Tint } from '../fx/fire-stage.ts';
import { hitstopTrigger } from '../fx/hitstop.ts';
import { HotRock } from '../fx/hot-rock.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { seep } from '../scar/ink.ts';
import { RiteGround } from './rite-ground.ts';

export const DUST: Tint = [0.26, 0.2, 0.145];
export const MIST: Tint = [0.34, 0.45, 0.54];
/** Matter of a blade: `hue` of the pushed crescent. */
export const EDGE = { blood: -1, fire: 0, wind: 1, sun: 2 } as const;

/** Blood, flame, cold wind or sunlight, by `hue`; the keen edge burns lightest. */
const edgeInk: BladeInk = (flow, fine, back, keen, hue) => {
  const k = back.oneMinus().mul(0.5).add(flow.mul(0.4)).add(fine.mul(0.14)).add(0.2);
  const fire = blaze(k.clamp(0.1, 1)).add(vec3(1.5, 0.8, 0.22).mul(keen));
  const wind = mix(vec3(0.1, 0.17, 0.2), vec3(0.42, 0.56, 0.6), k.saturate()).add(vec3(0.55, 0.68, 0.72).mul(keen));
  const sun = mix(vec3(0.5, 0.17, 0.015), vec3(1.35, 0.68, 0.14), k.saturate()).add(vec3(0.9, 0.8, 0.5).mul(keen));
  const vein = smoothstep(0.42, 0.95, k.add(fine.mul(0.34)));
  const blood = mix(vec3(0.03, 0.001, 0.005), vec3(1.15, 0.01, 0.024), vein.mul(vein)).add(
    vec3(3.2, 0.3, 0.12).mul(keen.mul(keen)),
  );
  return mix(
    blood,
    mix(mix(fire, wind, smoothstep(0.4, 0.6, hue)), sun, smoothstep(1.4, 1.6, hue)),
    smoothstep(-0.6, -0.4, hue),
  );
};

/** Hot seams of his broken stone. */
const FORGE: Tint = [1.5, 0.42, 0.06];

export interface Rite {
  kind: RiteKind;
  x: number;
  z: number;
  yaw: number;
  /** Radius, or the length of a line, metres. */
  r: number;
  /** Height above the ground it starts from. */
  high: number;
  /** Size of its pieces, 1 = the skill at full strength. */
  power: number;
  /** Age now and at the last frame, seconds. */
  t: number;
  was: number;
  seed: number;
}

const MAX_RITES = 22;

/** The same stone as the scar king's, so all of it shares a pipeline. */
const SEAMS = {
  tinted: true,
  glow: (k: T.Node<'float'>): T.Node<'vec3'> => seep(attribute<'vec3'>('aTint', 'vec3'), k),
};

export class HeroStage extends FireStage {
  readonly blades = new Crescents(this.time, 48, edgeInk);
  readonly ground = new RiteGround(this.field);
  readonly live: Rite[] = [];
  private readonly columns: CardPool;
  /** Frozen turf with bones and coffin wood in its broken side. */
  readonly sod = new HotRock({ max: 40, shade: 1.5, ...SEAMS, piece: 'graveSod' });
  private clock = 0;
  private count = 0;
  private cx = 0;
  private cz = 0;

  constructor() {
    super({
      rock: 420,
      crust: 110,
      seams: { shade: 1.7, ...SEAMS },
      fade: [0.95, 5.5, 2.6],
    });
    this.group.add(this.sod.mesh);
    this.rock.tint(FORGE);
    this.crust.tint(FORGE);
    this.columns = airInk(this.time)('dust', 60, 4);
    this.group.add(this.columns.mesh);
    this.group.add(this.ground.mesh, this.blades.mesh);
  }

  /** Starts a cast; the oldest gives way when too many run, a mere blow first. */
  start(kind: RiteKind, x: number, z: number, r: number, yaw = 0, high = 0, power = 1): void {
    if (this.live.length >= MAX_RITES)
      this.live.splice(
        Math.max(
          0,
          this.live.findIndex((c) => isBlow(c.kind)),
        ),
        1,
      );
    this.live.push({ kind, x, z, yaw, r, high, power, t: 0, was: -1e-6, seed: ++this.count % 97 });
  }

  /** Keeps the window of remembered ground over (x, z); it only moves when that is near its edge. */
  watch(x: number, z: number): void {
    if (Math.hypot(x - this.cx, z - this.cz) < 7) return;
    this.cx = x;
    this.cz = z;
    this.field.centre(x, z);
    this.ground.centre(x, z);
  }

  /** Whether anything is to be drawn this frame. */
  get busy(): boolean {
    return this.live.length > 0 || this.field.alive;
  }

  /** Ages the casts; each gives its shake and picture hold once, on its blow. */
  age(dt: number): void {
    this.clock += dt;
    const home = this.spot.set(this.cx, 0, this.cz);
    this.begin(home, 0, this.clock);
    if (dt > 0) this.field.cool(dt);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const c = this.live[i];
      c.was = c.t === 0 && c.was < 0 ? c.was : c.t;
      c.t += dt;
      if (c.t > riteLife(c.kind)) this.live.splice(i, 1);
      else if (crossed(c, RITE_BLOW[c.kind].at) && inView(c.x, c.z, 6)) {
        camShake(RITE_BLOW[c.kind].shake * c.power);
        if (RITE_BLOW[c.kind].hold) hitstopTrigger(RITE_BLOW[c.kind].hold);
      }
    }
  }

  /** Flames stand up from the hot ground, then everything goes to the GPU. */
  finish(): void {
    this.stand(this.cx, this.cz, 0);
    if (this.field.alive) this.groundFire(this.clock);
    this.ground.changed();
    this.end();
    this.blades.end();
    this.sod.end();
    this.columns.end();
  }

  /** Dust driven outwards from the cast's centre, low and fast, then rolling to a stop. */
  dustRing(a: number, r: number, n: number, size: number, seed: number, tint: Tint, life = 0.95): void {
    if (a <= 0) return;
    for (let i = 0; i < n; i++) {
      const own = life * (0.7 + 0.5 * dice(i, seed + 40));
      const turn = ((i + dice(i, seed + 41) * 0.8) / n) * Math.PI * 2;
      const far = r * (0.25 + (0.6 + 0.2 * dice(i, seed + 42)) * (1 - Math.exp(-a * 7)));
      const p = this.at(Math.sin(turn) * far, Math.cos(turn) * far);
      const big = size * (0.55 + 0.75 * dice(i, seed + 43)) * (0.7 + a);
      this.dust(p.x, p.y + 0.25 + big * 0.22 + a * 0.35, p.z, big, i + seed, a / own, tint);
    }
  }

  /** Earth thrown straight up in a broken crown `r` wide and `high` metres tall: up in a blink, then it falls apart. */
  crown(a: number, r: number, high: number, n: number, seed: number): void {
    const life = 0.75;
    if (a <= 0 || a >= life) return;
    const [red, green, blue] = DUST;
    this.columns.tint(red * 0.62, green * 0.58, blue * 0.55);
    for (let i = 0; i < n; i++) {
      const turn = ((i + 0.7 * dice(i, seed)) / n) * Math.PI * 2;
      const far = r * (0.7 + 0.35 * dice(i, seed + 1)) * (1 + 0.5 * a);
      const tall = high * (0.5 + 0.7 * dice(i, seed + 2)) * Math.min(1, a / 0.1);
      const p = this.at(Math.sin(turn) * far, Math.cos(turn) * far);
      this.columns.face(p.x, p.y - 0.1, p.z, tall * 0.8, tall, i + seed, 0.12 + (0.88 * a) / life);
    }
  }

  /** Marks the ground at the cast's own (x, z). */
  mark(x: number, z: number, r0: number, r1: number, heat: number, cold: number, gain = 1): void {
    const p = this.at(x, z);
    this.field.ring(p.x, p.z, r0, r1, heat, cold, gain);
  }
}

/** The cast passed second `at` this frame. */
export const crossed = (c: Rite, at: number): boolean => c.was < at && c.t >= at;

/** Up fast with an overshoot, 0 before `a` = 0, 1 at rest. */
export function upthrust(a: number, rise: number): number {
  const u = between(0, rise, a);
  return u < 1 ? 1.2 * (1 - (1 - u) ** 2) : 1 + 0.2 * Math.exp(-(a - rise) * 16);
}
export const flat = new T.Vector3();
