// One reversible change of the temple into its inner chamber. All times come from the visible work order.
import * as T from 'three/webgpu';
import { clearAccent } from './front-posture.mjs';
import { bell, ease } from './geometry.mjs';
import { risePose } from './rise.mjs';
import { air } from './ritual-air.mjs';
import { prepare } from './ritual-parts.mjs';
import paths from './sockets.json';
import { emit } from './works-air.mjs';

const both = [-1, 1];
const size = { F02: 5.36, F04: 4.46, F06: 5.27, F08: 5.98 };
const base = { F02: 0.458, F04: 0.49, F06: 0.49, F08: 0.369 };

function occupant(frame, body, id) {
  const root = body.scene;
  const mixer = new T.AnimationMixer(root);
  const idle = mixer.clipAction(T.AnimationClip.findByName(body.animations, 'Idle'));
  idle.play();
  frame.add(root);
  const rig = { root, id };
  const king = id === 'F02';
  const [head, x, y, z] = paths.F02.body.Visor;
  const mask = king ? root.getObjectByName(head) : null;
  const eyes = new T.Vector3();
  return {
    eyes,
    show(p, t, age, beat) {
      root.visible = age < 0 && p > 0.18;
      if (!root.visible) return;
      clearAccent(rig);
      mixer.setTime(t % idle.getClip().duration);
      root.scale.setScalar((king ? 3.85 : 3.38) / root.userData.rigHeight);
      root.position.set(king ? 0.12 : -0.25, (king ? 0.14 : 0.26) - 4 * (1 - ease((p - 0.18) / 0.32)), 0);
      risePose(rig, 0, king ? ease((p - 0.54) / 0.45) : beat);
      if (mask) frame.worldToLocal(mask.localToWorld(eyes.set(x, y, z)));
    },
    dispose() {
      mixer.stopAllAction();
      root.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
      });
    },
  };
}

function hatch(p) {
  const tear = ease(p.age / 0.32);
  const swell = (0.71 + 0.29 * ease(p.progress)) * (1 + p.beat * 0.039);
  p.size *= swell;
  for (const s of both) {
    const shell = p.parts[`shell${s}`];
    shell.rotation.x = s * (tear * 1.13 + p.beat * 0.019);
    shell.position.z = s * (0.08 + tear * 0.14);
    shell.rotation.z = -tear * 0.18;
  }
}

const wake = [0.21, 0.71, 0.46];
function stir(p, t) {
  for (let j = 0; j < 3; j++) {
    const s = j - 1;
    const neck = p.parts[`neck${s}`];
    const a = ease((p.progress - wake[j]) / 0.13);
    p.awake[j] = a;
    const lift = bell(p.age, 0, 0.13, 0.22, 0.53);
    neck.rotation.z = -0.23 * (1 - a) + a * (0.11 + 0.046 * Math.sin(t * 2.7 + j)) + 0.3 * lift;
    neck.rotation.x = s * (0.056 * a + 0.19 * lift);
    neck.updateMatrix();
    p.jaws[j].set(s ? 0.345 : 0.338, s ? 0.113 : 0.326, s * 0.235).applyMatrix4(neck.matrix);
    p.jaws[j].y += base.F06;
    p.jaws[j].multiplyScalar(p.size);
  }
}

function breakIron(p, t) {
  const r = p.age;
  p.parts.roof.rotation.z = ease((r - 0.08) / 0.36) * 1.36;
  const lock = p.parts.lock;
  const fly = ease((r - 0.045) / 0.47);
  lock.position.set(0.36 + 0.43 * fly, -0.04 + 0.19 * fly - 0.53 * fly * fly, 0.37 * fly);
  lock.rotation.z = -5 * fly;
  p.shell.rotation.z = 0.021 * p.beat * Math.sin(t * 42) * (1 - fly);
  for (const s of both) {
    const chain = p.parts[`chain${s}`];
    const door = p.parts[`gate${s}`];
    const u = ease((r - 0.044 * (s + 1)) / 0.44);
    chain.position.set(0.34 + 0.29 * u, -0.04 - 0.37 * u * u, 0.38 * s * u);
    chain.rotation.x = s * u * 1.92;
    const open = ease((r - 0.117 - 0.014 * s) / 0.2);
    door.rotation.y = -s * (1.8 * open + 0.27 * bell(r, 0.22, 0.34, 0.36, 0.61));
    door.position.z = s * (0.286 + 0.15 * open);
  }
}

function mount(temple, id, source, body) {
  const frame = new T.Group();
  const shell = source.clone();
  const floor = temple.position.y;
  frame.rotation.y = temple.rotation.y;
  temple.parent.add(frame);
  frame.add(shell);
  const actor = body && occupant(frame, body, id);
  const parts = Object.fromEntries(shell.children.map((m) => [m.name, m]));
  const p = {
    shell,
    id,
    parts,
    eyes: actor?.eyes,
    awake: [0, 0, 0],
    jaws: [new T.Vector3(), new T.Vector3(), new T.Vector3()],
  };
  function step(t, progress, age) {
    const open = ease(progress / 0.15);
    const restore = ease((age - 1.49) / 1.16);
    const visible = open * (1 - restore);
    const sink = ease((age - (id === 'F06' ? 0.12 : 0.67)) / (id === 'F06' ? 0.47 : 0.96));
    temple.position.y = floor - (floor * 2 + 0.42) * visible;
    temple.visible = visible < 1;
    frame.position.y = -(1 - open) * 5.9;
    shell.visible = sink < 1;
    p.age = age;
    p.progress = progress;
    p.size = size[id];
    p.beat =
      (0.24 + 0.76 * progress) * (0.5 + 0.5 * Math.sin(t * (id === 'F08' ? 3.86 : 3.31))) ** (id === 'F08' ? 12 : 3);
    if (id === 'F04') hatch(p);
    if (id === 'F06') stir(p, t);
    if (id === 'F08') breakIron(p, t);
    shell.scale.setScalar(p.size);
    shell.position.set(0, p.size * base[id] - sink * 5.8, 0);
    actor?.show(progress, t, age, p.beat);
    emit(frame, p, air, t, open * (1 - sink));
  }
  function dispose() {
    temple.visible = true;
    temple.position.y = floor;
    actor?.dispose();
    frame.removeFromParent();
  }
  return { step, dispose };
}
export default { prepare, mount };
