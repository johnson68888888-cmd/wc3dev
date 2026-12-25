// Route footfalls, death effects and attack trails to the visible rig.
import { groundY } from '../world/heights.ts';
import { BROOD_ACTS } from './brood-skills.mjs';
import { ELITE_ACTS } from './elite-skills.mjs';
import { lastCry } from './elite-voice.mjs';
import { ease, lightHex, localSample, tones, vector } from './geometry.mjs';
import { makeImpact, makeVenom } from './impact.mjs';
import { drawClaws, heavySwing } from './melee.mjs';
import { auraPoints } from './oak-aura.mjs';
import { debris, fx } from './oak-fx.mjs';
import { PRELATE_ACTS } from './prelate-skills.mjs';
import { rangedCast } from './ranged.mjs';
import paths from './sockets.json';
import { active, noise } from './stage.mjs';
import { TROOP_ACTS } from './troop-skills.mjs';
import { cutRibbon, edgeTiming, makeEdge, makeTip, warmGrip } from './weapon-trail.mjs';

const ACTS = { ...ELITE_ACTS, ...PRELATE_ACTS, ...BROOD_ACTS, ...TROOP_ACTS };

function oakDraw(a, root, index, t, duration, travel, act) {
  const { id, height: h } = a;
  const data = paths[id];
  const cast = index === 3;
  const solo = active.length < 5;
  const color = tones[id];
  const light = lightHex[id];
  const local = localSample(a, root);
  const forward = vector(Math.sin(a.turn), 0, Math.cos(a.turn));
  const side = vector(-forward.z, 0, forward.x);
  const wet = id === 'U02' || id === 'F08';
  const bat = id === 'U03';
  if (index === 1) {
    footfalls(data, t, duration, local, travel, id, solo, h, side, forward);
    return;
  }
  if (index === 4) {
    deathImpact(local, id, h, t, duration);
    if (id === 'E06') lastCry(local(0, 0, 0), t * duration, color, solo);
    return;
  }
  const pathsNow = data[index];
  const tip = makeTip(t, pathsNow, local);
  const tools = contactTools(cast, color, solo, t, side, forward, light, tip, id);
  const { atFloor, intensity, shine, venom, edge, gash } = tools;
  const ctx = { a, id, cast, h, t, duration, tip, solo, side, forward, local, color, ...tools };
  if (act?.cast?.fx) {
    const s = act.time;
    // the impact runs on the seconds of the cast, wherever its beat holds the clip
    const blow = (tag, hit, at, r, ground, kind) =>
      makeImpact(
        hit + (s - at) / duration,
        duration,
        tip,
        atFloor,
        intensity,
        id,
        color,
        shine,
        wet,
        solo,
        forward,
        side,
        venom,
      )(tag, hit, r, ground, kind);
    ACTS[act.cast.fx]({ ...ctx, s, act, blow, anchor: (k) => auraPoints(a, root)(k) });
    return;
  }
  if (['F04', 'U05', 'U02', 'E06', 'U06'].includes(id)) return rangedCast(ctx);
  const impact = makeImpact(t, duration, tip, atFloor, intensity, id, color, shine, wet, solo, forward, side, venom);
  if (['F02', 'F08', 'E02', 'U01'].includes(id)) return heavySwing({ ...ctx, pathsNow, impact, wet });
  drawClaws(id, cast, h, intensity, t, duration, edge, impact, bat, tip, gash, atFloor, forward);
}

function contactTools(cast, color, solo, t, side, forward, light, tip, id) {
  const atFloor = (p) => {
    p.y = groundY(p.x, p.z) + 0.055;
    return p;
  };
  const intensity = cast ? 1 : 0.62;
  const warm = warmGrip(color, solo, t, side, forward);
  const shine = (p, force, r) => {
    if (force > 0.005) fx.light(p.clone().add(vector(0, 0.21 * r, 0)), light, force * r * r, 2.42 * r);
  };
  // A bare blow is over when the limb stops; the settling after it must not bend the head of the smear.
  const arrival = edgeTiming(tip);
  const edge = makeEdge(color, t, arrival, solo, tip, cast, id);
  // A wound torn in the air for a moment: a short curved cut that opens and closes, never a standing line.
  const gash = cutRibbon(side, color, solo, forward);
  const venom = makeVenom(shine, solo, color, id);
  return { atFloor, intensity, shine, venom, warm, edge, gash };
}

function deathImpact(local, id, h, t, duration) {
  const p = local(id === 'F02' || id === 'F08' ? 0.343 * h : 0, 0.03, 0);
  const age = (t - (id[0] === 'F' ? 0.773 : 0.748)) * duration;
  if (age >= 0) debris(p, h * 0.34, age, 24, 0.1, false);
}

function footfalls(data, t, duration, local, travel, id, solo, h, side, forward) {
  for (const [at, x, z] of data.feet) {
    const since = (t - at + 1) % 1;
    const u = (since * duration) / 0.41;
    if (u >= 1) continue;
    const p = local(x - (travel ? since * data.step : 0), 0, z);
    p.y = groundY(p.x, p.z) + 0.04;
    const boss = id[0] === 'F' && id !== 'F04';
    stepStone(boss, solo, p, at, since, duration, h, u);
    footDust(boss, h, p, side, u, forward);
  }
}

function footDust(boss, h, p, side, u, forward) {
  for (let i = 0; i < (boss ? 8 : h > 3.4 ? 5 : 2); i++) {
    const q = p
      .clone()
      .addScaledVector(side, (noise(7 + i) - 0.5) * h * (0.14 + 0.14 * u))
      .addScaledVector(forward, -0.114 * u * h);
    q.y += 0.053 * u * h;
    fx.dust(q, h * (boss ? 0.075 + 0.19 * u : 0.058 + 0.132 * u), i + 16, u);
  }
}

function stepStone(boss, solo, p, at, since, duration, h, u) {
  if (boss)
    for (let i = 0; i < (solo ? 9 : 3); i++)
      fx.toss(
        p,
        i,
        Math.round(at * 97),
        since * duration,
        h * 0.17,
        h * 0.055,
        h * 0.03 * (1 - ease((u - 0.45) / 0.5)),
        0,
      );
}

export { oakDraw };
