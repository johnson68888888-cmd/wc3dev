//! The seven towers at work: light that climbs before a spell, the spell leaving, the high tower's stars, and the cut
//! of the lance.
use super::super::super::arcane::{Plan, Spire, Tower, blade, sentence};
use super::debris::*;
use super::kit::*;
use super::*;
use crate::deeds::show::forms::{Life, Spray};

/// A tower's hue, for what gathers and what leaves.
fn hue(k: Tower) -> Hue {
    match k {
        Tower::Spring | Tower::Rime => FROST,
        Tower::Ember => FIRE,
        Tower::Storm => THUNDER,
        Tower::Barrier => WHITE,
        Tower::Lance | Tower::Doom => ARCANE,
    }
}
/// The light of its stones: brighter as its spell gathers. Then how far its turret has turned, and its bow.
fn dial(s: &Spire, r: &Court, lag: f32) -> [f32; 3] {
    let d = r.plan(s.kind);
    let gathers = if s.t >= 0. && s.t < d.windup { 2. * (s.t / d.windup) } else { 0. };
    let [yaw, dip] = look(s, lag);
    [0.6 + gathers + s.charge, yaw - s.front, dip]
}
/// Where its barrel points between two steps.
fn look(s: &Spire, lag: f32) -> [f32; 2] {
    let u = lag / DT;
    let off = s.was[0] - s.look[0];
    [s.look[0] + off.sin().atan2(off.cos()) * u, s.look[1] + (s.was[1] - s.look[1]) * u]
}
pub fn draw(s: &mut Storm, stage: &Stage, r: &Court, lag: f32) {
    let one = |t: &Spire| {
        let [power, turn, bow] = dial(t, r, lag);
        [t.site as f32, power, turn, bow]
    };
    s.court.dials = stage.spires.iter().map(one).collect();
    for t in &stage.spires {
        let d = r.plan(t.kind);
        if t.kind == Tower::Spring {
            spring(s, t, d, stage, r, lag);
            continue;
        }
        let age = if t.t < 0. { -1. } else { t.t - lag };
        if t.kind == Tower::Lance {
            lance(s, t, d, age)
        }
        gathering(s, t, d, age, lag)
    }
}
fn muzzle(s: &Storm, t: &Spire, d: &Plan, look: [f32; 2]) -> P3 {
    let p = t.muzzle(d, look);
    [p[0], p[1] + s.floor(t.p.0, t.p.1), p[2]]
}
/// The spring gives to every tower on its ground.
fn spring(s: &mut Storm, t: &Spire, d: &Plan, stage: &Stage, r: &Court, lag: f32) {
    let (size, time) = (d.size, s.time);
    let foot = [t.p.0, s.floor(t.p.0, t.p.1), t.p.1];
    let heart = add(foot, [0., 3.6 * size, 0.]);
    s.glow(heart, 3.4 * size, FROST, 0.42 + 0.08 * (time * 2.).sin());
    for k in 0..14 {
        let u = (time * 0.35 + k as f32 / 14.).fract();
        let p = round(foot, k as f32 * 2.4 + time, (0.4 + u) * size, (2.6 + u * 3.) * size);
        s.glint(p, 0.42, FROST, 1.2 * (1. - u))
    }
    for o in stage.spires.iter().filter(|o| o.site != t.site && o.p.dist2(t.p) <= d.ground * d.ground) {
        let to = muzzle(s, o, r.plan(o.kind), look(o, lag));
        let at = |u: f32| add(part(heart, to, u), [0., (std::f32::consts::PI * u).sin() * 2.4, 0.]);
        streamer(s, at, 14, 0.05, FROST, 0.5, true);
        for k in 0..3 {
            s.glint(at((time * 0.5 + k as f32 / 3.).fract()), 0.6, FROST, 1.1)
        }
    }
    for k in 0..t.fed.min(sentence::NEEDS) {
        let turn = k as f32 / sentence::NEEDS as f32 * TAU + time * 1.5;
        s.glint(round(foot, turn, 1.7 * size, 5. * size), 1.3 * size, STAR, 1.6)
    }
}
fn gathering(s: &mut Storm, t: &Spire, d: &Plan, a: f32, lag: f32) {
    let size = d.size;
    let p = muzzle(s, t, d, look(t, lag));
    let u = if a >= 0. && a < d.windup { eased(a, 0., d.windup) } else { 0. };
    let own = hue(t.kind);
    match t.kind {
        Tower::Doom => told(s, t, p, size),
        Tower::Ember => {
            let q = add(p, [0., -0.4 * size, 0.]);
            s.flame(q, [(0.9 + 1.5 * u) * size, (0.9 + 0.7 * u) * size], 11., 1., None)
        }
        Tower::Storm => s.crawl(p, (0.8 + 0.6 * u) * size, 5, 3 + (8. * u).round() as i32, 0.5 + 0.5 * u, VIOLET_BOLT),
        _ => {}
    }
    if u <= 0. {
        return;
    }
    s.glint(p, 1.5 + 3.5 * u, own, 0.4 + 1.4 * u);
    s.glow(p, 1.5 + 2. * u, own, 0.5 * u);
    for k in 0..10 {
        let v = (a * 1.8 + k as f32 / 10.).fract();
        let q = round(p, k as f32 * 2.4 + a * 3., 1.9 * (1. - v), -2.4 * (1. - v));
        s.glint(q, 0.5, own, 1.2 * v * u)
    }
}
/// The high tower's orb: one star for every pairing it has been told of.
fn told(s: &mut Storm, t: &Spire, p: P3, size: f32) {
    let time = s.time;
    s.glow(p, (2. + 2.6 * t.charge) * size, ARCANE, 0.3 + 0.7 * t.charge);
    let n = (t.charge * sentence::NEEDS as f32).round() as u32;
    for k in 0..sentence::NEEDS {
        let turn = k as f32 / sentence::NEEDS as f32 * TAU + time * 0.8;
        let q = round(p, turn, 2.3 * size, 0.4 * (time * 2. + k as f32).sin());
        if k < n { s.glint(q, 1.5, STAR, 1.7) } else { s.glint(q, 0.4, ARCANE, 0.5) }
    }
}
/// The lance's beam: one straight line from its crystal to the foot that draws the cut.
fn lance(s: &mut Storm, t: &Spire, d: &Plan, age: f32) {
    let a = age - d.windup;
    if !(0. ..=blade::LASTS + 0.1).contains(&a) {
        return;
    }
    let (way, foot) = t.beam_at(d, (a / blade::LASTS).min(1.));
    let from = muzzle(s, t, d, way);
    let to = [foot.0, s.floor(foot.0, foot.1) + 0.1, foot.1];
    let on = eased(a, 0., 0.06) * (1. - eased(a, blade::LASTS, blade::LASTS + 0.1));
    s.shaft(from, to).layer(3.7 * on, ARCANE, t.p.0, 0.12).layer(1.7 * on, WHITE, t.p.0 + 1., 0.12);
    s.glint(from, 5. + (age * 60.).sin(), ARCANE, 1.5 * on);
    s.glint(add(to, [0., 0.5, 0.]), 6. + (age * 47.).sin(), ARCANE, 1.5 * on);
    let n = (age * 30.).floor();
    for k in 0..4 {
        starburst(s, to, Spray(7, 15., 0.5, n as i32 - k), ARCANE, Life((age * 30. - n + k as f32) / 16., 0.5), 11.)
    }
    jar(s, to, 0., 0.03 * on)
}
/// One piece of the cut the lance's foot drew: a glowing furrow, then the ground at its end goes up.
pub fn scar(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2.6 {
        return;
    }
    let end = [n.p[0] + n.yaw.sin() * n.size, n.p[2] + n.yaw.cos() * n.size];
    let heat = 1. - eased(a, 0.8, 2.6);
    s.crack([n.p[0], n.p[2]], end, 1.7, ARCANE, heat, n.seed);
    // Splits running off to one side and the other.
    let side = if n.seed % 2 == 0 { -1. } else { 1. };
    let off = n.yaw + side * (0.7 + 0.5 * dice(n.seed, 771));
    let long = 1.4 + 1.6 * dice(n.seed, 772);
    s.crack(end, [end[0] + off.sin() * long, end[1] + off.cos() * long], 0.7, ARCANE, heat * 0.6, n.seed + 1);
    let b = a - blade::AFTER;
    if b < 0. {
        return;
    }
    let p = [end[0], s.floor(end[0], end[1]), end[1]];
    jar(s, p, b, 0.02);
    rubble(s, p, Spray(13, 13., 0.8, n.seed), b, 0.);
    s.glow(add(p, [0., 1.2, 0.]), 5.5, ARCANE, 0.9 * flash(b, 0.35));
    s.glint(add(p, [0., 1., 0.]), 10., ARCANE, 1.7 * flash(b, 0.3));
    starburst(s, add(p, [0., 0.3, 0.]), Spray(26, 21., 0.7, n.seed), ARCANE, Life(b, 1.6), 16.);
    for k in 0..4 {
        let turn = dice(k + n.seed, 773) * TAU;
        s.dust(round(p, turn, 0.6 + b, 0.9 + 3.6 * b), 3.8 + 3. * b, n.seed + k, b / 1.3)
    }
}
/// A spell leaves its tower.
pub fn leaves(s: &mut Storm, n: &Mark, a: f32, tint: Hue) {
    if a <= 0.5 {
        s.glint(n.p, 7., tint, 1.7 * flash(a, 0.3));
        starburst(s, n.p, Spray(26, 11., 0.5, n.seed), tint, Life(a, 0.6), 4.)
    }
}
