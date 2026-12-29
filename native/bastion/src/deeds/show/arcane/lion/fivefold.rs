//! Five cards form the throne of the great lion.
use super::*;
use crate::deeds::show::forms::{Life, Spray};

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
    s.lion(Roars::Reign, t / five::REIGN_LASTS, p, n.yaw, [five::TALL, gone], face);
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
    starburst(s, add(n.p, [0., 9.5, 0.]), Spray(60, 20., 0.9, n.seed), WHITE, Life(a - MEET, 0.9), 5.);
    tower(s, n, a, stay);
    whole(s, n, a, stay)
}
pub fn landed(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2. {
        return;
    }
    jar(s, n.p, a, 0.15);
    rubble(s, n.p, Spray(60, 15., 0.8, n.seed), a, 0.);
    rends(s, n.p, n.seed, 11, n.size * 1.3, GLOOM, Life(a, 2.));
    dust_wave(s, n.p, n.size * 1.5, 26, a, n.seed, 1.4)
}
pub fn roar(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.1 {
        return;
    }
    jar(s, n.p, a, 0.09);
    // The ground itself is blown away from under the voice.
    for (k, [d1, d2]) in particles(34, n.seed, [881, 882]) {
        let f = n.size * (0.25 + 0.85 * (1. - (-3.5 * a).exp()) * (0.4 + 0.6 * d1));
        let p = ahead(s, n.p, n.yaw + (d2 - 0.5) * 1.8, f, 0., 0.);
        s.puff(add(p, [0., 0.6 + a * 1.4, 0.]), 2.6, n.seed + k, a / 1.1, [0.44, 0.4, 0.46]);
        if k % 3 == 0 {
            rubble(s, p, Spray(2, 4., 0.35, n.seed + k), a, 0.)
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
    starburst(s, p, Spray(80, 24., 0.8, n.seed), WHITE, Life(a, 1.), 10.)
}
