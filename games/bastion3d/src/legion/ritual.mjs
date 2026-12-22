// The stage before a boss's temple. The body asleep on it plays the whole birth itself, on its own bones; the unit's
// body takes over from the pose it ends in. Every pose follows from the work order's clock.
import * as T from 'three/webgpu';
import { DRAW, LEAVE, RISE, WAKE } from '../data/rise.ts';
import { groundY } from '../world/heights.ts';
import { stageBeat } from './beats.ts';
import { stageRite } from './frame.mjs';
import { ease } from './geometry.mjs';
import { air } from './ritual-air.mjs';
import { rite } from './ritual-chains.mjs';
import { Mace } from './ritual-mace.mjs';
import { prepare } from './ritual-parts.mjs';
import { cage, cocoon } from './ritual-props.mjs';
import { crust, labour } from './ritual-stone.mjs';
import paths from './sockets.json';
import { setWeave } from './weave.mjs';
import { emit } from './works-air.mjs';

/** Seconds: the piece rises, the body knits together on it, the ruin starts to crumble, and is gone. */
const RAISE = 2.6;
const KNIT = { F06: [0.5, 4.6], rest: [1.8, 4.4] };
const CRUMBLE = 5;
function performer(body, clips, id) {
  const root = body.scene;
  const mixer = new T.AnimationMixer(root);
  const acts = Object.fromEntries(
    clips.map((clip) => {
      const act = mixer.clipAction(clip);
      act.play();
      act.paused = true;
      return [clip.name, act];
    }),
  );
  const at = (name, t, weight) => {
    const act = acts[name];
    act.enabled = weight > 0;
    act.time = Math.max(0, Math.min(t, act.getClip().duration));
    act.setEffectiveWeight(weight);
  };
  return (c) => {
    const { hold } = RISE[id];
    const woken = ease(c.wake / 0.4);
    const idle = c.wake > WAKE ? ease((c.wake - WAKE) / 0.2) : 0;
    const out = c.exit >= 0 ? ease(c.exit / 0.16) : 0;
    at(
      'Sleep',
      id === 'F06' ? (c.share > 0.2 ? labour(c.t) : 0) : c.t % acts.Sleep.getClip().duration,
      (1 - woken) * (1 - out),
    );
    at('Wake', c.wake, woken * (1 - idle) * (1 - out));
    at('Hold', Math.max(0, c.wake - WAKE) % hold, idle * (1 - out));
    at('Exit', c.exit, out);
    mixer.update(0);
  };
}

function clockOf(id, now) {
  const { hold } = RISE[id];
  const wake = Math.max(0, now.wake);
  return {
    t: now.t,
    wake,
    exit: now.exit,
    hold: wake > WAKE ? (wake - WAKE) % hold : -1,
    age: now.age,
    share: Math.min(1, now.share),
    beat: 0,
    ropes: [],
  };
}

/** Beats passed since the last frame are heard and felt once. */
function strike(id, frame, was, c) {
  for (const [clip, at, sound, power, dust] of RISE[id].beats) {
    const [a, b] = clip === 'Exit' ? [was.exit, c.exit] : clip === 'Wake' ? [was.wake, c.wake] : [was.hold, c.hold];
    if (!(a < at && at <= b) || b - at > 0.25 || (clip !== 'Exit' && c.exit >= 0)) continue;
    const p = frame.localToWorld(new T.Vector3(dust?.[0] ?? 1, 0, dust?.[1] ?? 0));
    stageBeat(sound, p.x, p.z, power);
  }
}

const moves = { F04: cocoon, F06: (_, body) => crust(body), F08: cage };

const GRABBED = { t: 0, wake: WAKE, exit: DRAW.grab, share: 1 };

class Stage {
  constructor({ temple, id, height, relic, body, clips, place, facing }) {
    const spec = RISE[id];
    this.id = id;
    this.spec = spec;
    this.seconds = spec.exit;
    this.end = spec.exit + CRUMBLE + LEAVE;
    this.root = body.scene;
    this.root.scale.setScalar(height / this.root.userData.rigHeight);
    this.mesh = this.root.getObjectByProperty('isSkinnedMesh', true);
    this.hip = this.mesh.skeleton.bones.find((b) => !b.parent.isBone);
    this.play = performer(body, clips, id);
    this.shell = relic?.clone();
    this.frame = new T.Group();
    this.frame.add(this.root);
    temple.parent.add(this.frame);
    this.frame.rotation.y = -facing;
    this.x = place.x - spec.field * Math.cos(facing);
    this.z = place.z - spec.field * Math.sin(facing);
    this.floor = groundY(this.x, this.z);
    const origin = temple.parent.getWorldPosition(new T.Vector3());
    this.frame.position.set(this.x, this.floor, this.z).sub(origin);
    if (this.shell) {
      this.frame.add(this.shell);
      this.shell.scale.setScalar(spec.size);
    }
    this.move = moves[id]?.(this.shell, this.root);
    if (body.held) this.mace = new Mace(body.held, this.root, this.frame, () => this.play(GRABBED));
    this.visor = id === 'F02' ? this.root.getObjectByName(paths.F02.body.Visor[0]) : null;
    this.state = { id, size: spec.size, root: this.root, frame: this.frame, facing, eyes: new T.Vector3() };
  }

  step(now) {
    const { id, was, frame, state } = this;
    const c = clockOf(id, now);
    this.stand(c, now.gone);
    if (!this.taken) this.mace?.step(c.exit, state.raise, state.fade);
    if (this.root.visible) this.act(c);
    this.move?.(c, was ? Math.max(0, Math.min(0.1, c.t - was.t)) : 0);
    if (was && now.gone <= 0) strike(id, frame, was, c);
    this.was = state.clock = c;
    state.awake = this.root.visible;
    emit(frame, state, air, c.t, 1 - state.fade);
    if (!this.taken || id !== 'F04') stageRite(() => rite(state), this.x, this.z, id === 'F06');
  }

  /** The piece comes up through the ground, the body knits together on it; in the end both crumble. */
  stand(c, gone) {
    const { spec, shell, root, state } = this;
    const raise = ease(c.age / RAISE);
    const cancelled = ease(gone / LEAVE);
    state.raise = raise;
    state.fade = Math.max(ease((c.exit - spec.exit - CRUMBLE) / LEAVE), cancelled);
    const [from, to] = KNIT[this.id] ?? KNIT.rest;
    root.visible = !this.taken && c.age > from;
    setWeave(root, ease((c.age - from) / (to - from)) * (1 - cancelled));
    if (!shell) return;
    const sway = raise < 1 ? 0.02 * Math.sin(c.t * 47) * (1 - raise) : 0;
    shell.position.set(sway, spec.size * (spec.base - 1.02 * (1 - raise)), 0);
    setWeave(shell, 1 - state.fade);
  }

  act(c) {
    const { root, frame, state, visor } = this;
    root.position.y = 0;
    this.play(c);
    frame.updateWorldMatrix(true, true);
    root.position.y = (this.where().y - this.floor) * ease(c.exit / 1.5);
    frame.updateWorldMatrix(true, true);
    if (!visor) return;
    const [, x, y, z] = paths.F02.body.Visor;
    frame.worldToLocal(visor.localToWorld(state.eyes.set(x, y, z)));
  }

  /** What the unit's own body starts from. The performer leaves the stage. */
  hand() {
    this.root.updateWorldMatrix(true, true);
    this.taken = true;
    this.state.taken = Math.max(0, this.was?.exit ?? 0);
    this.root.visible = false;
    const turns = this.mesh.skeleton.bones.map((b) => b.quaternion.clone());
    const at = this.hip.getWorldPosition(new T.Vector3());
    return { turns, at, held: this.mace?.leave() };
  }

  /** On the ground under its first bone. */
  where() {
    const p = this.hip.getWorldPosition(new T.Vector3());
    return p.setY(groundY(p.x, p.z));
  }

  dispose() {
    this.frame.removeFromParent();
    this.mesh.skeleton.dispose();
  }
}
const mount = (set) => new Stage(set);
export default { prepare, mount };
