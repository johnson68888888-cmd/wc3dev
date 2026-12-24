// The black sun as things in the scene: the ball, its corona and the shadow it throws. Asked for frame by frame.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { Melt } from '../fx/melt.ts';
import { camera } from '../render/render.ts';
import { vec4Dial } from '../sky/cosmos-ink.ts';
import { blackBall, coronaInk, duskFloor, SUN_RIM } from './eclipse-ink.ts';
import { umbraFire } from './umbra-ink.ts';

export class Eclipse {
  readonly group = new T.Group();
  private readonly life = vec4Dial();
  private readonly at = vec4Dial();
  private readonly mood = vec4Dial();
  private readonly corner = uniform(new T.Vector2());
  private readonly ball = new T.Mesh(new T.SphereGeometry(1, 64, 40), blackBall(this.life));
  private readonly corona = new T.Mesh(new T.PlaneGeometry(2, 2), coronaInk(this.life));
  private readonly floor = duskFloor(this.at, this.mood, this.corner);
  /** Its fire, which parts at the lanes of the shadow. */
  readonly fire: Melt;
  private hung = false;
  private dark = false;

  constructor(time: T.Node<'float'>) {
    this.fire = new Melt(time, 14, 260, umbraFire(this.at, this.mood));
    this.corona.renderOrder = 8;
    this.corona.frustumCulled = false;
    this.group.add(this.fire.group, this.ball, this.corona, this.floor);
  }
  /** The sun `r` metres wide at (x, y, z); `tall` draws it out downwards; `gone` of its corona. */
  sun([x, y, z]: readonly number[], r: number, t: number, heat: number, gone = 0, tall = 1): void {
    if (r < 0.03) return;
    this.hung = true;
    this.ball.position.set(x, y, z);
    this.ball.scale.set(r / Math.sqrt(tall), r * tall, r / Math.sqrt(tall));
    this.corona.position.copy(this.ball.position);
    this.corona.quaternion.copy(camera.quaternion);
    this.corona.scale.setScalar(r / SUN_RIM);
    this.life.value.set(t, heat, gone, 0);
  }
  /** Its shadow `r` metres round (x, z), `dark` 0..1; lanes along `yaw` as bright as `lane`, `tense` 0..1. */
  shade(x: number, z: number, r: number, dark: number, yaw: number, lane: number, tense: number, t: number): void {
    if (dark <= 0.01) return;
    this.dark = true;
    this.at.value.set(x, z, r, dark);
    this.mood.value.set(yaw, lane, tense, t);
    this.corner.value.set(Math.round(x), Math.round(z));
  }
  end(): void {
    this.fire.end();
    this.ball.visible = this.corona.visible = this.hung;
    this.floor.visible = this.dark;
    if (!this.dark) this.at.value.w = 0;
    this.hung = this.dark = false;
  }
}
