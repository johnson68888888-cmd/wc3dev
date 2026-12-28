//! The empress's lesser moves: cards or pages that open where her disc has passed, fire that parts before it and claps
//! shut behind it, and the well that drags in cards, chains and pages, falls in upon itself and breaks out again.
use super::super::super::arcane::{disc, well};
use super::kit::*;
use super::*;
use std::f32::consts::PI;

/// Cracks with coals in them.
pub const COAL: Hue = [0.72, 0.06, 0.03];
pub fn wave(p: P3, yaw: f32, [rx, rz]: [f32; 2], [high, out]: [f32; 2], age: f32, life: P3, seed: i32) -> Curtain {
    let [rise, hang, fall] = life;
    Curtain { x: p[0], z: p[2], yaw, rx, rz, high, out, age, rise, hang, fall, seed: seed as f32 }
}
/// Sparks that leave a wall of fire and are carried up and off, `at(u)` being its foot at 0..1.
pub fn sparks(s: &mut Storm, at: impl Fn(f32) -> [f32; 2], n: i32, a: f32, seed: i32) {
    if a <= 0. || a > 1.5 {
        return;
    }
    for k in 0..n {
        let [d1, d2, d3] = [1351, 1352, 1353].map(|j| dice(k + seed, j));
        let (b, life) = (a - 0.35 * d1, 0.5 + 0.6 * d2);
        if b <= 0. || b > life {
            continue;
        }
        let [x, z] = at((k as f32 + d3) / n as f32);
        let rise = 1.2 + (4. + 4. * d2) * (1. - (-2.2 * b).exp());
        let f = k as f32;
        let p = [x + (b * 6. + f).sin() * 0.5, s.floor(x, z) + rise, z + (b * 5. + f).cos() * 0.5];
        s.glint(p, 0.45 + 0.35 * d3, FIRE, 1.6 * (1. - b / life))
    }
}
/// When the disc passes `f` metres along its line, going out and coming home.
fn passes(n: &Mark, f: f32) -> [f32; 2] {
    let u = f / n.size;
    [u * disc::TURN, disc::HOME - u * (disc::HOME - disc::TURN)]
}
/// What the disc parts as it flies out, in frost or in fire; as it comes home the fire claps shut behind it.
fn tides(s: &mut Storm, n: &Mark, a: f32, frost: bool) {
    use disc::*;
    let mid = n.ahead(s, FAR / 2. + 0.5, 0., 0.);
    let half = FAR / 2.;
    let hang = if frost { 0.42 } else { 0.16 };
    let apart = 0.4 + HALF * (1. - (-3.4 * a).exp());
    let kind = if frost { Piece::Frost } else { Piece::Fire };
    s.breaker(kind, wave(mid, n.yaw, [apart, half], [3.4, 2.2], a, [0.1, hang, 0.4], n.seed), TURN);
    let b = a - TURN;
    let shut = way(b, 0.05, 0.75).powf(0.8);
    let near = 0.35 + (REAP - 0.6) * (1. - shut);
    let back = wave(mid, n.yaw + PI, [near, half], [4.2, -1.4], b, [0.12, 0.14, 0.36], n.seed + 4);
    s.breaker(Piece::Fire, back, HOME - TURN);
    // Beads off the crest where the two sides meet.
    for k in 0..5 {
        let f = (k as f32 + 0.5) / 5. * FAR;
        let p = n.ahead(s, f, 0., 0.);
        s.drops(p[0], p[2], b - (1. - f / FAR) * (HOME - TURN) - 0.1, 8, 3.6, n.seed + k)
    }
    let foot = |u: f32| {
        let p = plain(n, u * FAR, (dice((u * 99.) as i32, 1355) - 0.5) * 3.);
        [p[0], p[1]]
    };
    sparks(s, foot, 36, b, n.seed)
}
/// `ahead` without its height.
fn plain(n: &Mark, f: f32, r: f32) -> [f32; 2] {
    let (sn, cs) = n.yaw.sin_cos();
    [n.p[0] + sn * f - cs * r, n.p[2] + cs * f + sn * r]
}
/// Cards stand up in two rows as the disc goes out; on its way home each pair is cut open, right across the line.
pub fn suncards(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.9 {
        return;
    }
    tides(s, n, a, false);
    for k in 0..5 {
        let f = (k as f32 + 0.8) / 5. * n.size;
        let [out, home] = passes(n, f);
        let up = 1. - (1. - way(a, out, out + 0.12)).powi(3);
        if up <= 0. {
            continue;
        }
        let gone = way(a, home, home + 0.34);
        for side in [-1., 1.] {
            let p = n.ahead(s, f, side * disc::REAP * 0.72, 1.65 * up);
            let heat = 0.5 + 1.6 * flash(a - out, 0.25) + 1.8 * flash(a - home, 0.2);
            if gone < 1. {
                let turned = [n.yaw + side * (0.5 + 5. * (1. - up)), 0., 0.];
                s.deal(p, turned, 3. * up, [(k % 3) as f32, heat, gone, k as f32])
            }
        }
        let b = a - home;
        if !(0. ..=0.4).contains(&b) {
            continue;
        }
        let mid = n.ahead(s, f, 0., 1.5);
        for tip in [-1, 1] {
            let on = eased(b, 0., 0.05) * (1. - eased(b, 0.12, 0.36));
            let own = [SILVER, on, (n.seed + k * 2 + tip) as f32, b];
            s.piece_of(Piece::Cut, mid, [n.yaw, 0., tip as f32 * 0.3], [disc::REAP * 1.3; 3], own)
        }
        starburst(s, mid, 14, 13., 0.5, ARCANE, b, n.seed + k, 0.5, 6.)
    }
}
/// Pages open behind the disc and frost rolls out from under them; the fire that comes home with it takes it all.
pub fn sunice(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.9 {
        return;
    }
    let long = n.size / 3.;
    for k in 0..3 {
        let f = k as f32;
        let out = f / 3. * disc::TURN;
        let home = disc::HOME - (f + 1.) / 3. * (disc::HOME - disc::TURN);
        if a < out {
            break;
        }
        let open = way(a, out, out + 0.16).powf(2.2);
        let torn = eased(a, home, home + 0.4);
        let p = n.ahead(s, (f + 0.5) * long, 0., 0.);
        for side in [1., -1.] {
            s.folio(Folio {
                x: p[0],
                z: p[2],
                yaw: n.yaw,
                side,
                turn: 1.55 * (1. - open) + 1.25 * torn,
                bend: 0.9 * (1. - open) - 1.1 * torn,
                wide: disc::REAP + 1.,
                long: long * 0.97,
                sheet: codex::FROZEN,
                heat: 0.15 + 0.9 * flash(a - out - 0.12, 0.3) + 0.8 * flash(a - home, 0.25),
                gone: eased(a, home + 0.04, home + 0.5),
                lift: 0.04,
            })
        }
    }
    tides(s, n, a, true);
    for k in 0..6 {
        let f = (k as f32 + 0.5) / 6. * n.size;
        let [out, home] = passes(n, f);
        let p = n.ahead(s, f, 0., 0.8);
        s.rime(p[0], p[2], 4., eased(a, out, out + 0.25), eased(a, home, home + 0.7), n.seed + k);
        starburst(s, p, 6, 9., 0.5, FROST, a - home, n.seed + k, 0.5, 5.)
    }
}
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
        s.rubble(Relic::Rock, p, [0.24, 0.2, 0.3], turn, a * 9., 0., 0.4)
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
    s.breaker(Piece::Frost, wave(n.p, 0., [cold; 2], [3., 2.6], a - 0.24, [0.15, 0.85, 0.5], n.seed + 6), 0.);
    let (x, z) = (n.p[0], n.p[2]);
    sparks(s, |u| [x + (u * TAU).cos() * far, z + (u * TAU).sin() * far], 40, a - 0.1, n.seed);
    s.drops(x, z, a, 44, 8., n.seed);
    for k in 0..22 {
        let j = k + n.seed;
        let turn = (k as f32 + 0.6 * dice(j, 1321)) / 22. * TAU;
        let p = round(n.p, turn, 5.2 + 1.6 * dice(j, 1322), 0.);
        s.crust(p[0], p[2], turn, a - 0.06, 1.1 + 1.3 * dice(j, 1323), j, 0.2)
    }
    pages(s, n, a, true);
    s.glow(add(n.p, [0., 1.4, 0.]), 7., SUN, 1.2 * flash(a, 0.16));
    s.ring(n.p, n.size, SUN, n.seed, a / 0.4);
    if a < 0.05 {
        s.scorch(x, z, n.size * 0.6, 0., 0.5, 0.5, 0.8)
    }
    starburst(s, add(n.p, [0., 1.2, 0.]), 44, 16., 0.6, SUN, a, n.seed, 0.9, 9.);
    dust_wave(s, n.p, n.size * 1.2, 12, a, n.seed, 1.1)
}
