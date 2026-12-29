//! The great spells of the court's towers: the dragon's breath, the bolt out of the sky, the comet of ice, the dome
//! that bursts.
use super::super::super::arcane::{breath as fire, comet as ball};
use super::debris::*;
use super::kit::*;
use super::*;
use crate::deeds::show::forms::{Axis, Glow, Life, Spray};
use std::f32::consts::PI;

const ICE_DUST: Hue = [0.42, 0.52, 0.62];
/// The ground it passed over goes on burning, thick in the middle and torn at the edges.
fn firesea(s: &mut Storm, n: &Mark, a: f32) {
    for k in 0..40 {
        let d = |j: i32| dice(k + n.seed, j);
        let u = d(742);
        let age = a - 0.2 - u * fire::LASTS;
        if age <= 0. {
            continue;
        }
        let f = (2. * u - 1.) * fire::HALF;
        let p = n.ahead(s, f, (d(743) + d(744) - 1.) * -4.2, -0.1);
        let from = fire::LASTS + fire::BURNS * (0.4 + 0.4 * d(745));
        let left = eased(age, 0., 0.25) * (1. - eased(a, from, fire::LASTS + fire::BURNS));
        let h = (1.2 + 1.7 * d(746)) * left * (0.85 + 0.15 * (a * 7. + k as f32).sin());
        s.hearth(p, h, 2.6, (n.seed + k) as f32, 0.85)
    }
}
/// Fire pours out of the dragon's jaws in one thick stream and is drawn across the crowd from side to side.
pub fn breath(s: &mut Storm, n: &Mark, a: f32) {
    let lasts = fire::LASTS;
    if a < lasts + fire::BURNS {
        firesea(s, n, a)
    }
    if a > lasts + 1. {
        return;
    }
    let on = eased(a, 0., 0.1) * (1. - eased(a, lasts + 0.02, lasts + 0.2));
    let swing = |s: &Storm, t: f32| n.ahead(s, (2. * way(t, 0.12, 0.12 + lasts) - 1.) * fire::HALF, 0., 0.4);
    if on > 0.02 {
        let from = n.at(0);
        for k in 0..30 {
            // What is further out left the jaws earlier.
            let u = (k as f32 / 30. + a * 2.6).fract();
            let to = swing(s, a - u * 0.14);
            let seed = (n.seed + k * 3) as f32;
            s.flame(
                part(from, to, u),
                [(4. + 4.5 * u) * on, (1.6 + 4.4 * u) * on],
                seed,
                1.,
                Some(unit(less(to, from))),
            )
        }
        s.glint(from, 5., FIRE, 1.5 * on);
        jar(s, n.p, 0., 0.03 * on)
    }
    // Where it has passed, the ground goes up.
    for k in 0..15 {
        let u = (k as f32 + 0.5) / 15.;
        let age = a - 0.12 - u * lasts;
        if age <= 0. || age > 0.95 {
            continue;
        }
        let p = swing(s, 0.12 + u * lasts);
        let low = add(p, [0., -0.4, 0.]);
        let h = 7.5 * (PI * (age / 0.95).min(1.).powf(0.4)).sin() * (0.75 + 0.5 * dice(k + n.seed, 741));
        let seed = (n.seed + k) as f32;
        s.flame(low, [h, 3.2], seed, 1., None);
        s.flame(low, [h * 0.6, 4.], seed + 40., 0.95, None);
        s.plume(add(p, [0., 1.5, 0.]), h * 1.1, 3.4, seed, (age / 0.95).min(0.99));
        starburst(s, add(p, [0., 0.8, 0.]), Spray(7, 13., 0.45, n.seed + k), FIRE, Life(age, 0.9), 9.);
        if age < 0.05 {
            s.scorch([p[0], p[2]], 2.2, [0., 1., 0.5], 1.)
        }
    }
}
/// Before it falls threads of light run up from the crowd, and the sky answers.
pub fn stormeye(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.32 {
        return;
    }
    let u = a / 0.32;
    for k in 0..7 {
        let turn = k as f32 / 7. * TAU + n.seed as f32;
        let q = round(n.p, turn, n.size * (1. - 0.75 * u), 0.);
        let foot = [q[0], s.floor(q[0], q[2]) + 0.1, q[2]];
        s.arc(foot, add(n.p, [0., 5. + 5. * u, 0.]), n.seed + k, 0.35, Glow(VIOLET_BOLT, u), 0.8)
    }
    s.glint(add(n.p, [0., 34., 0.]), 14. * u, THUNDER, 1.2 * u)
}
pub fn skybolt(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2.6 {
        return;
    }
    jar(s, n.p, a, 0.2);
    let blink = if a > 0.13 && a < 0.18 { 0.25 } else { 1. };
    let on = if a < 0.42 { (1. - a / 0.42) * blink } else { 0. };
    let foot = add(n.p, [0., 0.1, 0.]);
    for k in 0..3 {
        let sky = add(n.p, [6. * (dice(k + n.seed, 751) - 0.5), 44., -5.]);
        s.arc(sky, foot, n.seed + k * 7, if k > 0 { 2.2 } else { 5. }, Glow(VIOLET_BOLT, on), 1.)
    }
    for k in 0..9 {
        let turn = k as f32 / 9. * TAU + n.seed as f32;
        let q = round(n.p, turn, n.size * (0.7 + 0.5 * dice(k + n.seed, 752)), 0.);
        let to = [q[0], s.floor(q[0], q[2]) + 0.15, q[2]];
        s.arc(foot, to, n.seed + k, 0.9, Glow(VIOLET_BOLT, on), 1.)
    }
    s.glow(add(n.p, [0., 1.6, 0.]), 9., THUNDER, 1.2 * flash(a, 0.28));
    s.ring(n.p, n.size, THUNDER, n.seed, a / 0.28);
    rends(s, n.p, n.seed, 8, n.size * 1.05, THUNDER, Life(a, 2.6));
    rubble(s, n.p, Spray(22, 11., 0.6, n.seed), a, 0.);
    starburst(s, add(n.p, [0., 0.8, 0.]), Spray(44, 17., 0.55, n.seed), THUNDER, Life(a, 1.), 12.);
    dust_wave(s, n.p, n.size * 1.2, 12, a, n.seed, 1.3)
}
/// A mountain of ice leaves the spire's tip, climbs, turns over and comes down.
pub fn comet(s: &mut Storm, n: &Mark, a: f32) {
    let falls = ball::FALLS;
    if a > falls + 0.35 {
        return;
    }
    let from = n.at(0);
    let at = |t: f32| {
        let u = way(t, 0., falls);
        // Slow over the top, then it drops.
        add(part(from, n.p, u), [0., 13. * (PI * u.powf(0.75)).sin(), 0.])
    };
    let p = at(a);
    if a < falls {
        let grown = eased(a, 0., 0.3);
        let to = less(at(a + 0.02), p);
        let back = mul(to, -1.);
        s.from(0., 0., 7);
        s.ice(Ice::Crag, add(p, to), Axis(back, a * 5., 5.2 * grown, 3. * grown), 1.6, 0.);
        for k in 0..5 {
            let turn = k as f32 / 5. * TAU + a * 7.;
            s.ice(Ice::Spire, round(p, turn, 1.9 * grown, 0.), Axis(back, turn, 2.4 * grown, 0.7), 1.3, 0.)
        }
        s.glint(p, 7. * grown, FROST, 0.9)
    }
    let tail = 0.42 * (1. - way(a, falls, falls + 0.35));
    streamer(s, |u| at(a - (1. - u) * 0.34), 16, 1.7, FROST, tail, false);
    for k in 0..14 {
        let age = k as f32 / 14. * 0.5;
        if a > age {
            s.puff(at(a - age), 1.6 + 4. * age, n.seed + k, 0.15 + age * 1.5, [0.4, 0.52, 0.64])
        }
    }
    // The ground it will meet freezes before it comes.
    s.rime(n.p[0], n.p[2], n.size, eased(a, 0.1, falls), 0., n.seed)
}
/// Rows of the thicket: how many, how far out, how tall.
const ROWS: [(i32, f32, f32); 4] = [(1, 0., 7.5), (6, 0.3, 5.2), (11, 0.6, 3.7), (16, 0.92, 2.3)];
/// Spires break out of the ground, ring after ring, stand and go to pieces.
fn thicket(s: &mut Storm, n: &Mark, a: f32) {
    let mut k = 0;
    for (row, (many, out, high)) in ROWS.into_iter().enumerate() {
        let f = row as f32;
        let wait = f * 0.06;
        let up = eased(a, wait, wait + 0.1) * (1. - eased(a, 1.75 + f * 0.05, 1.95 + f * 0.05));
        for i in 0..many {
            let turn = i as f32 / many as f32 * TAU + f * 0.7 + 0.3 * dice(k + n.seed, 761);
            let tall = high * (0.75 + 0.5 * dice(k + n.seed, 762)) * up;
            let lean = 0.1 + f * 0.24;
            let q = round(n.p, turn, n.size * out, 0.);
            let foot = [q[0], s.floor(q[0], q[2]) - 0.2, q[2]];
            let (kind, wide) = if row < 2 { (Ice::Crag, 2.6) } else { (Ice::Spire, 1.9) };
            let to = [turn.cos() * lean, 1., turn.sin() * lean];
            s.ice(kind, foot, Axis(to, k as f32 * 2.3, tall, wide), 0.45 + 2. * flash(a - wait, 0.5), 0.);
            k += 1
        }
    }
}
pub fn glacier(s: &mut Storm, n: &Mark, a: f32) {
    if a > 4. {
        return;
    }
    jar(s, n.p, a, 0.18);
    s.rime(n.p[0], n.p[2], n.size * 1.15, 1., eased(a, 2.2, 4.), n.seed);
    thicket(s, n, a);
    s.glow(add(n.p, [0., 2.4, 0.]), 10., FROST, flash(a, 0.3));
    s.ring(n.p, n.size, FROST, n.seed, a / 0.28);
    iceburst(s, add(n.p, [0., 1.5, 0.]), Spray(34, 15., 0.85, n.seed), Life(a, 1.7));
    if a > 1.75 {
        for k in 0..8 {
            let p = round(n.p, k as f32 / 8. * TAU, n.size * 0.55, 1.8);
            iceburst(s, p, Spray(6, 6., 0.6, n.seed + k * 9), Life(a - 1.78, 1.2))
        }
    }
    for k in 0..14 {
        let out = n.size * 1.3 * (1. - (-3. * a).exp());
        s.puff(round(n.p, k as f32 / 14. * TAU, out, 0.7 + a), 3. + 2. * a, n.seed + k, a / 1.6, ICE_DUST)
    }
}
/// The dome bursts: its panes fly outwards from where they stood, turning, and rain down.
pub fn backlash(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2. {
        return;
    }
    jar(s, n.p, a, 0.18);
    let r = n.size * 0.83;
    for k in 0..90 {
        let d = |j: i32| dice(k + n.seed, j);
        // Spread evenly over the half ball.
        let up = (k as f32 + 0.5) / 90.;
        let flat = (1. - up * up).sqrt();
        let turn = k as f32 * 2.39996;
        let to = [turn.cos() * flat, up, turn.sin() * flat];
        let out = r + (9. + 8. * d(798)) / 1.6 * (1. - (-1.6 * a).exp());
        let (x, z) = (n.p[0] + to[0] * out, n.p[2] + to[2] * out);
        let p = [x, (n.p[1] + up * out - 7. * a * a).max(s.floor(x, z) + 0.15), z];
        let spin = a * (3. + 6. * d(799));
        let wide = (1.5 + 1.4 * d(800)) * (1. - eased(a, 1.2, 2.));
        let own = [spin.sin() + to[2], spin.cos(), to[0] - spin.sin()];
        s.ice(Ice::Shard, p, Axis(own, turn, wide, wide * 0.9), 0.8 + 2. * flash(a, 0.5), 0.);
        if k % 3 == 0 {
            s.glint(p, 2.2, WHITE, 1.4 * flash(a, 0.6))
        }
    }
    starburst(s, add(n.p, [0., 6., 0.]), Spray(70, 26., 0.6, n.seed), FROST, Life(a, 1.1), 8.);
    dust_wave(s, n.p, n.size * 1.1, 18, a, n.seed, 1.3)
}
