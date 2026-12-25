// Per-site moving parts and the production clock.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { begin, clock, emit, end, loop } from './works-air.mjs';
import { factory, idle } from './works-factory.mjs';
import { prepare, surface } from './works-material.mjs';
import { breach, wake } from './works-props.mjs';
import { runs } from './works-trails.mjs';

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));

function mount(root, id) {
  const active = uniform(0);
  const workTime = uniform(0);
  const pressY = uniform(0);
  const bucketY = uniform(0);
  const charge = uniform(0);
  const heart = uniform(0);
  const commands = uniform(new T.Vector2());
  const swing = uniform(0);
  const state = { clock, active, workTime, pressY, bucketY, charge, heart, commands, swing };
  root.traverse((o) => {
    if (o.isMesh) surface(o, id, state);
  });
  // the horns stay all but silent without a call
  const rest = id === 'T04' ? 0.15 : 0.35;
  const extra = id === 'T04' ? wake(state) : id === 'T05' ? breach(clock) : null;
  if (extra) root.add(extra);
  function dispose() {
    root.traverse((o) => {
      if (o.isMesh) o.material.dispose();
    });
    extra?.geometry.dispose();
  }
  function step(dt, producing) {
    const pace = dt * 2.3;
    active.value += Math.min(pace, Math.max(-pace, (producing ? 1 : rest) - active.value));
    const a = active.value;
    workTime.value += dt * a;
    const t = workTime.value;
    const quarryBeat = loop(t / 4.9);
    bucketY.value = -0.18 + 0.39 * (ease((quarryBeat - 0.06) / 0.29) - ease((quarryBeat - 0.57) / 0.235));
    swing.value = 0.085 * Math.sin(clock.value * 1.67);
    const phase = loop(t / 2.45);
    pressY.value =
      -0.17 +
      0.408 * (ease((phase - 0.065) / 0.38) - ease((phase - 0.513) / 0.107)) +
      0.032 * Math.exp(-((phase - 0.638) ** 2) / 0.00021);
    charge.value = Math.exp(-((phase - 0.62) ** 2) / 0.00137);
    heart.value = (0.55 + 0.45 * Math.sin(clock.value * 4.8)) ** 5;
    commands.value.set(Math.exp(-loop(t / 6.7) * 18) * a, Math.exp(-loop(t / 6.7 - 0.108) * 18) * a);

    if (extra && id === 'T04') extra.visible = a > 0.3;
    emit(root, state, runs[id], id === 'R06' || id === 'R04' ? clock.value : t, a);
  }
  return { step, dispose };
}
export default { prepare, mount, begin, end, factory, idle, includes: (id) => Object.hasOwn(runs, id) };
