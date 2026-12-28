//! What the goddess writes: a stroke whose ink is a blade, pages of the field turned over onto them, and the last
//! chapter, a book as wide as the field whose castle folds up round them before she shuts it.
use super::super::super::arcane::{PEAKS, grimoire, page};
use super::debris::{rends, rubble};
use super::kit::*;
use super::{Hue, *};
use std::f32::consts::PI;

const WINTER: f32 = 0.;
const CHAPTER: f32 = 2.;
const BINDING: f32 = 3.;
const UPRIGHT: f32 = PI / 2.;
/// Cracks where the ink has bitten into the ground.
const RIFT: Hue = [0.16, 0.36, 0.85];

/// How far a page still has to turn at `u` 0..1 of its way: thrown up, a breath over their heads, slammed.
fn turn_at(u: f32) -> [f32; 2] {
    if u >= 1. {
        return [0., 0.];
    }
    let fall = way(u, 0.72, 1.).powi(2);
    [
        PI * (1. - 0.52 * eased(u, 0., 0.55) - 0.06 * way(u, 0.5, 0.78) - 0.42 * fall),
        1.15 * (PI * (u / 0.6).min(1.)).sin() + 0.9 * (PI * fall).sin(),
    ]
}
pub fn leaf(s: &mut Storm, n: &Mark, a: f32) {
    let thunder = n.size > 0.;
    let lasts = page::LEAF[n.size as usize];
    let side = if thunder { -1. } else { 1. };
    let cut = n.cut();
    let gone = (1. - eased(a, 0., 0.09))
        .max(way(a, lasts + page::STANDS - 0.8, lasts + page::STANDS))
        .max(if cut < 0. { 0. } else { way(cut, 0., 0.4) });
    let [turn, bend] = turn_at(a / lasts);
    // It turns about the near side of its own ground.
    let hinge = n.ahead(s, 0., -side * page::WIDE / 2., 0.);
    let heat = 0.12 + 0.8 * flash(a - lasts, 0.7) + if a < lasts { 0.55 } else { 0. };
    s.folio(Folio {
        x: hinge[0],
        z: hinge[2],
        yaw: n.yaw,
        side,
        turn,
        bend,
        wide: page::WIDE,
        long: page::LONG,
        sheet: n.size,
        heat,
        gone,
        lift: 0.,
    });
    if a >= lasts || gone >= 1. {
        return;
    }
    // Earth that hung on the page rains off its outer edge as it goes over.
    for k in 0..40 {
        let [d1, d2, d3] = [901, 902, 903].map(|j| dice(k + n.seed, j));
        let t = a - d3 * 0.22;
        if t < 0. {
            continue;
        }
        let far = page::WIDE * (0.6 + 0.4 * d1);
        let out = side * (turn.cos() * far - page::WIDE / 2.);
        let p = n.ahead(s, (d2 - 0.5) * page::LONG, out, (turn.sin() * far - 9. * t * t).max(0.05));
        let w = 0.18 + 0.4 * d1 * d2;
        s.from(n.p[0] + k as f32 * 0.07, n.p[2], k);
        s.rubble(Relic::Rock, p, [w, w * 0.7, w], d1 * 9. + a * 4., a * 5., k as f32, 0.)
    }
    // The crease it turns about.
    let crease: Vec<P3> =
        (0..=10).map(|k| n.ahead(s, (k as f32 / 10. - 0.5) * page::LONG, -side * page::WIDE / 2., 0.15)).collect();
    streamer(s, |u| crease[(u * 10.).round() as usize], 10, 0.22, INK, 1.2 * eased(a, 0., 0.08), true)
}
/// Ice through the paper, thickest along its edges.
fn winter(s: &mut Storm, n: &Mark, a: f32) {
    let done = page::STANDS - 0.8;
    for k in 0..54 {
        let [d1, d2, d3] = [911, 912, 913].map(|j| dice(k + n.seed, j));
        let rim = k % 3 > 0;
        let across = if rim {
            (if k % 2 > 0 { 1. } else { -1. }) * page::WIDE * (0.36 + 0.12 * d2)
        } else {
            (d2 - 0.5) * page::WIDE * 0.7
        };
        let wait = 0.02 + 0.1 * d3;
        let up = eased(a, wait, wait + 0.09) * (1. - eased(a, done + 0.3 * d3, done + 0.3 + 0.3 * d3));
        if up <= 0. {
            continue;
        }
        let p = n.ahead(s, (d1 - 0.5) * page::LONG * 0.94, across, -0.1);
        let lean = across * 0.05;
        let tall = if rim { 2.5 } else { 1.4 } * (0.5 + 0.8 * d2) * up;
        let kind = if k % 4 > 0 { Ice::Spire } else { Ice::Crag };
        let to = [-n.yaw.cos() * lean, 1., n.yaw.sin() * lean];
        s.ice(kind, p, to, d1 * 9., tall, 0.7 + 0.6 * d3, 0.3 + 2. * flash(a - wait, 0.4), 0.)
    }
    for k in 0..6 {
        let (f, r) = ((dice(k + n.seed, 914) - 0.5) * page::LONG, (dice(k + n.seed, 915) - 0.5) * page::WIDE);
        let p = n.ahead(s, f, r, 0.7);
        s.rime(p[0], p[2], 3., eased(a, 0., 0.2), eased(a, done - 0.4, done + 0.8), n.seed + k);
        s.puff(p, 3.6, n.seed + k, (a * 0.45 + k as f32 / 6.).fract() * 0.98, [0.4, 0.5, 0.6])
    }
    iceburst(s, add(n.p, [0., 0.4, 0.]), 46, 14., 0.6, a, n.seed, 1.5)
}
/// Mountains fold up out of the paper, past upright and back.
fn peaks(s: &mut Storm, n: &Mark, a: f32) {
    let done = page::STANDS - 0.8;
    for (k, [f, r, tall]) in PEAKS.into_iter().enumerate() {
        let i = k as f32;
        let wait = 0.02 + i * 0.022;
        let u = way(a, wait, wait + 0.2);
        let up = u + (PI * u).sin() * 0.28;
        let left = 1. - eased(a, done + 0.08 * i, done + 0.35 + 0.08 * i);
        if u <= 0. || left <= 0. {
            continue;
        }
        let foot = n.ahead(s, f, r, -0.2);
        let lean = (up - 1.) * 1.4;
        let to = [n.yaw.sin() * lean, up.max(0.05), n.yaw.cos() * lean];
        let charged = eased(a, 0.18, page::VOLLEYS[0]) * (1. - eased(a, 0.95, 1.4));
        let heat = 0.3 + 1.6 * flash(a - wait, 0.5) + 0.7 * charged;
        s.ice(Ice::Crag, foot, to, i * 2.3, tall * left, tall * 0.5, heat, 1.);
        s.ice(Ice::Spire, foot, to, i * 1.7, tall * 0.8 * left, tall * 0.42, heat, 1.);
        for j in 0..3 {
            let turn = i + j as f32 * 2.1;
            let (z, x) = turn.sin_cos();
            let q = round(foot, turn, tall * 0.2, 0.);
            let by = [q[0], s.floor(q[0], q[2]) - 0.15, q[2]];
            let kind = if j % 2 > 0 { Ice::Crag } else { Ice::Spire };
            let out = [to[0] + x * 0.25, to[1], to[2] + z * 0.25];
            s.ice(kind, by, out, turn, tall * 0.45 * left, tall * 0.3, heat * 0.7, 1.)
        }
    }
}
pub fn slapped(s: &mut Storm, n: &Mark, a: f32) {
    if a > page::STANDS + 0.4 {
        return;
    }
    jar(s, n.p, a, 0.35);
    let thunder = n.size > 0.;
    if thunder {
        peaks(s, n, a)
    } else {
        winter(s, n, a)
    }
    if a >= 1.2 {
        return;
    }
    // The air it shut in goes out along its four edges.
    let tint = if thunder { [0.33, 0.33, 0.42] } else { [0.46, 0.54, 0.62] };
    for k in 0..30 {
        let v = dice(k + n.seed, 921) - 0.5;
        let out = (if k % 2 > 0 { 0.5 } else { -0.5 }) * (1. + 0.35 * (1. - (-4. * a).exp()));
        let (f, r) = if k % 4 < 2 { (v, out) } else { (out, v) };
        let p = n.ahead(s, f * page::LONG, r * page::WIDE, 0.4 + a);
        s.puff(p, 2.2, n.seed + k, a / 1.2, tint);
        if k % 3 == 0 {
            rubble(s, p, n.seed + k, 2, 6., 0.35, a, 0.)
        }
    }
    let hue = if thunder { THUNDER } else { FROST };
    starburst(s, add(n.p, [0., 0.5, 0.]), 50, 20., 0.6, hue, a, n.seed, 0.8, 10.)
}
pub fn peakbolts(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.5 {
        return;
    }
    jar(s, n.p, a, 0.16);
    for k in 0..n.path.len() / 6 {
        let i = k as i32;
        let (from, to) = (n.at(k * 6), n.at(k * 6 + 3));
        s.arc(from, to, n.seed + i * 13, 1.7, 1. - a / 0.34, VIOLET_BOLT, 1.);
        s.glint(to, 4. * (1. - a), WHITE, 1.5 * flash(a, 0.3));
        s.glint(from, 3.4, THUNDER, 1.4 * flash(a, 0.4));
        starburst(s, to, 10, 9., 0.45, THUNDER, a, n.seed + i, 0.45, 9.);
        // And from peak to peak.
        if a < 0.2 {
            let [f, r, tall] = PEAKS[(k * 2 + n.size as usize + 2) % PEAKS.len()];
            let next = n.ahead(s, f, r, tall);
            s.arc(from, next, n.seed + i * 7, 0.9, 1. - a / 0.22, VIOLET_BOLT, 1.)
        }
    }
}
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
            starburst(s, at, 4, 6., 0.4, INK, since, n.seed + k * 2 + side, 0.6, 9.)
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
        for k in 0..90 {
            let [d1, d2, d3] = [943, 944, 945].map(|j| dice(k + n.seed, j));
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
            rubble(s, p, n.seed + k, 2, 7., 0.45, a, 0.)
        }
    }
}
pub fn risen(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.6 {
        return;
    }
    jar(s, n.p, a, 0.3);
    iceburst(s, add(n.p, [0., 1., 0.]), 60, 13., 0.7, a, n.seed, 1.5);
    starburst(s, add(n.p, [0., 6., 0.]), 70, 14., 0.7, FROST, a, n.seed, 1., 5.)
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
    rends(s, n.p, n.seed, 9, 11., RIFT, a, 2.4);
    if t < 0. {
        return;
    }
    jar(s, n.p, t, 0.4);
    iceburst(s, add(n.p, [0., 4., 0.]), 130, 22., 1.1, t, n.seed, 2.2);
    starburst(s, add(n.p, [0., 5., 0.]), 90, 24., 0.8, FROST, t, n.seed, 1.2, 8.);
    for k in 0..190 {
        let [d1, d2, d3] = [961, 962, 963].map(|j| dice(k + n.seed, j));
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
