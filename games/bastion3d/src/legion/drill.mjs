// Horde combat • drill

import { groundY } from '../world/heights.ts';
import { burningRidge, trialBlast, trialShock, trialVolley } from './boss-effects.mjs';
import { trialBreath, trialBurst, trialCocoon, trialPoison, trialSilk, trialSoul } from './boss-magic.mjs';
import { shackleBurst } from './boss-weight.mjs';
import { oakDraw } from './contact.mjs';
import { lightHex, localSample, tones, vector } from './geometry.mjs';
import { jailFinal } from './jail-ult.mjs';
import { auraPoints } from './oak-aura.mjs';
import { sideOf } from './plume.mjs';
import paths from './sockets.json';
import { trialSocket } from './timing.mjs';

function drawDrill(a, root, index, phase, duration, { time, states, cast, front }) {
  const id = a.id;
  const s = front;
  const fw = vector(Math.sin(a.turn), 0, Math.cos(a.turn));
  const local = localSample(a, root);
  const floor = (x, z) => {
    const p = local(x, 0, z);
    p.y = groundY(p.x, p.z) + 0.054;
    return p;
  };
  const tip = (tag, u = phase) => local(...trialSocket(paths[id], index || cast.index, tag, u));
  const c = {
    id,
    time,
    states,
    local,
    floor,
    tip,
    fw,
    side: sideOf(fw),
    hue: tones[id],
    hex: lightHex[id],
    anchor: auraPoints(a, root),
  };
  if (id === 'F08') {
    const prison = s.casts.find((k) => k.index === 5 && time >= k.start && time < k.start + 7.26);
    if (prison) jailFinal(a, root, time - prison.start, { states, s, prison });
  }
  if (
    index &&
    !cast.silk &&
    !cast.wyrm &&
    !cast.eclipse &&
    index !== 5 &&
    (cast.key === 'A' || cast.key === 'R' || (cast.key === 'Q' && (id === 'F02' || id === 'F08')))
  )
    oakDraw(a, root, index, phase, duration, false);
  for (const e of s.events) {
    const age = time - e.time;
    if (age < -1.54 || age > 2.6) continue;
    const p = floor(e.x, e.z);
    drillEvent(e, c, p, age, s, cast);
  }
  if (id === 'F06' && (cast.key === 'Q' || cast.key === 'W')) trialBreath(c, cast);
}

export { drawDrill };

function drillEvent(e, c, p, age, s, cast) {
  switch (e.kind) {
    case 'ridge':
      burningRidge(c, e, p, age);
      break;
    case 'meteor':
    case 'bile':
      trialVolley(c, e, p, age);
      break;
    case 'shock':
      if (!e.inner) trialShock(c, e, p, age);
      break;
    case 'fist':
      shackleBurst(c, p, age);
      break;
    case 'crown':
      trialBlast(c, e, p, age);
      break;
    case 'needle':
    case 'tether':
      trialSilk(c, e, p, age);
      break;
    case 'cocoon':
      if (!s.casts.some((k) => k.silk && e.time >= k.start && e.time <= k.start + k.duration))
        trialCocoon(c, e, p, age);
      break;
    case 'soul':
      if (cast.wyrm) trialBurst(c, p.clone().add(vector(0, 1, 0)), age, e.r, 28, 'spark');
      else trialSoul(c, e, p, age);
      break;
    case 'poison':
      trialPoison(c, e, p, age);
      break;
  }
}
