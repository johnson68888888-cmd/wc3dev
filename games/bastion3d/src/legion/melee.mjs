// Heavy weapons and claws follow the strike sockets.
import { bell, ease, ink, vector } from './geometry.mjs';
import { debris, fx, sheets, spray } from './oak-fx.mjs';
import { BREATH } from './oak-sheet.mjs';
import { noise } from './stage.mjs';

function drawClaws(id, cast, h, intensity, t, duration, edge, impact, bat, tip, gash, atFloor, forward) {
  const bug = id === 'U04';
  const claw = id === 'S02';
  const dual = cast && (id === 'S06' || id === 'E04');
  const bite = id === 'E04' || id === 'S04' || id === 'F06';
  const blows = clawBeats(dual, id, cast, claw, bug);
  clawStrikes(blows, h, bite, bug, intensity, t, duration, edge, claw, impact, bat, tip, gash, atFloor, forward);
}

function clawBeats(dual, id, cast, claw, bug) {
  return dual
    ? id === 'E04'
      ? [
          ['Focus', 0.352],
          ['Second', 693 / 1000],
        ]
      : [
          ['Focus', 0.352],
          ['Second', 0.626],
        ]
    : cast && claw
      ? [
          ['Focus', 0.46],
          ['Second', 0.685],
        ]
      : bug
        ? [
            ['Focus', 0.45],
            ['Second', 0.45],
          ]
        : [['Focus', id === 'F06' ? 0.448 : 0.46]];
}

function heavySwing({
  pathsNow,
  id,
  cast,
  h,
  tip,
  t,
  warm,
  intensity,
  shine,
  edge,
  color,
  impact,
  duration,
  wet,
  atFloor,
  local,
  solo,
  forward,
  side,
}) {
  const { hit, tag, r } = hammerWindup(pathsNow, id, cast, h, tip, t, warm, intensity, shine, edge, color, impact);
  // The hammer reaches the ground on every blow; the skill only breaks more of it.
  const struck = (t - hit) * duration;
  impact(
    tag,
    hit,
    !cast && id === 'F02' ? r * 1.35 : r,
    cast || id === 'F02',
    wet ? 'venom' : tag === 'Edge' ? 'hot' : 'blood',
  );
  hammerDust(cast, struck, tip, tag, hit, h, id, atFloor, local, wet, solo, forward, color, side);
}

function hammerWindup(pathsNow, id, cast, h, tip, t, warm, intensity, shine, edge, color, impact) {
  const { tag, hit, r } = hammerTiming(pathsNow, id, cast, h);
  const p = tip(tag);
  const prime = bell(t, 0.061, hit - 0.158, hit - 0.111, hit + 0.025);
  if (id !== 'U01') {
    warm(p, prime * intensity, r * 0.58);
    shine(p, prime * 1.961, r * 0.66);
  }
  const hold = tag === 'Edge' ? (id === 'F02' ? 'MaceGrip' : 'Grip') : null;
  edge(
    tag,
    hit,
    cast ? 0.074 : id === 'E02' ? 0.085 : 0.062,
    h * (cast ? 0.075 : 0.066),
    color,
    hold,
    !cast && id === 'E02' ? 0.04 : 0.012,
  );
  if (cast && id === 'U01') {
    edge('Second', hit, 0.074, h * 0.062);
    impact('Second', hit, r, true, 'hot');
  }
  return { hit, tag, r };
}

function hammerTiming(pathsNow, id, cast, h) {
  const tag = pathsNow.Edge ? 'Edge' : 'Focus';
  const hitter = id === 'U01' ? 0.47 : 0.475;
  const hit = cast ? hitter : id === 'F02' ? 0.471 : id === 'E02' ? 0.455 : 0.468;
  const r = h * (cast ? (id === 'U01' ? 0.469 : 0.397) : 0.203);
  return { tag, hit, r };
}

function hammerDust(cast, struck, tip, tag, hit, h, id, atFloor, local, wet, solo, forward, color, side) {
  if (!cast && struck >= 0) {
    const p = tip(tag, hit);
    const step = h * 0.17;
    if (id !== 'E02') debris(atFloor(local(h * 0.24, 0, h * 0.07)), step, struck, 71, wet ? 0.3 : 0.05, solo);
    else {
      // The level cut never meets the ground: blood is flung on along the path of the blade.
      const path = tip(tag, hit + 0.008)
        .sub(tip(tag, hit - 0.008))
        .normalize();
      spray(p, struck / 0.4, path.clone().addScaledVector(forward, 0.5).normalize(), h * 0.4, color, 29, 'blood', 40);
      spray(p, struck / 0.3, path, h * 0.3, color, 53, 'blood', 22);
    }
    bileSmash(id, struck, h, p, forward, color, solo, side);
  }
}

function bileSmash(id, struck, h, p, forward, color, solo, side) {
  if (id === 'F08') {
    // Rot bursts through on the far side of the fist.
    const u = struck / 0.3;
    if (u < 1) {
      const far = h * (0.16 + 0.26 * ease(u * 1.6));
      const line = (f) =>
        p
          .clone()
          .addScaledVector(forward, far * f)
          .add(vector(0, -far * 0.16 * f * f, 0));
      sheets.plume(BREATH, 5.7, 0.1 + 0.85 * u, ink(color, 0.95), solo ? 12 : 5, line, (f) => h * (0.035 + 0.17 * f));
      for (let i = 0; i < (solo ? 9 : 3); i++) {
        const f = noise(i + 3);
        const q = line(f * (0.6 + 0.5 * u));
        q.addScaledVector(side, (noise(i + 9) - 0.5) * h * 0.13 * f);
        fx.vapour(q, h * (0.035 + 0.07 * u) * (1 - u * 0.5), i + 5, 0.15 + 0.8 * u, [0.15, 0.235, 0.03]);
      }
    }
  }
}

function clawStrikes(
  blows,
  h,
  bite,
  bug,
  intensity,
  t,
  duration,
  edge,
  claw,
  impact,
  bat,
  tip,
  gash,
  atFloor,
  forward,
) {
  for (const [tag, hit] of blows) {
    const { r, age } = clawWindup(h, bite, bug, intensity, t, hit, duration, edge, tag, claw);
    if (bug && tag === 'Second') continue;
    impact(tag, hit, r, bug, bug ? 'hot' : bat ? 'feather' : 'blood');
    clawWound(age, bite, claw, bat, tip, tag, hit, gash, r);
    if (bite && age >= 0)
      debris(atFloor(tip(tag, hit).addScaledVector(forward, -r * 0.67)), r * 0.883, age, 48, 0.43, false);
  }
}

function clawWindup(h, bite, bug, intensity, t, hit, duration, edge, tag, claw) {
  const r = h * (bite ? 0.354 : bug ? 0.435 : 0.322) * intensity;
  const age = (t - hit) * duration;
  edge(tag, hit, claw ? 0.075 : bite ? 0.04 : 0.062, h * (bite ? 0.03 : 0.07));
  return { r, age };
}

function clawWound(age, bite, claw, bat, tip, tag, hit, gash, r) {
  if (age >= 0 && (bite || claw || bat)) {
    cutMarks(tip, tag, hit, bite, gash, age, r);
  }
}

function cutMarks(tip, tag, hit, bite, gash, age, r) {
  const p = tip(tag, hit);
  for (let i = 0; i < (bite ? 2 : 3); i++)
    gash(
      p,
      age - i * 0.018,
      r * 1.15,
      bite ? (i ? -0.35 : 0.35) : 0.55,
      bite ? (i - 0.5) * 0.72 : (i - 1) * 0.36,
      i * 3.7 + hit * 9,
    );
}

export { drawClaws, heavySwing };
