//! The dome of the shield tower as the client's ball wants it, and its end.
use super::*;

/// Seconds in which a broken one goes to pieces.
const ENDS: f32 = 0.7;
pub fn draw(s: &mut Storm, stage: &Stage, w: &Plant, r: &Forge, now: f32) {
    let d = &r.yard.ward;
    let broken = if w.gone > 0. { d.down - w.gone } else { -1. };
    if w.rose <= 0.01 && !(0. ..ENDS).contains(&broken) || s.yard.shields.len() >= 4 {
        return;
    }
    let y = s.floor(w.p.0, w.p.1);
    let mut row = [0.; SHIELD];
    // While it goes to pieces its skin is still all there to begin with.
    let up = if broken >= 0. { 1. } else { w.rose };
    row[..7].copy_from_slice(&[w.p.0, y, w.p.1, d.r, up, sat(broken / ENDS), w.left / d.bears]);
    let dents = row[8..].as_chunks_mut::<4>().0;
    dents.fill([0., 1., 0., 9.]);
    let own = |n: &&Note| {
        matches!(n.kind, Omen::Dent | Omen::Burst)
            && n.path[0] == w.p.0
            && n.path[2] == w.p.1
            && n.at as f32 * DT <= now
    };
    for (q, n) in dents.iter_mut().zip(stage.notes.iter().rev().filter(own)) {
        let high = (n.y + s.floor(n.p.0, n.p.1) - y).max(0.6) * 4.;
        let v = unit([n.p.0 - w.p.0, high, n.p.1 - w.p.1]);
        *q = [v[0], v[1], v[2], now - n.at as f32 * DT]
    }
    s.yard.shields.push(row)
}
/// Splinters of light thrown off its skin, one hard front along the ground.
pub fn burst(s: &mut Storm, n: &Mark, a: f32) {
    let c = [n.path[0], s.floor(n.path[0], n.path[2]), n.path[2]];
    s.glow(n.p, 10., BLUE, 1.6 * fade(a, 0.3));
    s.ring(c, n.size * (0.9 + a * 0.9), BLUE, n.seed, a / 0.5);
    for i in 0..90 {
        let u = dice(i + n.seed, 61);
        let (d, e) = (i as f32 * 2.4).sin_cos();
        let r = n.size * (1. + a * (0.25 + 0.5 * dice(i, 62)));
        let flat = (1. - u * u).sqrt() * r;
        let h = (u * r - 3.2 * a * a).max(0.05);
        let on = 1.3 * fade(a, 0.8 + 0.6 * dice(i, 64));
        s.glow(add(c, [e * flat, h, d * flat]), 0.35 + 0.4 * dice(i, 63), BLUE, on)
    }
}
