//! The well pulls the cards in and throws them back out.
use super::*;
use crate::deeds::show::forms::{Life, Spray, Stamp};

/// Six pages rise at the rim and shut over whoever was dragged in, just as it falls in; then they burst.
fn pages(s: &mut Storm, n: &Mark, a: f32, burst: bool) {
    let shut = if burst { 1. } else { way(a, 0.26, 0.43).powf(2.2) };
    let gone = if burst { eased(a, 0., 0.42) } else { 1. - eased(a, 0.08, 0.26) };
    let [flung, bent] = if burst { [1.1 * eased(a, 0., 0.4), 0.8 * eased(a, 0., 0.3)] } else { [0.; 2] };
    for k in 0..well::CARDS {
        let turn = n.yaw + k as f32 / well::CARDS as f32 * TAU;
        s.folio(Folio {
            x: n.p[0] + turn.sin() * well::BLAST,
            z: n.p[2] + turn.cos() * well::BLAST,
            yaw: turn + PI / 2.,
            side: 1.,
            turn: 0.5 + (PI - 0.62) * shut - flung,
            bend: 1.2 * (PI * shut).sin() + bent,
            wide: well::BLAST * 0.9,
            long: well::BLAST * 0.98,
            sheet: codex::WRITTEN,
            heat: 0.4,
            gone,
            lift: 0.05 * (k % 3) as f32,
        })
    }
}
/// It draws in all round it.
pub fn well(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.62 {
        return;
    }
    // Six great cards round the rim, a chain from each to the heart; at the last they are dragged in themselves.
    let heart = add(n.p, [0., 1.6, 0.]);
    let down = 1. - (1. - way(a, 0., 0.13)).powi(3);
    let taken = way(a, 0.22, 0.42).powi(2);
    for k in 0..if taken < 1. { well::CARDS } else { 0 } {
        let turn = n.yaw + (k as f32 + 0.5) / well::CARDS as f32 * TAU + a * 0.35;
        let rim = well::R * 0.84;
        let (x, z) = (n.p[0] + turn.sin() * rim, n.p[2] + turn.cos() * rim);
        let p = part([x, s.floor(x, z) + 2.5 + 6. * (1. - down), z], heart, taken);
        let own = [art::LOCK, 0.5 + 1.8 * eased(a, 0.1, 0.4), taken * 0.5, k as f32];
        s.deal(p, [turn + PI + taken * 7., 0.12 * down, 0.], 4.4 * down * (1. - 0.75 * taken), own);
        let out = 1. - (1. - way(a, 0.07, 0.2)).powi(2);
        if out > 0. {
            snare::chain(s, p, heart, out, 0.25 + 0.5 * eased(a, 0.2, 0.5))
        }
    }
    pages(s, n, a, false);
    // Breakers from the rim to the heart, each lower and faster than it seems it should be.
    for k in 0..3 {
        let f = k as f32;
        let b = a - f * 0.1;
        let r = 1.4 + (well::R - 3.4) * (1. - way(b, 0., 0.33).powf(1.4));
        let c = wave(n.p, 0., [r; 2], [3.4 + 0.4 * f, -(r * 0.6).min(2.2)], b, [0.1, 0.14, 0.18], n.seed + k * 3);
        s.breaker(Piece::Fire, c, 0.)
    }
    // Shut: what is under the pages shines out between them.
    let seam = eased(a, 0.42, 0.54);
    if seam > 0. {
        for k in 0..well::CARDS {
            let turn = n.yaw + (k as f32 + 0.5) / well::CARDS as f32 * TAU;
            let to = [n.p[0] + turn.sin() * well::BLAST, n.p[2] + turn.cos() * well::BLAST];
            s.crack([n.p[0], n.p[2]], to, 1.1 * seam, SUN, seam, n.seed + k as i32)
        }
        s.glow(add(n.p, [0., 0.8, 0.]), 5. * seam, SUN, 0.7 * seam)
    }
    let on = eased(a, 0., 0.15);
    let r = 1.35 * on * (1. + 0.05 * (a * 50.).sin()) * (1. - 0.6 * eased(a, 0.5, 0.6));
    s.black_sun(add(n.p, [0., 1.5, 0.]), r, a, 1.1 * on, 0., 1.);
    for k in 0..12 {
        let u = (a * 2.2 + dice(k + n.seed, 471)).fract();
        let turn = dice(k + n.seed, 472) * TAU + u * 2.;
        let p = round(n.p, turn, n.size * (1. - u), 0.2 + u);
        s.from(n.p[0] + k as f32 * 0.07, n.p[2], k);
        s.rubble(Relic::Rock, p, [0.24, 0.2, 0.3], [turn, a * 9., 0.], 0.4)
    }
}
/// Out again in two rollers, and a tide of frost before them that stiffens where it stops.
pub fn collapse(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2.4 {
        return;
    }
    jar(s, n.p, a, 0.35);
    let ran = |b: f32| 1. - (-3.4 * b.max(0.)).exp();
    let life = [0.15, 0.22, 0.5];
    let far = 3.4 + 4.6 * ran(a - 0.14);
    let cold = 5.6 + 4.2 * ran(a - 0.24);
    s.breaker(Piece::Fire, wave(n.p, 0., [1.2 + 4.4 * ran(a); 2], [6.4, 2.8], a, life, n.seed), 0.);
    s.breaker(Piece::Fire, wave(n.p, 0., [far; 2], [4.4, 3.], a - 0.14, life, n.seed + 3), 0.);
    // The cold runs before it. Where it has passed the ground stands up in ice, rank behind rank, each higher.
    for (k, [r, high]) in [[6f32, 1.2f32], [7.1, 1.8], [8.3, 2.7], [9.5, 3.7]].into_iter().enumerate() {
        let many = (r * 5.2 / high.sqrt()) as i32;
        let comes = 0.24 - (1. - (r - 5.6) / 4.2f32).ln() / 3.4;
        for i in 0..many {
            let j = n.seed + 600 + k as i32 * 97 + i;
            let turn = (i as f32 + 0.8 * dice(j, 1361)) / many as f32 * TAU;
            let p = round(n.p, turn, r + 0.9 * (dice(j, 1362) - 0.5), 0.);
            let falls = 1.05 + 0.3 * dice(j, 1364) - 0.1 * k as f32;
            let size = high * (0.6 + 0.65 * dice(j, 1363));
            let foot = [p[0], s.floor(p[0], p[2]), p[2]];
            let out = less(p, n.p);
            tusk(s, foot, [out[0] / r, out[2] / r], size, a - comes, falls, j)
        }
    }
    let b = a - 0.24;
    for k in 0..if (0. ..1.2).contains(&b) { 26 } else { 0 } {
        // Its breath hangs along the front.
        let p = round(n.p, k as f32 / 26. * TAU, cold + 0.8 * dice(k, 1365), 0.5 + 0.5 * b);
        s.puff(p, 1.6 + 1.6 * b, n.seed + k, 0.08 + b * 0.75, RIME_DUST)
    }
    let (x, z) = (n.p[0], n.p[2]);
    sparks(s, |u| [x + (u * TAU).cos() * far, z + (u * TAU).sin() * far], 40, a - 0.1, n.seed);
    s.drops(x, z, a, 44, 8., n.seed);
    for k in 0..22 {
        let j = k + n.seed;
        let turn = (k as f32 + 0.6 * dice(j, 1321)) / 22. * TAU;
        let p = round(n.p, turn, 5.2 + 1.6 * dice(j, 1322), 0.);
        s.crust(Stamp([p[0], p[2]], 1.1 + 1.3 * dice(j, 1323), turn), Life(a - 0.06, 0.2), j)
    }
    pages(s, n, a, true);
    s.glow(add(n.p, [0., 1.4, 0.]), 7., SUN, 1.2 * flash(a, 0.16));
    s.ring(n.p, n.size, SUN, n.seed, a / 0.4);
    if a < 0.05 {
        s.scorch([x, z], n.size * 0.6, [0., 0.8, 0.5], 0.5)
    }
    starburst(s, add(n.p, [0., 1.2, 0.]), Spray(44, 16., 0.6, n.seed), SUN, Life(a, 0.9), 9.);
    dust_wave(s, n.p, n.size * 1.2, 12, a, n.seed, 1.1)
}
