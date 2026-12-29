//! The archmages of law and of thunder: panes that give back what was thrown at them, seals drawn together into one
//! bolt.
use super::kit::*;
use super::*;
use crate::deeds::show::forms::{Glow, Life, Spray};

pub fn fist(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.6 {
        return;
    }
    jar(s, n.p, a, 0.035);
    s.glow(n.p, 2.6, ARCANE, 1.3 * flash(a, 0.2));
    let land = s.heights.clone();
    let (sn, cs) = n.yaw.sin_cos();
    // The air before his fist is torn into threads that twist about the blow and outrun one another.
    for (k, [d1, d2, d3]) in particles(20, n.seed, [341, 342, 343]) {
        let late = 0.09 * d3;
        let (tail, head) = (n.size * way(a, 0.05 + late, 0.42 + late), n.size * (0.35 + 0.75 * d2) * way(a, 0., 0.24));
        if head <= tail + 0.05 {
            continue;
        }
        let at = |v: f32| {
            let f = tail + (head - tail) * v;
            let (up, side) = ((k as f32 + d1) / 20. * TAU + f * (0.5 + 0.5 * d3)).sin_cos();
            let w = 0.16 + f * (0.14 + 0.3 * d1) + 0.05 * (f * 7. + d2 * 20.).sin();
            let (x, z) = (n.p[0] + sn * f - cs * side * w, n.p[2] + cs * f + sn * side * w);
            [x, (n.p[1] + up * w).max(land.floor(x, z) + 0.1), z]
        };
        let ink = if k % 4 == 0 { WHITE } else { ARCANE };
        wisp(s, at, 12, 0.02 + 0.028 * d2, 0.7, ink, 0.9 * (1. - way(a, 0.14, 0.38)))
    }
    let p = n.ahead(s, 1.5, 0., 0.);
    dust_wave(s, p, 2.6, 7, a, n.seed, 0.7)
}
pub fn law(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.7 {
        return;
    }
    let land = s.heights.clone();
    for side in [-1., 1.] {
        let at = |u: f32| {
            let (dx, dz) = (n.yaw + side * u * 1.05 * eased(a, 0., 0.2)).sin_cos();
            let (x, z) = (n.p[0] + dx * n.size, n.p[2] + dz * n.size);
            [x, land.floor(x, z) + 0.15, z]
        };
        streamer(s, at, 12, 0.26, ARCANE, 1. - a / 0.7, false)
    }
    let p = n.ahead(s, n.size, 0., 1.6);
    starburst(s, p, Spray(14, 6., 0.4, n.seed), ARCANE, Life(a, 0.6), 6.)
}
pub fn dent(s: &mut Storm, n: &Mark, a: f32) {
    if a <= 0.45 {
        s.glint(n.p, 1.9, WHITE, 1.4 * flash(a, 0.3));
        starburst(s, n.p, Spray(7, 5., 0.3, n.seed), ARCANE, Life(a, 0.45), 6.)
    }
}
pub fn ram(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1. {
        return;
    }
    jar(s, n.p, a, 0.07);
    s.glow(add(n.p, [0., 1.6, 0.]), 5., ARCANE, 1.3 * flash(a, 0.25));
    let u = 1. - (-6. * a).exp();
    for k in 0..16 {
        let (dx, dz) = (n.yaw + (k as f32 / 15. - 0.5) * 2.1).sin_cos();
        let (near, far) = (n.size * u * 0.6, n.size * u * 1.15);
        let h = 0.3 + 1.7 * dice(k + n.seed, 541);
        let at = |v: f32| add(n.p, [dx * (near + (far - near) * v), h, dz * (near + (far - near) * v)]);
        streamer(s, at, 4, 0.24, if k % 2 > 0 { ARCANE } else { WHITE }, 1. - way(a, 0.15, 0.5), false);
        if k % 2 > 0 {
            s.dust(add(n.p, [dx * far, 0.6, dz * far]), 2.4, n.seed + k, a)
        }
    }
}
/// Five panes of his slab rise into their places and turn their faces to the foe.
fn stand(s: &mut Storm, n: &Mark, up: f32, heat: f32, gone: f32) {
    for (k, [f, r, turn]) in panes().into_iter().enumerate() {
        let off = 0.12 * (k as f32 - 2.).abs();
        let u = eased(up, off, 0.5 + off);
        let size = 1.75 * u * (1. - gone);
        let p = n.ahead(s, f, r, -1.6 + 3.7 * u + 0.05 * (s.time * 2. + k as f32).sin());
        s.ware(Ware::Slab, p, [n.yaw + turn + (1. - u) * 2.4, 0., 0.], size, heat, false);
        if size > 0.2 {
            let p = n.ahead(s, f, r, 2.);
            s.glow(p, 2.4, ARCANE, 0.16 * heat)
        }
    }
}
pub fn court(s: &mut Storm, n: &Mark, a: f32) {
    let cut = n.cut();
    if a <= 1.2 && cut <= 0.3 {
        let gone = if cut < 0. { 0. } else { way(cut, 0., 0.3) };
        stand(s, n, eased(a, 0., 0.7), 0.6 + 2.4 * eased(a, 0.7, 1.2), gone)
    }
}
pub fn volley(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1. {
        return;
    }
    let power = n.path[0];
    jar(s, n.p, a, 0.09 + 0.05 * power);
    stand(s, n, 1., 3. * (1. - a), eased(a, 0.45, 0.8));
    for (k, [f, r, turn]) in panes().into_iter().enumerate() {
        let from = n.ahead(s, f, r, 1.9);
        let to = ahead(s, from, n.yaw + turn, n.size, 0., 1.1);
        s.beam(from, to, 1.7 + 1.5 * power, ARCANE, (n.seed + k as i32) as f32, a / 0.55);
        s.glow(from, 3.4, WHITE, 1.2 * flash(a, 0.25));
        if a < 0.6 {
            starburst(s, to, Spray(9, 8., 0.45, n.seed + k as i32), ARCANE, Life(a - 0.05, 0.6), 6.)
        }
    }
}
pub fn finger(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.45 {
        return;
    }
    let (to, hand) = (n.p, n.at(0));
    if a < 0.24 {
        // From his finger up, and down on them out of the air.
        s.arc(add(to, [1.2, 8.5, -0.8]), to, n.seed, 1.1, Glow(VIOLET_BOLT, 1. - a / 0.26), 1.);
        let up = [hand[0] + (to[0] - hand[0]) * 0.25, hand[1] + 2.4, hand[2] + (to[2] - hand[2]) * 0.25];
        s.arc(hand, up, n.seed + 3, 0.6, Glow(VIOLET_BOLT, 1. - a / 0.2), 1.)
    }
    s.glint(to, 3.2, WHITE, 1.7 * flash(a, 0.3));
    starburst(s, to, Spray(14, 8., 0.4, n.seed), THUNDER, Life(a, 0.5), 9.)
}
pub fn cage(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2.3 {
        return;
    }
    let [x, _, z] = n.stage.bodies.get(&(n.path[0] as u32)).copied().unwrap_or(n.p);
    let p = [x, s.floor(x, z), z];
    let on = eased(a, 0., 0.12) * (1. - eased(a, 2., 2.3));
    let r = n.size + 0.5 * (1. - eased(a, 0., 0.18));
    for k in 0..6 {
        let turn = k as f32 / 6. * TAU + a * 1.4;
        let top = round(p, turn, r * 0.25, 3.3 * eased(a, 0., 0.15));
        s.arc(round(p, turn, r, 0.05), top, n.seed + k * 13, 0.62, Glow(VIOLET_BOLT, on), 1.)
    }
    for h in [0.5, 1.5] {
        streamer(s, |u| round(p, u * TAU - a * 3., r * (1. - h * 0.18), h), 18, 0.08, THUNDER, on, true)
    }
    s.glow(add(p, [0., 3., 0.]), 2.4, THUNDER, 0.6 * on + flash(a, 0.3))
}
pub fn pierce(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.55 {
        return;
    }
    jar(s, n.p, a, 0.045);
    let (from, to) = (n.p, n.ahead(s, n.size, 0., 1.2));
    s.beam(from, to, 1.1, THUNDER, n.seed as f32, a / 0.4);
    for k in 0..2 {
        s.arc(from, to, n.seed + k * 17, 1.3, Glow(VIOLET_BOLT, 1. - a / 0.32), 1.)
    }
    for k in 1..6 {
        let p = part(from, to, k as f32 / 6.);
        starburst(s, p, Spray(5, 6., 0.4, n.seed + k), THUNDER, Life(a - k as f32 * 0.015, 0.5), 6.)
    }
}
pub fn converge(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.9 {
        return;
    }
    let top = add(n.p, [0., 9., 0.]);
    let u = eased(a, 0.1, 0.8);
    for k in 0..n.path.len() / 3 {
        let p = n.at(k * 3);
        let q = part(p, top, u * u);
        s.arc(p, q, n.seed + k as i32 * 7, 0.6, Glow(VIOLET_BOLT, 1. - a / 1.1), 1.);
        s.glint(q, 1.8, THUNDER, 1.6)
    }
    // What was drawn together stands over them as a spear of bolts, point down.
    let point = add(top, [0., -2.6 * u, 0.]);
    for k in 0..6 {
        let from = round(top, k as f32 * 1.05 + a * 7., 1.5 * (1. - 0.6 * u), 4. * u);
        s.arc(from, point, n.seed + k * 5, 0.55 + 0.9 * u, Glow(VIOLET_BOLT, u), 1.)
    }
    s.glint(point, 2.4 * u, WHITE, 1.4 * u);
    // Where it will come down, told in time.
    for k in 0..24 {
        let q = round(n.p, k as f32 / 24. * TAU - a * 2., n.size, 0.);
        s.glint([q[0], s.floor(q[0], q[2]) + 0.1, q[2]], 0.5, THUNDER, eased(a, 0., 0.2) * 1.1)
    }
}
pub fn downfall(s: &mut Storm, n: &Mark, a: f32) {
    if a > 2. {
        return;
    }
    jar(s, n.p, a, 0.13);
    let p = n.p;
    let power = 2.6 + 1.6 * n.path[0];
    if a < 0.4 {
        let fade = 1. - a / 0.42;
        s.arc(add(p, [0., 15., 0.]), p, n.seed, power, Glow(VIOLET_BOLT, fade), 1.);
        s.arc(add(p, [1., 14., 1.]), p, n.seed + 9, power * 0.6, Glow(VIOLET_BOLT, fade), 1.);
        s.beam(p, add(p, [0., 15., 0.]), power * 0.95, THUNDER, n.seed as f32, a / 0.42)
    }
    s.glow(add(p, [0., 1.4, 0.]), 11., THUNDER, 1.5 * flash(a, 0.32));
    s.glow(add(p, [0., 1.2, 0.]), 5., WHITE, 1.7 * flash(a, 0.2));
    s.ring(p, n.size * 1.2, THUNDER, n.seed, a / 0.45);
    for k in 0..9 {
        let turn = k as f32 / 9. * TAU + dice(k + n.seed, 551);
        let far = n.size * (0.6 + 0.5 * dice(k + n.seed, 552)) * eased(a, 0., 0.14);
        let bend = 0.22 + 0.3 * dice(k + n.seed, 553);
        let at = |share: f32, off: f32| {
            let q = round(p, turn + off, far * share, 0.);
            [q[0], q[2]]
        };
        let (mid, elbow) = (at(0.42, bend), at(0.7, -bend * 0.5));
        let hot = 1. - eased(a, 0.25, 1.3);
        s.crack([p[0], p[2]], mid, 0.8, THUNDER, hot, n.seed + k);
        s.crack(mid, elbow, 0.55, THUNDER, hot * 0.9, n.seed + k + 20);
        s.crack(elbow, at(1., bend * 0.3), 0.35, THUNDER, hot * 0.8, n.seed + k + 40);
        if a < 0.6 {
            s.crawl([mid[0], p[1] + 0.3, mid[1]], 0.8, n.seed + k, 2, 1. - a / 0.6, VIOLET_BOLT)
        }
    }
    starburst(s, add(p, [0., 0.8, 0.]), Spray(50, 17., 0.6, n.seed), THUNDER, Life(a, 1.), 12.);
    dust_wave(s, p, n.size * 1.2, 14, a, n.seed, 1.2)
}
