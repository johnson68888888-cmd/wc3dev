//! Cards face down: they lie and wait, stand up under a step, throw their chains and burst.
use super::debris::*;
use super::kit::*;
use super::*;
use crate::deeds::show::forms::{Life, Spray};
use std::f32::consts::{FRAC_PI_2, PI};
/// Metres a trap is long.
const LONG: f32 = 4.4;

fn lying(s: &mut Storm, n: &Mark, heat: f32, gone: f32) {
    let p = add(n.p, [0., 0.13, 0.]);
    s.deal(p, [n.yaw, FRAC_PI_2, 0.], LONG, [art::LOCK, heat, gone, n.seed as f32])
}
pub fn laid(s: &mut Storm, n: &Mark, a: f32) {
    let waits = n.stage.traps.iter().any(|p| (p.0 - n.p[0]).abs() + (p.1 - n.p[2]).abs() < 0.02);
    if a > 0.3 && !waits {
        return;
    }
    let u = eased(a, 0., 0.26);
    if u < 1. {
        let p = add(part(n.at(0), add(n.p, [0., 0.13, 0.]), u), [0., (PI * u).sin() * 2.6, 0.]);
        let turned = [n.yaw + (1. - u) * 7., FRAC_PI_2 * u, 0.];
        return s.deal(p, turned, 0.8 + (LONG - 0.8) * u, [art::LOCK, 0.8, 0., n.seed as f32]);
    }
    dust_wave(s, n.p, 2.6, 8, a - 0.26, n.seed, 0.5);
    let armed = eased(a, trap::ARM - 0.1, trap::ARM + 0.1);
    let breath = armed * 0.14 * (1. + (a * 3. + n.seed as f32).sin());
    lying(s, n, 0.12 + 0.7 * flash(a - trap::ARM, 0.4) + breath, 0.);
    for (_, [d1, d2, d3]) in particles(9, n.seed, [821, 822, 823]) {
        let v = (a * 0.35 + d1).fract();
        let (x, z) = (n.p[0] + (d2 - 0.5) * 2.6, n.p[2] + (d3 - 0.5) * 3.6);
        s.glint([x, s.floor(x, z) + 0.2 + v * 1.3, z], 0.35, ARCANE, armed * 1.2 * (PI * v).sin())
    }
}
pub fn gone(s: &mut Storm, n: &Mark, a: f32) {
    if a < 0.45 {
        lying(s, n, 0.8, way(a, 0., 0.45))
    }
    starburst(s, add(n.p, [0., 0.3, 0.]), Spray(20, 4., 0.4, n.seed), ARCANE, Life(a, 0.7), 1.)
}
/// One chain, link by link, from the lock on the card to who it holds.
pub fn chain(s: &mut Storm, from: P3, to: P3, out: f32, heat: f32) {
    let d = less(to, from);
    let n = ((dot(d, d).sqrt() * out / 0.36) as i32).min(34);
    for k in 0..=n {
        let u = k as f32 / n.max(1) as f32 * out;
        let sag = (PI * u / out.max(0.01)).sin() * (1. - out) * 1.2;
        s.link(add(add(from, mul(d, u)), [0., sag, 0.]), d, (k % 2) as f32 * FRAC_PI_2, 0.44, heat)
    }
}
pub fn sprung(s: &mut Storm, n: &Mark, a: f32) {
    let blow = trap::BLOW;
    if a > blow {
        return;
    }
    jar(s, n.p, a, 0.03);
    let up = 1. - (1. - way(a, 0., 0.16)).powi(3);
    let front = facing(s, n.yaw, n.p[0], n.p[2]);
    let lean = FRAC_PI_2 * (1. - up);
    // It stands up on its lower edge, and shakes once it is full.
    let shake = (a * 90.).sin() * 0.05 * eased(a, 0.5, 0.75);
    let off = lean.sin() * LONG * 0.1;
    let rise = 0.1 + LONG / 2. * lean.cos() + 0.35 * up;
    let mid = add(n.p, [front.sin() * off + shake, rise, front.cos() * off]);
    let heat = 0.5 + 1.4 * flash(a, 0.3) + 1.7 * eased(a, 0.45, blow);
    let turn = front - n.yaw;
    let yaw = n.yaw + turn.sin().atan2(turn.cos()) * up;
    let tall = LONG * (1. + 0.12 * eased(a, 0.6, blow));
    s.deal(mid, [yaw, lean, 0.], tall, [art::LOCK, heat, 0., n.seed as f32]);
    rubble(s, n.p, Spray(10, 5., 0.34, n.seed), a, 0.);
    dust_wave(s, n.p, 3.4, 9, a, n.seed, 0.6);
    let out = 1. - (1. - way(a, 0.13, 0.25)).powi(2);
    if out <= 0. {
        return;
    }
    for q in n.path.as_chunks::<4>().0 {
        let to =
            n.stage.bodies.get(&(q[3] as u32)).map_or([q[0], q[1], q[2]], |b| [b[0], b[1] + s.floor(b[0], b[2]), b[2]]);
        chain(s, add(mid, [0., -0.2, 0.]), to, out, 0.03 + heat * 0.1);
        if out >= 1. {
            s.glint(to, 1.6, ARCANE, 1.4 * flash(a - 0.25, 0.3))
        }
    }
}
pub fn burst(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.8 {
        return;
    }
    jar(s, n.p, a, 0.07);
    let mid = add(n.p, [0., 2.4, 0.]);
    if a < 0.4 {
        let front = facing(s, n.yaw, n.p[0], n.p[2]);
        let gone = 0.15 + way(a, 0., 0.36) * 0.85;
        s.deal(mid, [front, 0., 0.], LONG * (1.12 + a), [art::LOCK, 2.4, gone, n.seed as f32])
    }
    s.glow(mid, 7., ARCANE, 1.1 * flash(a, 0.26));
    starburst(s, mid, Spray(60, 17., 0.75, n.seed), ARCANE, Life(a, 0.9), 9.);
    starburst(s, mid, Spray(26, 12., 0.6, n.seed + 5), WHITE, Life(a, 0.7), 9.);
    for (_, [d1, d2]) in particles(14, n.seed, [831, 832]) {
        // Links of the chains, thrown about.
        let (up, t) = (4. + 4. * d1, a.min((4. + 4. * d1) / 9.));
        let q = round(n.p, d1 * TAU, (4. + 8. * d2) * t, 0.);
        let y = s.floor(q[0], q[2]) + 0.1 + (2. * (1. - a) + up * t - 9. * t * t).max(0.);
        let to = [(t * 9.).cos(), (t * 9.).sin(), d2];
        s.link([q[0], y, q[2]], to, 0., 0.5 * (1. - eased(a, 1.3, 1.8)), (1.2 - a).max(0.))
    }
    rubble(s, n.p, Spray(22, 9., 0.5, n.seed), a, 0.2);
    rends(s, n.p, n.seed, 7, n.size * 1.1, GLOOM, Life(a, 1.7));
    dust_wave(s, n.p, n.size * 1.3, 14, a, n.seed, 1.)
}
/// She and the card are in each other's place: a pack of cards runs from the one to the other.
pub fn traded(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.7 {
        return;
    }
    let [x, z] = [n.path[0], n.path[2]];
    let other = [x, s.floor(x, z), z];
    for (k, p) in [n.p, other].into_iter().enumerate() {
        for i in 0..9 {
            let f = i as f32;
            let turn = f / 9. * TAU + a * 11. + k as f32;
            let up = 0.5 + (f * 0.5 + a * 7.) % 4.4;
            let at = round(p, turn, 1.5 * (1. - 0.5 * way(a, 0.2, 0.6)), up);
            let own = [(i % 5) as f32, 0.9, way(a, 0.25, 0.65), (i + n.seed) as f32];
            s.deal(at, [-turn, 0.2, 0.3], 0.75, own)
        }
        starburst(s, add(p, [0., 2., 0.]), Spray(26, 8., 0.6, n.seed + k as i32), STAR, Life(a, 0.7), 3.)
    }
    let u = way(a, 0., 0.22);
    let up = [0., 1.6, 0.];
    streamer(s, |k| part(add(n.p, up), add(other, up), u * k), 10, 0.5, ARCANE, 1. - way(a, 0.2, 0.5), false)
}
