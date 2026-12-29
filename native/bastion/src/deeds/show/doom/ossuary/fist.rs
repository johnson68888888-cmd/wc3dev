//! Fingers close around a target before the bone emperor claps.
use super::*;
use crate::deeds::show::forms::{Life, Stamp};

pub fn caged(s: &mut Storm, o: &Mark, now: f32) {
    let broke = o.cut.map(|t| now - t);
    let a = o.cut.unwrap_or(now);
    let [x, _, z] = o.p;
    let way = Mark { p: [o.path[0], 0., o.path[1]], size: 0.32, path: vec![x, z], ..*o };
    matriarch::ridge(s, &way, now);
    for (i, root) in ROOTS.iter().enumerate() {
        claw(s, o, i as i32, *root, a, broke)
    }
    if broke.is_some() {
        return;
    }
    clench(s, o, a - cage::SHUTS);
    cage_fire(s, o, a);
    s.joints(o, 4., a - cage::LASTS, 22, 17., 1.7)
}
/// Finger `i` of the fist, `a` seconds into the move, which was broken off `broke` seconds ago if it was.
fn claw(s: &mut Storm, o: &Mark, i: i32, root: f32, a: f32, broke: Option<f32>) {
    let now = a + broke.unwrap_or(0.);
    let tall = 13.;
    let shut = sat((a - cage::SHUTS + 0.13) / 0.13).powi(3);
    let strain = if a < cage::LASTS { shut * 0.02 * (now * 63.).sin() } else { 0. };
    let j = o.seed + i * 11;
    let turn = o.yaw + TAU * 0.5 + root;
    let (dx, dz) = turned(turn, 1.);
    let (x, z) = (o.p[0] + dx * (o.size + 0.9), o.p[2] + dz * (o.size + 0.9));
    let late = 0.16 + 0.07 * i as f32;
    let up = 1. - (-(a - late).max(0.) * 9.).exp();
    let curl: Curl = std::array::from_fn(|k| OPEN[k] + (SHUT[k] - OPEN[k]) * shut + strain);
    let loose = broke.unwrap_or(a - cage::LASTS - i as f32 * 0.015);
    if a > late && loose < 2.6 {
        let foot = [x, s.floor(x, z) - tall * (1.05 - 0.93 * up), z];
        s.finger(foot, [0., 1., 0.], [-dx, 0., -dz], tall / FINGER, curl, loose)
    }
    let b = now - late;
    for k in [-1., 1.] {
        s.crust_cold(Stamp([x + dz * k, z - dx * k], 2.1, TAU * 0.25 - turn), Life(b, 1.6), j + k as i32)
    }
    s.hurl([x, z], 0.4, b, Fragments { n: 4, speed: 10., size: 1.1 }, j);
    s.dust_wall([x, z], [0.5, 2.6], b, 5, 0.7, j)
}
fn clench(s: &mut Storm, o: &Mark, b: f32) {
    if b <= 0. || b > 1.8 {
        return;
    }
    let [x, y, z] = o.p;
    s.joints(o, 3., b, 12, 10., 1.2);
    s.dust_wall([x, z], [4., 5.], b, 20, 0.9, o.seed);
    s.plates([x, z], 2.6, b, 12, 1.7, o.seed + 60);
    for i in 0..6 {
        let (dx, dz) = turned(i as f32 / 6. * TAU, 1.4 + 1.6 * spent(b * 5.));
        let p = [x + dx, y + 2.5 + 3. * spent(b * 4.) * dice(i, 1), z + dz];
        s.clod(p, 1.2 + b * 2.4, i, 0.04 + b * 0.6, BONE)
    }
}
/// Light wells up inside the fist, shines between its fingers, and bursts it.
fn cage_fire(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    if a > 0.3 && a < cage::LASTS {
        let u = ((a - 0.3) / (cage::LASTS - 0.3)).min(1.);
        let pant = if a > cage::SHUTS { 0.8 + 0.2 * (a * 38.).sin() } else { 1. };
        s.glow([x, y + 3.4, z], 3. + 5. * u, SOUL, (0.25 + 1.8 * u * u) * pant);
        for i in 0..9 {
            let f = i as f32;
            let (dx, dz) = turned(f / 9. * TAU + a * (1. + 5. * u), (o.size - 0.8) * (1. - 0.7 * u));
            let long = (1.6 + 5. * u) * (0.8 + 0.2 * (a * 21. + f).sin());
            s.jet([x + dx, y, z + dz], [0., 1., 0.], [long, 1.4 + u], SOUL, o.seed + i, 0.15)
        }
    }
    let b = a - cage::LASTS;
    if b > 0. {
        s.pyre([x, z], b, o.seed, sheet(1.8, 1.8, 12., 4., 0.12, 0.55), 0.);
        s.pyre([x, z], b - 0.04, o.seed + 1, sheet(3.6, 3.6, 5.6, 3.4, 0.08, 0.5), 0.);
        s.cinders([x, z], b, 34, 18., 1.25, o.seed + 200)
    }
}
/// The clap: a blade of bone dust up and down from between his palms, a wall of it down the field, and the tolls.
pub fn knelled(s: &mut Storm, o: &Mark, a: f32) {
    let at = ahead(o, knell::AHEAD, 0.);
    let (fx, fz) = turned(o.yaw, 1.);
    if a <= 1.6 {
        let run = spent(a * 6.);
        for i in 0..74 {
            let j = o.seed + i * 3;
            let v = (i as f32 + 0.5) / 74. * 2. - 1.;
            let out = 8.5 * (dice(j, 1) - 0.42) * run;
            let w = (dice(j, 2) - 0.5) * (0.4 + 2.2 * a);
            let y = 5.4 + v * (2. + 4.6 * run) - 1.6 * a;
            if y > 0.2 {
                let p = [at[0] + fx * out + fz * w, o.p[1] + y, at[1] + fz * out - fx * w];
                s.clod(p, 1.2 + a * 2.4, j, 0.13 + a * 0.52, BONE)
            }
        }
    }
    knell_fire(s, o, at, a);
    for i in 0..40 {
        let j = o.seed + 500 + i * 3;
        let side = if i % 2 > 0 { 1. } else { -1. };
        let b = a - 0.012 * (i >> 1) as f32;
        if b <= 0. || b > 1.9 {
            continue;
        }
        let far = clap::FROM + (clap::TO - clap::FROM) * (i >> 1) as f32 / 20.;
        let [x, z] = ahead(o, far, side * (0.4 + (clap::HALF + 1.6) * spent(b * 6.)));
        let tint = if i % 3 > 0 { BONE } else { CLOD };
        s.clod([x, s.floor(x, z) + 0.6 + b * 1.2, z], 1.7 + b * 2.4, j, 0.13 + b * 0.43, tint);
        if i % 4 < 2 {
            s.crust_cold(Stamp([x, z], 1.4 + dice(j, 1), (-fx * side).atan2(fz * side)), Life(b, 0.7), j)
        }
    }
    s.joints(&o.at([at[0], o.p[1], at[1]]), 5., a, 14, 13., 1.1);
    s.hurl([at[0], at[1]], 1., a, Fragments { n: 12, speed: 11., size: 1.2 }, o.seed)
}
/// Out from between his palms the toll goes over the field: fire on its crest, the ground lifted under it.
fn knell_fire(s: &mut Storm, o: &Mark, at: [f32; 2], a: f32) {
    let long = |w: Curtain| Curtain { yaw: o.yaw, ..w };
    s.pyre(at, a, o.seed + 30, long(sheet(0.4, 3.6, 13., 0.7, 0.06, 0.5)), 0.);
    s.pyre(at, a, o.seed + 31, long(sheet(1.2, 5., 7., 1.4, 0.05, 0.4)), 0.);
    if a < 0.4 {
        s.glow([at[0], s.floor(at[0], at[1]) + 5.2, at[1]], 7., SOUL, 2. * (1. - a / 0.4))
    }
    s.cinders(at, a, 24, 15., 1., o.seed + 700);
    if o.cut.is_some() {
        return;
    }
    for (k, wait) in knell::TOLLS.into_iter().enumerate() {
        let b = a - wait;
        if b <= 0. || b > 1.3 {
            continue;
        }
        let far = 1.5 + (knell::R - 1.5) * (b / knell::OVER).min(1.);
        let w = sheet(far, far, 4.6 - 1.5 * k as f32, 1.2, knell::OVER * 0.7, 0.35);
        s.pyre(at, b, o.seed + k as i32, w, 0.);
        for i in 0..26 {
            let j = o.seed + 900 + k as i32 * 50 + i;
            let ring = if i % 2 > 0 { 0.5 } else { 0.95 };
            let turn = (i as f32 + k as f32 * 0.5) / 26. * TAU;
            let (dx, dz) = turned(turn, 1.);
            let (x, z) = (at[0] + dx * knell::R * ring, at[1] + dz * knell::R * ring);
            let c = b - knell::OVER * ring;
            s.crust_cold(Stamp([x, z], 1.3 + dice(j, 1), dz.atan2(dx)), Life(c, 0.35), j);
            if c > 0. && c < 1. && k == 0 {
                s.clod([x, s.floor(x, z) + 0.6 + c, z], 1.3 + c * 2., j, 0.08 + c * 0.8, BONE)
            }
        }
    }
}
