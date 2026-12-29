//! Ink strokes and the opening and closing of the great book.
use crate::deeds::show::forms::{Life, Spray};
mod leaves;
use super::super::super::arcane::{PEAKS, grimoire, page};
use super::debris::{rends, rubble};
use super::kit::*;
use super::{Hue, *};
pub(super) use leaves::{leaf, peakbolts, slapped};
use std::f32::consts::PI;

const WINTER: f32 = 0.;
const CHAPTER: f32 = 2.;
const BINDING: f32 = 3.;
const UPRIGHT: f32 = PI / 2.;
/// Cracks where the ink has bitten into the ground.
const RIFT: Hue = [0.16, 0.36, 0.85];

/// Ink from one finger: it is a blade before it has dried.
pub fn stroke(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.5 {
        return;
    }
    jar(s, n.p, a, 0.15);
    let u = way(a, 0., 0.3);
    let on = eased(a, 0., 0.05) * (1. - eased(a, 0.28, 0.46));
    for k in 0..2 {
        let i = k as f32;
        let p = n.ahead(s, (n.size * u - i * 2.4).max(0.) + 0.6, 0., 1.9 - i * 0.1);
        let size = 4.6 * (0.62 + 0.38 * (u * 3.).min(1.)) * (1. - 0.08 * i);
        let roll = leaning(s, n.yaw, p, 0.36 + n.path[0] * 0.1);
        let own = [INK_EDGE, on * (1. - 0.6 * i), (n.seed + k) as f32, a];
        s.piece_of(Piece::Cut, p, [n.yaw, 0., roll], [size; 3], own)
    }
    // Where the brush went: wet ink on the ground, and what splashed off it.
    for k in 0..8 {
        let f = (k as f32 + 0.5) / 8. * n.size;
        let since = a - f / n.size * 0.3;
        if since < 0. {
            break;
        }
        let bow = |k: i32| (k as f32 * 1.9 + n.seed as f32).sin() * 0.5;
        let (p, q) = (n.ahead(s, f, bow(k), 0.6 + since), n.ahead(s, f + n.size / 8., bow(k + 1), 0.));
        s.crack([p[0], p[2]], [q[0], q[2]], 1.5, RIFT, 1. - eased(since, 0.4, 1.2), n.seed + k);
        for side in [-1, 1] {
            let at = n.ahead(s, f, side as f32 * (1.4 + 2.4 * dice(k, 931)), 0.5);
            starburst(s, at, Spray(4, 6., 0.4, n.seed + k * 2 + side), INK, Life(since, 0.6), 9.)
        }
        s.puff(p, 1.9, n.seed + k, since / 0.8, [0.16, 0.2, 0.36])
    }
}

/// Seconds after it has shut at which the book goes to pieces.
const HOLD: f32 = 0.16;
/// The angle of either half off the ground, and its bend.
fn halves(a: f32) -> [f32; 2] {
    use grimoire::*;
    if a < OPENS {
        let u = way(a, OPENS - 0.26, OPENS);
        return [UPRIGHT * (1. - u * u * u), 0.9 * (PI * u).sin()];
    }
    let u = way(a, SHUTS, SHUT);
    [UPRIGHT * u.powf(2.6), -0.55 * (PI * u).sin()]
}
fn book(s: &mut Storm, n: &Mark, a: f32, gone: f32) {
    use grimoire::*;
    let [turn, bend] = halves(a);
    // The page trembles before it goes.
    let eager = 0.05 * eased(a, SHUTS - 0.3, SHUTS) * (1. - way(a, SHUTS, SHUTS + 0.1));
    let heat =
        0.1 + 0.9 * flash(a - OPENS, 0.6) + 0.5 * flash(a - STANDS, 0.6) + 1.2 * eased(a, SHUT - 0.12, SHUT + HOLD);
    for side in [1., -1.] {
        let own = Folio {
            x: n.p[0],
            z: n.p[2],
            yaw: n.yaw,
            side,
            turn: (turn + eager).min(UPRIGHT),
            bend,
            wide: WIDE,
            long: LONG,
            sheet: CHAPTER,
            heat,
            gone,
            lift: 0.17 * turn.cos(),
        };
        s.folio(own);
        s.folio(Folio {
            turn,
            wide: WIDE + 0.7,
            long: LONG + 1.2,
            sheet: BINDING,
            heat: 0.12 + 0.5 * flash(a - SHUT, 0.3),
            lift: -0.28 * turn.sin(),
            ..own
        });
        // A few loose leaves are late.
        let k = if side > 0. { 1. } else { 0. };
        let u = way(a, OPENS - 0.02, OPENS + 0.32 + k * 0.14);
        if a >= OPENS - 0.02 && u < 1. {
            s.folio(Folio {
                turn: UPRIGHT * (1. - u * u) * (0.9 - 0.2 * k),
                bend: 1.3 * (1. - u),
                wide: WIDE * 0.96,
                long: LONG * 0.97,
                heat: 0.3,
                gone: gone.max(u * 0.9),
                lift: 0.3,
                ..own
            })
        }
    }
}
pub fn codex(s: &mut Storm, n: &Mark, a: f32) {
    use grimoire::*;
    let cut = n.cut();
    let stop = if cut < 0. { 0. } else { way(cut, 0., 0.5) };
    let gone = (1. - way(a, OPENS - 0.3, OPENS - 0.14)).max(way(a, SHUT + HOLD, SHUT + HOLD + 0.42)).max(stop);
    if a > SHUT + 1. || a < OPENS - 0.32 || gone >= 1. {
        return;
    }
    book(s, n, a, gone);
    let [turn, _] = halves(a);
    if stop <= 0. && a < SHUT + 0.02 {
        let light = 0.25 + 1.6 * flash(a - STANDS, 0.7) + 1.4 * eased(a, SHUTS, SHUT);
        let fold = if a > STANDS { turn } else { 0. };
        s.keep(n.p, n.yaw, 11.5, [way(a, OPENS + 0.12, STANDS), fold, light])
    }
    if a > STANDS && a < SHUTS {
        // Snow falls over the towers while nothing else happens.
        let on = eased(a, STANDS, STANDS + 0.2) * (1. - eased(a, SHUTS - 0.1, SHUTS));
        for (k, [d1, d2, d3]) in particles(90, n.seed, [943, 944, 945]) {
            let v = (a * (0.25 + 0.2 * d3) + d1).fract();
            let across = (d3 - 0.5) * 1.8 * WIDE + (a * 2. + k as f32).sin() * 0.4;
            let p = n.ahead(s, (d2 - 0.5) * LONG, across, 11. * (1. - v));
            s.glint(p, 0.3 + 0.25 * d1, WHITE, on * 1.2 * (PI * v).sin())
        }
    }
    if a > SHUTS && a < SHUT {
        // Air driven out of it from the open edge.
        for k in 0..18 {
            let across = if k % 2 > 0 { 0.9 } else { -0.9 } * WIDE * turn.cos();
            let high = turn.sin() * 5. * dice(k, 942);
            let p = n.ahead(s, (dice(k + n.seed, 941) - 0.5) * LONG, across, high);
            s.puff(p, 2.4, n.seed + k, way(a, SHUTS, SHUT) * 0.8, [0.5, 0.57, 0.66])
        }
    }
}
pub fn opened(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.2 {
        return;
    }
    jar(s, n.p, a, 0.35);
    for k in 0..36 {
        let v = dice(k + n.seed, 951) - 0.5;
        let out = (1.04 + 0.3 * (1. - (-4. * a).exp())) * if k % 2 > 0 { 1. } else { -1. };
        let (f, r) = if k % 3 == 0 {
            (out * 0.5 * grimoire::LONG, v * 2. * grimoire::WIDE)
        } else {
            (v * grimoire::LONG, out * grimoire::WIDE)
        };
        let p = n.ahead(s, f, r, 0.5 + a);
        s.puff(p, 2.8, n.seed + k, a / 1.2, [0.4, 0.42, 0.5]);
        if k % 3 == 1 {
            rubble(s, p, Spray(2, 7., 0.45, n.seed + k), a, 0.)
        }
    }
}
pub fn risen(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.6 {
        return;
    }
    jar(s, n.p, a, 0.3);
    iceburst(s, add(n.p, [0., 1., 0.]), Spray(60, 13., 0.7, n.seed), Life(a, 1.5));
    starburst(s, add(n.p, [0., 6., 0.]), Spray(70, 14., 0.7, n.seed), FROST, Life(a, 1.), 5.)
}
/// The halves have met, and the book goes to scraps.
pub fn shut(s: &mut Storm, n: &Mark, a: f32) {
    if a > 3. {
        return;
    }
    jar(s, n.p, a, 0.5);
    let line: Vec<P3> = (0..=8).map(|k| n.ahead(s, (k as f32 / 8. - 0.5) * grimoire::LONG * 1.1, 0., 5.6)).collect();
    streamer(s, |u| line[(u * 8.).round() as usize], 8, 5.4, FROST, 0.9 * flash(a, 0.16), true);
    let t = a - HOLD;
    dust_wave(s, n.p, 15., 26, a, n.seed, 1.4);
    rends(s, n.p, n.seed, 9, 11., RIFT, Life(a, 2.4));
    if t < 0. {
        return;
    }
    jar(s, n.p, t, 0.4);
    iceburst(s, add(n.p, [0., 4., 0.]), Spray(130, 22., 1.1, n.seed), Life(t, 2.2));
    starburst(s, add(n.p, [0., 5., 0.]), Spray(90, 24., 0.8, n.seed), FROST, Life(t, 1.2), 8.);
    for (k, [d1, d2, d3]) in particles(190, n.seed, [961, 962, 963]) {
        let out = 0.4 + (1. - (-2.4 * t).exp()) * (3. + 11. * d1);
        let across = if k % 2 > 0 { out } else { -out };
        let high = 10. * d3 + 5. * (1. - (-2. * t).exp()) * d1 - 2.4 * t * t * (0.5 + d2);
        let p = n.ahead(s, (d2 - 0.5) * grimoire::LONG + (d3 - 0.5) * 5. * t, across, high.max(0.1));
        let size = (0.7 + 1.1 * d1) * (1. - eased(t, 1.8, 2.8));
        let turned = [d1 * 9. + t * 3., t * (2. + 5. * d2), t * (1. + 4. * d3)];
        s.page(p, turned, [size; 3], 1.8 * (1. - t / 3.))
    }
}
/// The sheet of winter, for the empress's disc.
pub const FROZEN: f32 = WINTER;
pub const WRITTEN: f32 = CHAPTER;
