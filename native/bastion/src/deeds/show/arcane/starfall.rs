//! The high tower's sentence: a constellation over the thickest crowd, its stars falling one by one and the greatest
//! last. And the last blow of the lance, whose furrow bursts into crystal.
use super::super::super::arcane::{blade, sentence::*, star_spot, sweep_at};
use super::debris::*;
use super::kit::*;
use super::*;
use crate::deeds::show::forms::{Axis, Life, Spray};
use std::f32::consts::PI;

/// A star comes down with its tail, `u` 0..1 of its fall.
fn plunge(s: &mut Storm, from: P3, to: P3, u: f32) {
    let at = |v: f32| part(from, to, (u - (1. - v) * 0.5).max(0.).powf(1.7));
    let p = at(1.);
    s.from(0., 0., 7);
    s.ice(Ice::Crag, add(p, [0., -0.6, 0.]), Axis([0.1, 1., 0.15], u * 9., 2.6, 2.2), 2.2, 0.);
    s.glint(p, 6., STAR, 1.5);
    streamer(s, at, 12, 0.75, ARCANE, 0.9, false);
    streamer(s, at, 12, 0.315, STAR, 1., false)
}
/// It gathers over them while the small ones fall, hangs for a breath and drops.
fn great(s: &mut Storm, n: &Mark, a: f32) {
    let g = eased(a, WARNS, FALLS - 0.5);
    let drop = way(a, FALLS - 0.28, FALLS).powi(2);
    if g <= 0. || a >= FALLS {
        return;
    }
    let at = add(n.p, [0., 16.5 * (1. - drop) + 1., 0.]);
    s.from(0., 0., 7);
    s.ice(Ice::Crag, add(at, [0., -3. * g, 0.]), Axis([0.1, 1., 0.1], a * 1.5, 6.5 * g, 4.5 * g), 1.4 + g, 0.);
    s.glow(at, 7. * g, ARCANE, 0.7 * g);
    s.glint(at, 15. * g, STAR, 1.1 * g);
    for k in 0..26 {
        let v = (a * 1.7 + k as f32 / 26.).fract();
        let out = (1. - v) * 11.;
        let q = round(at, dice(k + n.seed, 791) * TAU, out, (dice(k, 792) - 0.6) * out);
        s.glint(q, 0.8, STAR, 1.4 * v * g * (1. - drop))
    }
    if drop > 0. {
        streamer(s, |v| add(at, [0., (1. - v) * 16. * drop, 0.]), 8, 2.2, ARCANE, 0.8, false)
    }
}
/// How far it will reach.
fn rim(s: &mut Storm, n: &Mark, a: f32) {
    let edge = eased(a, 0., 0.25) * (1. - way(a, FALLS - 0.05, FALLS));
    for k in 0..64 {
        let q = round(n.p, k as f32 / 64. * TAU + a * 0.5, n.size, 0.);
        let p = [q[0], s.floor(q[0], q[2]) + 0.12, q[2]];
        s.glint(p, 0.7, if k % 4 > 0 { ARCANE } else { STAR }, edge * 1.2)
    }
}
/// Stars light up over the crowd one by one, lines join them into a figure, and they fall.
pub fn omen(s: &mut Storm, n: &Mark, a: f32) {
    if a > FALLS + 0.1 {
        return;
    }
    let all: [P3; STARS] = std::array::from_fn(|k| {
        let q = star_spot(P(n.p[0], n.p[2]), k);
        [q.0, n.p[1] + 14. + 2.5 * dice(k as i32 + n.seed, 781), q.1]
    });
    let (from, sky) = (n.at(0), add(n.p, [0., 17., 0.]));
    let shot = |k: f32| add(part(from, sky, k), [0., (PI * k).sin() * 6., 0.]);
    let u = way(a, 0., 0.4);
    let tail = (u - 0.5).max(0.);
    streamer(s, |k| shot(tail + (u - tail) * k), 14, 1.1, ARCANE, 1. - way(a, 0.4, 0.7), false);
    for (k, p) in all.into_iter().enumerate() {
        let f = k as f32;
        let falls = WARNS + f * APART;
        if a < falls - 0.2 {
            let lit = eased(a, 0.3 + f * 0.07, 0.42 + f * 0.07);
            let size = (3.4 + 1.6 * flash(a - 0.3 - f * 0.07, 0.4)) * lit;
            s.glint(p, size, if k % 3 > 0 { ARCANE } else { STAR }, 1.8 * lit)
        }
        let drawn = eased(a, 0.4 + f * 0.07, 0.55 + f * 0.07);
        if a < falls {
            let q = all[(k + 1) % STARS];
            streamer(s, |v| part(p, q, v * drawn), 5, 0.13, ARCANE, 0.9 * drawn, true)
        }
        if a > falls - 0.2 && a < falls {
            plunge(s, p, [p[0], n.p[1], p[2]], way(a, falls - 0.2, falls))
        }
    }
    rim(s, n, a);
    great(s, n, a)
}
pub fn doom(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.8 {
        return;
    }
    jar(s, n.p, a, 0.07);
    s.glow(add(n.p, [0., 1.2, 0.]), n.size * 1.5, ARCANE, flash(a, 0.25));
    s.ring(n.p, n.size * 1.1, ARCANE, n.seed, a / 0.4);
    rends(s, n.p, n.seed, 5, n.size, ARCANE, Life(a, 1.8));
    rubble(s, n.p, Spray(8, 8., 0.45, n.seed), a, 0.);
    starburst(s, add(n.p, [0., 0.8, 0.]), Spray(24, 13., 0.6, n.seed), STAR, Life(a, 0.9), 11.);
    dust_wave(s, n.p, n.size * 1.2, 6, a, n.seed, 1.)
}
pub fn cataclysm(s: &mut Storm, n: &Mark, a: f32) {
    if a > 4. {
        return;
    }
    let size = n.size;
    jar(s, n.p, a, 0.42);
    s.glow(add(n.p, [0., 2.5, 0.]), size * 1.5, ARCANE, 1.3 * flash(a, 0.4));
    s.glow(add(n.p, [0., 2., 0.]), size * 0.7, STAR, 1.4 * flash(a, 0.22));
    s.ring(n.p, size * 1.15, ARCANE, n.seed, a / 0.3);
    rends(s, n.p, n.seed, 13, size * 1.25, ARCANE, Life(a, 4.));
    // A crown of light is thrown up round the crater.
    if a < 0.75 {
        for k in 0..18 {
            let turn = k as f32 / 18. * TAU;
            let q = round(n.p, turn, size * (0.2 + 0.55 * eased(a, 0., 0.35)), 0.);
            let long = 10. * (PI * (a / 0.75).powf(0.45)).sin() * (0.7 + 0.6 * dice(k + n.seed, 795));
            let to = unit([turn.cos() * 0.75, 1., turn.sin() * 0.75]);
            s.jet([q[0], s.floor(q[0], q[2]), q[2]], to, [long, 3.6], mul(ARCANE, 0.45), n.seed + k, a * 0.9)
        }
    }
    let heart = add(n.p, [0., 1.5, 0.]);
    rubble(s, n.p, Spray(48, 17., 1.05, n.seed), a, 0.);
    iceburst(s, heart, Spray(26, 16., 0.9, n.seed), Life(a, 1.9));
    starburst(s, heart, Spray(110, 25., 0.85, n.seed), STAR, Life(a, 1.6), 10.);
    dust_wave(s, n.p, size * 1.8, 20, a, n.seed, 1.9);
    // Its smoke never burns red as that of a fire does.
    for k in 0..6 {
        let f = k as f32;
        s.dust(round(n.p, f, 3., 1.5 + 5. * a), 6. + 3. * a, n.seed + k, a / (1.6 + 0.2 * f))
    }
}

const SPEARS: i32 = 39;
const STANDS: f32 = 0.62;
/// A place on the furrow: `u` -1..1 along it, `out` metres beyond it. And the way it lies from the tower.
fn along(s: &Storm, n: &Mark, u: f32, out: f32) -> (P3, f32) {
    let turn = n.yaw + sweep_at(n.size, 1.) * u;
    let d = n.size + out;
    let (x, z) = (n.p[0] + turn.sin() * d, n.p[2] + turn.cos() * d);
    ([x, s.floor(x, z), z], turn)
}
/// The furrow draws its light together before it goes up.
pub fn swelling(s: &mut Storm, n: &Mark, a: f32) {
    if a > blade::HOLD {
        return;
    }
    let u = a / blade::HOLD;
    for k in 0..13 {
        let (p, _) = along(s, n, (k - 6) as f32 / 6., 0.);
        if k == 6 {
            jar(s, p, 0., 0.05 * u)
        }
        s.glow(add(p, [0., 0.5, 0.]), 1.5 + 3. * u * u, ARCANE, 0.25 + 0.75 * u * u);
        for j in 0..4 {
            let v = (a * 3.2 + dice(k * 4 + j, 811)).fract();
            let q = round(p, dice(k * 4 + j, 812) * TAU, 3.4 * (1. - v), 0.2 + 2.2 * (1. - v));
            s.glint(q, 0.8, ARCANE, 1.5 * v)
        }
    }
}
/// One spear of crystal: up in a blink, leaning away from the tower, whole until it breaks.
fn spear(s: &mut Storm, n: &Mark, k: i32, a: f32) {
    let d = |j: i32| dice(k + n.seed, 820 + j);
    let age = a - 0.05 * d(1);
    if age <= 0. || age > STANDS {
        return;
    }
    let row = (k % 3) as f32;
    let (p, turn) = along(s, n, 2. * (k as f32 + 0.5) / SPEARS as f32 - 1., row * 3.5 - 1. + d(2) * 2.2);
    let up = eased(age, 0., 0.09) * (1. + 0.12 * flash(age - 0.09, 0.16));
    let mid = k % 3 == 1;
    let tall = if mid { 8.5 } else { 5. } * (0.75 + 0.5 * d(3)) * up;
    let (lean, side) = (0.22 + 0.32 * d(4) + row * 0.08, (d(5) - 0.5) * 0.5);
    let (sn, cs) = turn.sin_cos();
    let tip = [sn * lean + cs * side, 1., cs * lean - sn * side];
    let heat = 0.9 + 1.5 * flash(age, 0.3) + 1.6 * way(age, STANDS - 0.16, STANDS);
    let (kind, wide) = if mid { (Ice::Crag, 2.9) } else { (Ice::Spire, 2.2) };
    s.ice(kind, add(p, [0., -0.5, 0.]), Axis(tip, d(6) * 6., tall, wide), heat, 1.)
}
/// What is left of the spears flies off, turning, and rains down.
fn splinters(s: &mut Storm, n: &Mark, b: f32) {
    if b <= 0. || b > 1.7 {
        return;
    }
    for k in 0..130 {
        let d = |j: i32| dice(k + n.seed, 830 + j);
        let (p, turn) = along(s, n, 2. * d(1) - 1., d(2) * 6. - 1.);
        let turn = turn + (d(3) - 0.5) * 2.4;
        let out = (5. + 13. * d(4)) * b * 0.8;
        let (x, z) = (p[0] + turn.sin() * out, p[2] + turn.cos() * out);
        let y = p[1] + 0.8 + 5.5 * d(5) + (3. + 6. * d(6)) * b - 10. * b * b;
        let q = [x, y.max(s.floor(x, z) + 0.1), z];
        let spin = b * (4. + 8. * d(7));
        let long = (0.7 + 1.5 * d(8)) * (1. - eased(b, 1.1, 1.7));
        s.ice(Ice::Shard, q, Axis([spin.sin() + 0.01, spin.cos(), d(3) - 0.5], k as f32, long, long * 0.8), 1.2, 1.)
    }
}
pub fn upheaval(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2.6 {
        return;
    }
    let (heart, _) = along(s, n, 0., 1.);
    jar(s, heart, a, 0.36);
    if a >= STANDS {
        jar(s, heart, a - STANDS, 0.14)
    }
    for k in 0..SPEARS {
        spear(s, n, k, a)
    }
    splinters(s, n, a - STANDS);
    for k in 0..9 {
        let (p, _) = along(s, n, (k - 4) as f32 / 4., 1.);
        let seed = n.seed + k * 13;
        rubble(s, p, Spray(9, 15., 1., seed), a, 0.);
        s.glow(add(p, [0., 1.6, 0.]), 6., ARCANE, 0.95 * flash(a, 0.32));
        starburst(s, add(p, [0., 0.6, 0.]), Spray(16, 22., 0.75, seed), ARCANE, Life(a, 1.2), 12.);
        starburst(s, add(p, [0., 4., 0.]), Spray(9, 12., 0.7, seed + 5), ARCANE, Life(a - STANDS, 0.9), 9.);
        dust_wave(s, p, 8., 7, a, seed, 1.8)
    }
}
