//! Where the second form himself strikes: the kick off the ground, the crater he makes, the night he opens over a field
//! and the sun he drives into it.
use super::super::Curtain;
use super::*;
use crate::deeds::show::forms::{Life, Spray, Stamp};
use crate::deeds::sky::End;

/// Place `i` of `many` round the middle, `r` metres out: x, z and the way outwards.
pub fn round(n: &Mark, seed: i32, i: i32, many: i32, r: f32) -> (f32, f32, f32) {
    let turn = (i as f32 + 0.6 * dice(seed + i, 31)) / many as f32 * TAU;
    (n.p[0] + turn.cos() * r, n.p[2] + turn.sin() * r, turn)
}
/// The kick that takes him out of the picture.
pub fn launch(s: &mut Storm, n: &Mark, a: f32) {
    s.ring(n.p, 2. + n.size * 1.3 * out3(a * 7.), STARLIGHT, n.seed, a / 0.4);
    if a < 0.5 {
        // The air he tore on his way up closes behind him in threads.
        for i in 0..5 {
            let j = n.seed + i;
            let f = [(dice(j, 71) - 0.5) * 2.6, 0., (dice(j, 72) - 0.5) * 2.6];
            let top = add(add(n.p, mul(f, 0.4)), [0., (30. + 30. * dice(j, 73)) * way(a, 0., 0.12), 0.]);
            let ink = if i % 2 == 0 { STARLIGHT } else { BLUE };
            s.beam(add(n.p, f), top, (0.5 + 0.6 * dice(j, 74)) * fade(a, 0.5), ink, j as f32, a / 0.5)
        }
    }
    for i in 0..12 {
        // Dust drawn up after him.
        let j = n.seed + 60 + i;
        let up = 9. * dice(j, 75) * out3(a * 5.);
        let (d, c) = (i as f32 * 2.4 + up * 0.5).sin_cos();
        let r = 0.5 + 0.9 * dice(j, 76) + a;
        s.dust(add(n.p, [c * r, 0.4 + up, d * r]), 1.2 + a * 1.6 + up * 0.12, j, 0.15 + a * 0.6)
    }
    for i in 0..7 {
        let (x, z, turn) = round(n, n.seed, i, 7, 2.6);
        s.crust(Stamp([x, z], 1.9, turn), Life(a, 0.1), n.seed + i)
    }
    for i in 0..14 {
        let (x, z, _) = round(n, n.seed, i, 14, 1.5 + 5. * out3(a * 4.));
        s.dust([x, n.p[1] + 0.6 + a * 1.2, z], 1.6 + a * 2.4, n.seed + i, 0.1 + a * 0.75)
    }
}
/// Rings of crust thrown up one after another, each higher than a man. Those behind topple first.
fn waves(s: &mut Storm, n: &Mark, a: f32, rings: i32, reach: f32, gap: f32) {
    for k in 0..rings {
        let f = k as f32;
        let r = reach * (f + 0.8) / rings as f32;
        let many = (5. + r * 1.35).round() as i32;
        for i in 0..many {
            let j = n.seed + i * 3 + k * 41;
            if dice(j, 6) < 0.25 {
                continue;
            }
            let (x, z, turn) = round(n, n.seed, i, many, r * (0.84 + 0.32 * dice(j, 2)));
            let b = a - f * gap - 0.03 * dice(j, 3);
            let size = (2.5 + 0.35 * f) * (0.45 + 0.95 * dice(j, 4).powf(1.5));
            s.crust(Stamp([x, z], size, turn + 1.1 * (dice(j, 7) - 0.5)), Life(b, 0.18 + 0.25 * dice(j, 5)), j);
            if i % 2 == 0 && b > 0. {
                s.dust([x, n.p[1] + 0.7 + b * 1.3, z], 2. + b * 2.6, j, 0.1 + b * 0.6)
            }
        }
    }
}
/// Star dust that comes down slowly after the great blows.
fn embers(s: &mut Storm, n: &Mark, a: f32, r: f32, many: i32) {
    for i in 0..many {
        let j = n.seed + i;
        let life = 2.4 + 2.6 * dice(j, 21);
        if a > life {
            continue;
        }
        let far = r * 1.1 * dice(j, 22).sqrt() * out3(a * 4.);
        let f = i as f32;
        let (d, c) = (f * 2.4 + 0.3 * (a + f).sin()).sin_cos();
        let (x, z) = (n.p[0] + c * far, n.p[2] + d * far);
        let up = (4. + 10. * dice(j, 23)) * out3(a * 5.) - 0.7 * a * a * (1. + dice(i, 24));
        let beat = 0.65 + 0.35 * (s.time * 11. + f * 3.).sin();
        let ink = if i % 3 > 0 { SOLAR } else { STARLIGHT };
        s.glow([x, s.floor(x, z) + up.max(0.1), z], 0.4 + 0.3 * dice(i, 25), ink, 1.5 * beat * fade(a, life))
    }
}
/// What he leaves where he fell: the ground in rings, and a bowl of glass that takes its time to cool.
pub fn crater(s: &mut Storm, n: &Mark, a: f32) {
    let [x, y, z] = n.p;
    let gone = way(a, 0.02, 0.42);
    s.sun = Sun { p: [x, y + 0.6, z], r: 1.5 + n.size * 0.72 * out3(a * 9.), heat: 1.1, gone, ..Sun::default() };
    s.glow([x, y + 1.5, z], n.size * 1.2, SOLAR, 1.8 * fade(a, 0.22));
    let bowl = [1. - way(a, 4.6, 6.), 0., 0.];
    s.lay(Sheet::Glass, x, z, n.size * 0.82 * out3(a * 12.), (-a * 0.75).exp(), bowl);
    waves(s, n, a, 4, n.size * 1.05, 0.075);
    s.ring(n.p, 2. + n.size * 1.4 * out3(a * 6.), GREY, n.seed, a / 0.36);
    Debris { rocks: 30, size: 0.6, speed: 12., heat: 0.7 }.scatter(s, [x, z], a, n.seed, (40, 15.));
    embers(s, n, a, n.size, 24)
}
/// The night falls and everything loose stands still. Star after star goes out and into the sun in his hand.
pub fn night(s: &mut Storm, n: &Mark, a: f32, e: &End) {
    let t = a + e.night;
    if t > e.burst {
        return;
    }
    let spread = out3(a * 4.2);
    let drunk = super::super::glide((t - 1.8) / 2.5);
    // The sun puts it out where it lands.
    let dark = 0.96 * (1. - way(t, e.land, e.land + 0.35));
    let mood = [1.25 * (1. - 0.92 * drunk), 0.4 + drunk * 2.2, 0.08 - 0.05 * way(t, e.cast, e.land)];
    s.lay(Sheet::Night, n.p[0], n.p[2], e.r * spread, dark, mood);
    if a < 0.5 {
        s.ring(n.p, e.r * spread * 1.05, BLUE, n.seed, a / 0.5)
    }
    let stop = t - e.still;
    if stop > 0. && stop < 0.5 {
        s.ring(n.p, e.r * out3(stop * 9.), STARLIGHT, n.seed + 1, stop / 0.5)
    }
    floating_plates(s, n, a, t, e);
    // Stones climb until time stops, and hang there until it goes on.
    let climb = super::super::glide((t.min(e.still) - e.night - 0.15) / (e.still - e.night - 0.15));
    for i in 0..if climb > 0. { 64 } else { 0 } {
        let j = n.seed + i;
        let f = i as f32;
        let r = e.r * (0.25 + 0.72 * dice(j, 2).sqrt());
        let (x, z) = (n.p[0] + (f * 2.4).cos() * r, n.p[2] + (f * 2.4).sin() * r);
        let big = 0.14 + 0.4 * dice(j, 4).powi(2);
        let p = [x, s.floor(x, z) + 0.2 + climb * (1. + 6.5 * dice(j, 3)), z];
        s.from(x, z, j);
        s.rubble(Relic::Rock, p, [big, big * 0.8, big * 1.1], [climb * 5. + f, climb * 3. + f, climb * 2. + f], 0.1)
    }
}
/// The sun is in the ground: the crust round it stands up and is pushed outwards, light under every edge.
pub fn sunk(s: &mut Storm, n: &Mark, a: f32) {
    let u = way(a, 0., 0.4);
    for i in 0..26 {
        let j = n.seed + i;
        let turn = i as f32 * 0.2417 + 0.2 * dice(j, 1);
        let r = n.size * (0.9 + 0.25 * dice(j, 2) + 0.5 * u);
        let (d, c) = turn.sin_cos();
        let (x, z) = (n.p[0] + c * r, n.p[2] + d * r);
        s.crust(Stamp([x, z], 1.8 + 2.4 * dice(j, 3), turn), Life(a, 0.45), j);
        s.dust([x, n.p[1] + 1. + a * 3., z], 2.6 + 4. * a, j, 0.05 + a * 0.6);
        if i % 2 == 1 && u < 1. {
            s.jet([x, n.p[1], z], [c * 0.5, 1., d * 0.5], [3. + 7. * u, 1.6], SOLAR, j, 0.2)
        }
    }
    s.throw_rock([n.p[0], n.p[2]], a, Spray(20, 13., 0.6, n.seed), 0.8)
}
/// The ground itself goes up: slabs of it end over end, and melt in walls that tear and rain back.
fn splash(s: &mut Storm, n: &Mark, a: f32) {
    let [cx, _, cz] = n.p;
    for i in 0..30 {
        let j = n.seed + i;
        let up = 18. + 19. * dice(j, 52);
        let far = 3. + (5. + 11. * dice(j, 53)) * a;
        let (d, c) = (i as f32 * 2.4 + dice(j, 51)).sin_cos();
        let (x, z) = (cx + c * far, cz + d * far);
        let h = up * a - 23. * a * a;
        if h < -1. {
            continue;
        }
        let p = [x, s.floor(x, z) + h, z];
        let (sn, cs) = (a * (3. + 5. * dice(j, 54)) + i as f32).sin_cos();
        let size = 1.4 + 2.8 * dice(j, 55).powi(2);
        s.from(cx + c * 3., cz + d * 3., j);
        s.pose(Relic::Slab, p, [-c * sn, cs, -d * sn], [c * cs, sn, d * cs], size, 1.4 * fade(a, 1.));
        if i % 2 == 1 && a < 1. {
            s.dust(p, 1.6 + 2. * a, j, 0.25 + 0.6 * a)
        }
    }
    let r = 4. + 9. * out3(a * 4.);
    for (k, high, out, late, rise, hang, fall, seed) in [
        (r, 9.5, 4.6, 0., 0.17, 0.3, 0.6, 3.),
        (r * 0.55, 13., 3., 0.04, 0.2, 0.34, 0.62, 8.),
        (1.6, 17., 2.4, 0.02, 0.22, 0.3, 0.6, 5.),
    ] {
        let c = Curtain { x: cx, z: cz, yaw: 0., rx: k, rz: k, high, out, age: a - late, rise, hang, fall, seed };
        s.wall(Melt::Star, c, 0.)
    }
    s.gobs(cx, cz, a, 60, 13., n.seed);
    for i in 0..6 {
        let (d, c) = (i as f32 * std::f32::consts::FRAC_PI_3).sin_cos();
        s.gobs(cx + c * 9., cz + d * 9., a, 14, 7., n.seed + i)
    }
}
/// All of it comes back: a wall of light, the ground in waves before it, and glass where the night lay.
pub fn supernova(s: &mut Storm, n: &Mark, a: f32, e: &End) {
    let [x, y, z] = n.p;
    let r = 5. + (n.size * 0.66 - 5.) * out3(a * 9.);
    s.sun = Sun { p: [x, y + 2., z], r, heat: 1.3, gone: way(a, 0.02, 0.3), ..Sun::default() };
    s.glow([x, y + 5., z], n.size * 1.9, SOLAR, 2. * fade(a, 0.3));
    let on = way(a, 0., 0.08) * (1. - way(a, 4.8, 6.));
    s.lay(Sheet::Glass, x, z, e.r * 1.04, (-a * 0.5).exp(), [on, 0., 0.]);
    splash(s, n, a);
    waves(s, n, a, 3, n.size * 1.05, 0.11);
    s.ring(n.p, 2. + n.size * 1.45 * out3(a * 4.5), GREY, n.seed, a / 0.6);
    for i in 0..30 {
        let far = n.size * (0.25 + 1.05 * out3(a * 3.4));
        let (d, c) = (i as f32 * 0.2094).sin_cos();
        s.dust([x + c * far, y + 1. + a * 1.6, z + d * far], 3. + a * 3.4, n.seed + i, 0.06 + a * 0.45)
    }
    Debris { rocks: 40, size: 0.65, speed: 16., heat: 0.9 }.scatter(s, [x, z], a, n.seed, (50, 18.));
    embers(s, n, a, n.size, 54)
}
/// Four wings alight: the ground passes the blow on, a second wall of melt rolling out from the rim.
pub fn aftershock(s: &mut Storm, n: &Mark, a: f32) {
    let r = n.size * (0.55 + 0.45 * out3(a * 2.6));
    let ring = Curtain { x: n.p[0], z: n.p[2], rise: 0.12, hang: 0.16, fall: 0.5, ..Curtain::default() };
    s.wall(Melt::Star, Curtain { rx: r, rz: r, high: 5., out: 4.2, age: a, seed: 11., ..ring }, 0.);
    let low = Curtain { rx: r * 0.86, rz: r * 0.86, high: 3.2, out: 2.6, age: a - 0.07, seed: 14., ..ring };
    s.wall(Melt::Star, low, 0.);
    waves(s, n, a, 1, n.size, 0.08);
    for i in 0..20 {
        let p = n.round(s, i as f32 * 0.3142, r, 1. + a);
        s.dust(p, 2.6 + a * 3., n.seed + i, 0.08 + a * 0.5)
    }
}
fn floating_plates(s: &mut Storm, n: &Mark, a: f32, t: f32, e: &End) {
    // The rim breaks loose plate by plate: whole pieces of the land come up out of it and hang over the night.
    for i in 0..18 {
        let j = n.seed + 300 + i;
        let share = 0.3 + 0.68 * dice(j, 2).sqrt();
        let b = a - 0.1 - 0.55 * share;
        if b <= 0. {
            continue;
        }
        let turn = i as f32 * 2.4 + 0.5 * dice(j, 1);
        let (x, z) = (n.p[0] + turn.cos() * e.r * share, n.p[2] + turn.sin() * e.r * share);
        // Up with a jerk, slower and slower, still when time is; pulled down by the sun at last.
        let up = (0.7 + 3.6 * dice(j, 3)) * out3(b * 1.1) + 0.12 * (s.time * 0.8 + i as f32).sin();
        let gone = way(t, e.land, e.land + 0.5);
        let size = (1.2 + 2.2 * dice(j, 4).powi(2)) * (1. - gone);
        let lean = 0.1 + 0.55 * dice(j, 5) * out3(b * 0.7);
        let tilt = unit([lean * (turn * 3.).cos(), 1., lean * (turn * 3.).sin()]);
        let side = unit(cross(cross(tilt, [turn.cos(), 0.1, turn.sin()]), tilt));
        let p = [x, s.floor(x, z) + up - 0.3 * size, z];
        s.from(x, z, j);
        s.pose(Relic::Block, p, tilt, side, size, 0.);
        if b < 0.9 {
            s.dust([x, p[1] - 0.4, z], size * (0.7 + b), j, 0.15 + 0.8 * b)
        }
    }
}
