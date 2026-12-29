//! The flying page and the frost and mountains it leaves behind.
use super::*;
use crate::deeds::show::forms::{Axis, Glow, Life, Spray};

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
    for (k, [d1, d2, d3]) in particles(40, n.seed, [901, 902, 903]) {
        let t = a - d3 * 0.22;
        if t < 0. {
            continue;
        }
        let far = page::WIDE * (0.6 + 0.4 * d1);
        let out = side * (turn.cos() * far - page::WIDE / 2.);
        let p = n.ahead(s, (d2 - 0.5) * page::LONG, out, (turn.sin() * far - 9. * t * t).max(0.05));
        let w = 0.18 + 0.4 * d1 * d2;
        s.from(n.p[0] + k as f32 * 0.07, n.p[2], k);
        s.rubble(Relic::Rock, p, [w, w * 0.7, w], [d1 * 9. + a * 4., a * 5., k as f32], 0.)
    }
    // The crease it turns about.
    let crease: Vec<P3> =
        (0..=10).map(|k| n.ahead(s, (k as f32 / 10. - 0.5) * page::LONG, -side * page::WIDE / 2., 0.15)).collect();
    streamer(s, |u| crease[(u * 10.).round() as usize], 10, 0.22, INK, 1.2 * eased(a, 0., 0.08), true)
}
/// Ice through the paper, thickest along its edges.
fn winter(s: &mut Storm, n: &Mark, a: f32) {
    let done = page::STANDS - 0.8;
    for (k, [d1, d2, d3]) in particles(54, n.seed, [911, 912, 913]) {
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
        s.ice(kind, p, Axis(to, d1 * 9., tall, 0.7 + 0.6 * d3), 0.3 + 2. * flash(a - wait, 0.4), 0.)
    }
    for k in 0..6 {
        let (f, r) = ((dice(k + n.seed, 914) - 0.5) * page::LONG, (dice(k + n.seed, 915) - 0.5) * page::WIDE);
        let p = n.ahead(s, f, r, 0.7);
        s.rime(p[0], p[2], 3., eased(a, 0., 0.2), eased(a, done - 0.4, done + 0.8), n.seed + k);
        s.puff(p, 3.6, n.seed + k, (a * 0.45 + k as f32 / 6.).fract() * 0.98, [0.4, 0.5, 0.6])
    }
    iceburst(s, add(n.p, [0., 0.4, 0.]), Spray(46, 14., 0.6, n.seed), Life(a, 1.5))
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
        s.ice(Ice::Crag, foot, Axis(to, i * 2.3, tall * left, tall * 0.5), heat, 1.);
        s.ice(Ice::Spire, foot, Axis(to, i * 1.7, tall * 0.8 * left, tall * 0.42), heat, 1.);
        for j in 0..3 {
            let turn = i + j as f32 * 2.1;
            let (z, x) = turn.sin_cos();
            let q = round(foot, turn, tall * 0.2, 0.);
            let by = [q[0], s.floor(q[0], q[2]) - 0.15, q[2]];
            let kind = if j % 2 > 0 { Ice::Crag } else { Ice::Spire };
            let out = [to[0] + x * 0.25, to[1], to[2] + z * 0.25];
            s.ice(kind, by, Axis(out, turn, tall * 0.45 * left, tall * 0.3), heat * 0.7, 1.)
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
            rubble(s, p, Spray(2, 6., 0.35, n.seed + k), a, 0.)
        }
    }
    let hue = if thunder { THUNDER } else { FROST };
    starburst(s, add(n.p, [0., 0.5, 0.]), Spray(50, 20., 0.6, n.seed), hue, Life(a, 0.8), 10.)
}
pub fn peakbolts(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.5 {
        return;
    }
    jar(s, n.p, a, 0.16);
    for k in 0..n.path.len() / 6 {
        let i = k as i32;
        let (from, to) = (n.at(k * 6), n.at(k * 6 + 3));
        s.arc(from, to, n.seed + i * 13, 1.7, Glow(VIOLET_BOLT, 1. - a / 0.34), 1.);
        s.glint(to, 4. * (1. - a), WHITE, 1.5 * flash(a, 0.3));
        s.glint(from, 3.4, THUNDER, 1.4 * flash(a, 0.4));
        starburst(s, to, Spray(10, 9., 0.45, n.seed + i), THUNDER, Life(a, 0.45), 9.);
        // And from peak to peak.
        if a < 0.2 {
            let [f, r, tall] = PEAKS[(k * 2 + n.size as usize + 2) % PEAKS.len()];
            let next = n.ahead(s, f, r, tall);
            s.arc(from, next, n.seed + i * 7, 0.9, Glow(VIOLET_BOLT, 1. - a / 0.22), 1.)
        }
    }
}
