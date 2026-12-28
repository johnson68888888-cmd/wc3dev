//! The fourth card: nailed into the ground, the seal is cut round it, hoops of stars turn over it, everything stands
//! still for a breath, and the lion comes out of the hole. And the five made one: the beast itself steps out of a card
//! as tall as a tower, roars, and clears the field with one paw.
use super::debris::*;
use super::kit::*;
use super::*;
use std::f32::consts::{FRAC_PI_2, PI};
/// Height of the called beast.
const TALL: f32 = 5.;
const NO_FACE: [f32; 4] = [0., 1., 0., -1e4];

/// Tossed up, it turns over and over and hangs until the staff comes down on it.
pub fn tossed(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.42 {
        return;
    }
    let u = 1. - (1. - way(a, 0., 0.26)).powi(2);
    let drop = way(a, 0.34, 0.42).powi(2);
    let p = part(part(n.at(0), add(n.p, [0., 5.4, 0.]), u), add(n.p, [0., 1., 0.]), drop);
    let front = facing(s, n.yaw, n.p[0], n.p[2]);
    s.deal(p, [front + (1. - u) * 16., 0., 0.], 0.8 + 1.4 * u, [art::BEAST, 0.5 + u, 0., n.seed as f32]);
    if drop > 0. {
        streamer(s, |k| add(p, [0., 4. * (1. - k), 0.]), 5, 0.7, WHITE, drop, false)
    }
}
/// Stone round the seal comes up out of the ground and hangs, all of it at once, until it opens.
fn lifted(s: &mut Storm, n: &Mark, a: f32) {
    for k in 0..34 {
        let [d1, d2, d3] = [841, 842, 843].map(|j| dice(k + n.seed, j));
        let turn = d1 * TAU + a * 0.25;
        let up = eased(a, 0.2 + 0.4 * d3, 0.75 + 0.2 * d3) * (0.5 + 2.6 * d3);
        if up > 0.02 {
            let q = round(n.p, turn, n.size * (0.35 + 0.75 * d2), 0.);
            let w = 0.16 + 0.34 * d2 * d1;
            let p = [q[0], s.floor(q[0], q[2]) + up, q[2]];
            s.from(n.p[0] + k as f32 * 0.07, n.p[2], k);
            s.rubble(Relic::Rock, p, [w, w * 0.7, w * 0.9], turn + a, a * d2, k as f32, 0.05)
        }
    }
}
/// The hoops, crosswise, each about its own axis, until they lock.
fn sphere(s: &mut Storm, n: &Mark, a: f32, on: f32, flat: f32) {
    if on <= 0. {
        return;
    }
    let r = n.size;
    let lock = eased(a, 0.7, 0.8);
    let spin = 5. * a.min(0.76) + 0.3 * (a - 0.76).max(0.);
    let mid = add(n.p, [0., r * 0.62 * flat + 0.25, 0.]);
    for k in 0..3 {
        let f = k as f32;
        let hand = if k == 1 { -1. } else { 1. };
        let turn = spin * if k == 1 { -1.1 } else { 0.9 - 0.3 * f } + f * 2.;
        let light = on * (0.75 + 1.4 * lock * flash(a - 0.76, 0.35) + 0.25 * lock);
        let own = [light, 1.03 * eased(a, 0.3 + 0.07 * f, 0.6 + 0.07 * f), f * 5., 0.];
        s.piece_of(Piece::Hoop, mid, [turn, flat * (0.95 + 0.25 * f) * hand, 0.], [r * (0.86 - f * 0.13); 3], own)
    }
}
pub fn seal(s: &mut Storm, n: &Mark, a: f32) {
    let cut = n.cut_of(3);
    let stay = if cut < 0. { 1. } else { 1. - way(cut, 0., 0.3) };
    let left = (1. - eased(a, 3.3, 4.6)) * stay;
    if left <= 0. {
        return;
    }
    let (r, bursts) = (n.size, seal::BURSTS);
    let carved = eased(a, 0., 0.56);
    let drawn = eased(a, 0.7, bursts);
    let whole = a < bursts;
    let light = if whole { 0.3 + 0.35 * carved + 0.7 * drawn } else { 0.3 + 1.3 * flash(a - bursts, 0.6) };
    let open = if whole { 0. } else { r * 0.5 * eased(a, bursts, bursts + 0.12) * (1. - eased(a, 2.2, 3.1)) };
    s.carve(n.p, n.yaw, r, [carved, light * left, open, left]);
    jar(s, n.p, a, 0.06);
    if whole {
        lifted(s, n, a)
    }
    let on = eased(a, 0.3, 0.45) * (1. - way(a, bursts, bursts + 0.1)) * stay;
    sphere(s, n, a, on, eased(a, 0.4, 0.72));
    if !whole {
        return;
    }
    // Where the strokes are being cut, stone sprays.
    for k in 0..7 {
        let u = a * 1.8 - k as f32 * 0.03;
        if u <= 0. || u >= 1. {
            continue;
        }
        let turn = n.yaw + k as f32 * (3. * TAU / 7.) + u * 2.6;
        let (x, z) = (n.p[0] + turn.sin() * r * 0.8, n.p[2] + turn.cos() * r * 0.8);
        let p = [x, s.floor(x, z) + 0.15, z];
        starburst(s, p, 5, 6., 0.32, WHITE, (a * 6. + k as f32 * 0.3) % 0.4, n.seed + k + (a * 15.) as i32, 0.4, 14.)
    }
    // The card stands where it was nailed, its foot in the ground, and is drawn down into it.
    let down = eased(a, 0.72, bursts);
    let front = facing(s, n.yaw, n.p[0], n.p[2]);
    let own = [art::BEAST, 0.4 + 1.5 * flash(a, 0.3) + 1.6 * down, 0., n.seed as f32];
    s.deal(add(n.p, [0., 0.95 - 1.7 * down, 0.]), [front, 0., 0.], 2.2, own);
    for k in 0..26 {
        let v = (drawn * 1.4 + dice(k + n.seed, 846)).fract();
        let q = round(n.p, dice(k + n.seed, 847) * TAU + v * 2., r * 1.3 * (1. - v), 0.);
        s.glint([q[0], s.floor(q[0], q[2]) + 0.2 + 1.4 * v, q[2]], 0.6, ARCANE, drawn * 1.5)
    }
}
pub fn unseal(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2. {
        return;
    }
    jar(s, n.p, a, 0.1);
    s.glow(add(n.p, [0., 1.4, 0.]), 9., ARCANE, 1.1 * flash(a, 0.28));
    // Slabs of the seal itself are thrown outwards.
    for k in 0..16 {
        let [d1, d2] = [851, 852].map(|j| dice(k + n.seed, j));
        let turn = k as f32 / 16. * TAU + d1 * 0.3;
        let up = 6. + 6. * d1;
        let t = a.min(up / 10.);
        let q = round(n.p, turn, n.size * 0.4 + (4. + 7. * d2) * t, 0.);
        let w = (0.7 + 0.8 * d2) * (1. - eased(a, 1.5, 2.));
        let p = [q[0], s.floor(q[0], q[2]) + (up * t - 10. * t * t).max(0.1), q[2]];
        s.from(n.p[0] + k as f32 * 0.07, n.p[2], k);
        s.rubble(Relic::Rock, p, [w, w * 0.4, w], turn, t * 6., k as f32, 0.1)
    }
    rubble(s, n.p, n.seed, 34, 12., 0.5, a, 0.1);
    rends(s, n.p, n.seed, 9, n.size * 1.7, GLOOM, a, 1.9);
    starburst(s, add(n.p, [0., 0.6, 0.]), 70, 18., 0.7, WHITE, a, n.seed, 1., 12.);
    dust_wave(s, n.p, n.size * 1.6, 18, a, n.seed, 1.2)
}
pub fn pounce(s: &mut Storm, n: &Mark, a: f32) {
    let cut = n.cut_of(3);
    let gone = way(a, 1.95, 2.55).max(if cut < 0. { 0. } else { way(cut, 0., 0.4) });
    if gone >= 1. {
        return;
    }
    let lands = seal::POUNCE[0];
    let from = add(n.p, [0., -2.6, 0.]);
    // It lands with its forepaws on them, its own middle a little short.
    let (x, z) = (n.path[0] - n.yaw.sin() * 1.6, n.path[2] - n.yaw.cos() * 1.6);
    let y = s.floor(x, z);
    let u = eased(a, 0.06, lands);
    let mut p = part(from, [x, y, z], u);
    p[1] = from[1] + (y - from[1]) * (u * 2.4).min(1.) + (PI * u).sin() * 2.1;
    let light = gone.max(0.55 * (1. - way(a, 0., 0.16)));
    s.lion(Roars::Pounce, a / seal::POUNCE_LASTS, p, n.yaw, TALL, light, NO_FACE);
    if a < lands + 0.2 {
        let back = [n.yaw.sin() * 2.6, 0.7, n.yaw.cos() * 2.6];
        for paw in ["PawR", "PawL", "PadR", "PadL"] {
            let q = s.lion_at(Roars::Pounce, paw);
            s.glint(q, 1.5, ARCANE, 1.2);
            streamer(s, |k| less(q, mul(back, 1. - k)), 6, 0.32, ARCANE, 0.8 * way(a, 0.1, 0.25), false)
        }
    }
    let jaw = s.lion_at(Roars::Pounce, "Jaw");
    roar_of(s, jaw, n.yaw, a - 1.86, 5., n.seed);
    if gone > 0. {
        homeward(s, p, add(n.p, [0., 1., 0.]), a - 1.95, n.seed, TALL)
    }
}
/// Rings of torn air from its throat.
fn roar_of(s: &mut Storm, p: P3, yaw: f32, a: f32, far: f32, seed: i32) {
    if !(0. ..=0.55).contains(&a) {
        return;
    }
    for k in 0..4 {
        let u = (a - k as f32 * 0.07) / 0.3;
        if u > 0. && u < 1. {
            let d = 0.4 + far * u;
            let at = add(p, [yaw.sin() * d, 0., yaw.cos() * d]);
            let own = [(1. - u).powi(2), 1.1, (seed + k) as f32, 1.];
            s.piece_of(Piece::Hoop, at, [yaw, FRAC_PI_2, 0.], [far * (0.12 + 0.34 * u); 3], own)
        }
    }
}
/// Starlight that was the beast goes back to where it came from.
fn homeward(s: &mut Storm, from: P3, to: P3, a: f32, seed: i32, tall: f32) {
    for k in 0..70 {
        let [d1, d2, d3] = [861, 862, 863].map(|j| dice(k + seed, j));
        let u = (a - 0.25 * d1) / (0.5 + 0.3 * d2);
        if u <= 0. || u >= 1. {
            continue;
        }
        let start = add(from, [(d1 - 0.5) * tall, d2 * tall, (d3 - 0.5) * tall]);
        let p = add(part(start, to, u * u), [0., (PI * u).sin() * 1.5, 0.]);
        let tint = if k % 3 > 0 { ARCANE } else { STAR };
        s.glint(p, 0.5 + 0.5 * d3, tint, 1.6 * (6. * (1. - u)).min(1.))
    }
}
pub fn pounced(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2. {
        return;
    }
    jar(s, n.p, a, 0.09);
    rubble(s, n.p, n.seed, 40, 11., 0.55, a, 0.);
    rends(s, n.p, n.seed, 9, n.size * 1.35, GLOOM, a, 2.);
    dust_wave(s, n.p, n.size * 1.5, 20, a, n.seed, 1.1);
    starburst(s, add(n.p, [0., 0.5, 0.]), 34, 13., 0.6, WHITE, a, n.seed, 0.7, 10.)
}
/// Four furrows across the ground, all of one paw.
pub fn ripped(s: &mut Storm, n: &Mark, a: f32) {
    if a <= 1.8 {
        jar(s, n.p, a, 0.05);
        claws(s, n, a, if n.path[0] > 0. { -1. } else { 1. }, n.size, 0.55)
    }
}
/// The marks of one paw swept from `hand` across the front, `r` metres out.
fn claws(s: &mut Storm, n: &Mark, a: f32, hand: f32, r: f32, wide: f32) {
    for j in 0..4 {
        furrow(s, n, a, hand, r * (0.55 + 0.15 * j as f32), wide, j)
    }
    for k in 0..5 {
        let f = k as f32;
        let p = ahead(s, n.p, n.yaw + (f / 4. - 0.5) * 2., r * 0.8, 0., 0.);
        rubble(s, p, n.seed + k * 3, 5, 5. + r * 0.45, 0.25 + 0.03 * r, a - f * 0.015, 0.);
        s.puff([p[0], n.p[1] + 0.6 + a, p[2]], 1.5 + r * 0.14, n.seed + k, a / 0.9, [0.4, 0.36, 0.42])
    }
}
/// One claw of it: the furrow, and the light that drew it.
fn furrow(s: &mut Storm, n: &Mark, a: f32, hand: f32, far: f32, wide: f32, j: i32) {
    let land = s.heights.clone();
    let at = |turn: f32| {
        let (sn, cs) = (n.yaw - hand * turn).sin_cos();
        [n.p[0] + sn * far, n.p[2] + cs * far]
    };
    for k in 0..6 {
        let f = k as f32;
        if a > f * 0.016 {
            let (p, q) = (at(1.15 - 2.3 * f / 6.), at(1.15 - 2.3 * (f + 1.) / 6.));
            let w = wide * if j % 3 > 0 { 1.9 } else { 1.3 };
            s.crack(p, q, w, GLOOM, 1. - eased(a, 0.5, 1.7), n.seed + j * 7 + k)
        }
    }
    if a < 0.4 {
        let u = way(a, 0., 0.12);
        let line = |v: f32| {
            let [x, z] = at(1.2 - 2.4 * u * v);
            [x, n.p[1].max(land.floor(x, z)) + wide * (1. + 2.4 * (1. - u * v)), z]
        };
        streamer(s, line, 16, wide, if j % 2 > 0 { WHITE } else { ARCANE }, 1. - way(a, 0.1, 0.4), false)
    }
}
const BIG: f32 = 20.;
/// When the five are thrown together.
const MEET: f32 = 1.02;
const STANDS: f32 = five::CARD;
/// The great card's middle: behind her, its foot in the ground.
fn wall_at(s: &Storm, n: &Mark) -> P3 {
    n.ahead(s, -3.6, 0., BIG * 0.47)
}
fn fan(s: &mut Storm, n: &Mark, a: f32) {
    if !(0.2..=MEET + 0.14).contains(&a) {
        return;
    }
    let out = eased(a, 0.2, 0.42);
    let meet = eased(a, 0.86, MEET + 0.1);
    let top = n.ahead(s, -0.8, 0., 0.);
    let heart = [top[0], n.p[1] + 9.5, top[2]];
    for k in 0..5 {
        let f = k as f32;
        let turn = (f - 2.) * 0.46 * out;
        let q = ahead(s, n.p, n.yaw - turn, 2.7, 0., 0.);
        let up = n.p[1] + 3.5;
        let own = [q[0], up + 0.5 * (turn * 2.).cos() + 0.06 * (a * 5. + f).sin(), q[2]];
        let p = part(own, heart, meet);
        let lit = flash(a - 0.44 - f * 0.085, 0.4);
        let on = eased(a, 0.42 + f * 0.085, 0.48 + f * 0.085);
        // Their pictures are turned outwards, to the foe.
        let art = if k == 4 { art::BEAST } else { f };
        let turned = [n.yaw - turn + meet * 9., 0., (f - 2.) * -0.1 * out];
        s.deal(p, turned, (1. + 0.95 * out) * (1. - 0.3 * meet), [art, 0.1 + 0.5 * on + 1.7 * lit, 0., f]);
        s.glint(p, 2.8, WHITE, 1.3 * lit);
        if meet > 0.05 && meet < 1. {
            let tint = if k % 2 > 0 { ARCANE } else { STAR };
            streamer(s, |u| part([q[0], up, q[2]], p, u), 8, 0.4, tint, 0.9, false)
        }
    }
}
/// The seal in the air at her back: it is drawn while the cards light up, and goes into the great card.
fn halo(s: &mut Storm, n: &Mark, a: f32, stay: f32) {
    let on = eased(a, 0.22, 0.42) * (1. - eased(a, STANDS - 0.06, STANDS + 0.08)) * stay;
    if on <= 0. {
        return;
    }
    let q = n.ahead(s, -2.2, 0., 0.);
    let p = [q[0], n.p[1] + 6.4, q[2]];
    let r = 6.6 + 1.6 * eased(a, MEET, STANDS);
    let own = [eased(a, 0.24, 0.98), on * (0.7 + 0.5 * flash(a - MEET, 0.4)), a, n.seed as f32];
    s.piece_of(Piece::Sigil, p, [n.yaw, 0., a * 0.55], [r; 3], own);
    for k in [0., 1.] {
        let turn = n.yaw + if k > 0. { 1. } else { -1. } * a * 1.6;
        let own = [0.5 * on, 1.03 * eased(a, 0.4 + 0.1 * k, 0.95), k * 3., 0.];
        s.piece_of(Piece::Hoop, p, [turn, FRAC_PI_2 - 0.5 + k, 0.], [r * (1.1 + 0.08 * k); 3], own)
    }
}
fn tower(s: &mut Storm, n: &Mark, a: f32, stay: f32) {
    let t = a - MEET;
    let gone = way(a, 2.55, 3.2).max(1. - stay);
    if t < 0. || gone >= 1. {
        return;
    }
    let p = wall_at(s, n);
    // Thrown open sideways, half a turn past, and still.
    let open = 1. - (1. - way(t, 0., STANDS - MEET)).powi(3);
    let low = n.p[1] + 9.5;
    let light = 0.3 + 1.4 * flash(a - STANDS, 0.5) + 0.8 * flash(a - five::BEAST, 0.8);
    let turned = [n.yaw + (1. - open) * 5., 0., 0.];
    let own = [art::BEAST, light, gone, n.seed as f32];
    s.deal([p[0], low + (p[1] - low) * open, p[2]], turned, BIG * (0.12 + 0.88 * open), own);
    if a > STANDS && a < STANDS + 0.6 {
        dust_wave(s, [p[0], n.p[1], p[2]], 8., 16, a - STANDS, n.seed, 0.6);
        jar(s, p, a - STANDS, 0.07)
    }
    for k in 0..40 {
        // Dust of stars runs down its edges.
        let v = (a * 0.4 + dice(k + n.seed, 871)).fract();
        let side = if k % 2 > 0 { 1. } else { -1. } * (BIG * 0.31 + 0.2 * (k as f32).sin());
        let q = ahead(s, p, n.yaw, 0.3 + v, side, 0.);
        let tint = if k % 3 > 0 { ARCANE } else { STAR };
        let at = [q[0], n.p[1] + BIG * 0.95 * (1. - v), q[2]];
        s.glint(at, 0.55, tint, open * (1. - gone) * 1.5 * (PI * v).sin())
    }
}
fn whole(s: &mut Storm, n: &Mark, a: f32, stay: f32) {
    let t = a - five::BEAST;
    let gone = way(a, 3.05, 3.55).max(1. - stay);
    if t < 0. || gone >= 1. {
        return;
    }
    let wall = wall_at(s, n);
    let q = ahead(s, wall, n.yaw, -4.6, 0., 0.);
    let u = eased(t, 0., five::REIGN[0]);
    let p = add(part([q[0], n.p[1] + 1.5, q[2]], n.at(1), u), [0., (PI * u).sin() * 3.4, 0.]);
    let (nx, nz) = n.yaw.sin_cos();
    let face = [nx, 0., nz, nx * wall[0] + nz * wall[2] + 0.12];
    s.lion(Roars::Reign, t / five::REIGN_LASTS, p, n.yaw, five::TALL, gone, face);
    let jaw = s.lion_at(Roars::Reign, "Jaw");
    roar_of(s, jaw, n.yaw, t - five::REIGN[1], 15., n.seed);
    if gone > 0. {
        homeward(s, p, add(n.p, [0., 4., 0.]), a - 3.05, n.seed, five::TALL)
    }
}
pub fn fivefold(s: &mut Storm, n: &Mark, a: f32) {
    if a > 4. {
        return;
    }
    let cut = n.cut();
    let stay = if cut < 0. { 1. } else { 1. - way(cut, 0., 0.4) };
    if stay <= 0. {
        return;
    }
    if cut < 0. {
        fan(s, n, a)
    }
    halo(s, n, a, stay);
    starburst(s, add(n.p, [0., 9.5, 0.]), 60, 20., 0.9, WHITE, a - MEET, n.seed, 0.9, 5.);
    tower(s, n, a, stay);
    whole(s, n, a, stay)
}
pub fn landed(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2. {
        return;
    }
    jar(s, n.p, a, 0.15);
    rubble(s, n.p, n.seed, 60, 15., 0.8, a, 0.);
    rends(s, n.p, n.seed, 11, n.size * 1.3, GLOOM, a, 2.);
    dust_wave(s, n.p, n.size * 1.5, 26, a, n.seed, 1.4)
}
pub fn roar(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.1 {
        return;
    }
    jar(s, n.p, a, 0.09);
    // The ground itself is blown away from under the voice.
    for k in 0..34 {
        let [d1, d2] = [881, 882].map(|j| dice(k + n.seed, j));
        let f = n.size * (0.25 + 0.85 * (1. - (-3.5 * a).exp()) * (0.4 + 0.6 * d1));
        let p = ahead(s, n.p, n.yaw + (d2 - 0.5) * 1.8, f, 0., 0.);
        s.puff(add(p, [0., 0.6 + a * 1.4, 0.]), 2.6, n.seed + k, a / 1.1, [0.44, 0.4, 0.46]);
        if k % 3 == 0 {
            rubble(s, p, n.seed + k, 2, 4., 0.35, a, 0.)
        }
    }
}
pub fn swept(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2. {
        return;
    }
    jar(s, n.p, a, 0.16);
    claws(s, n, a, 1., n.size, 1.2);
    let p = n.ahead(s, n.size * 0.6, 0., 2.);
    starburst(s, p, 80, 24., 0.8, WHITE, a, n.seed, 1., 10.)
}
