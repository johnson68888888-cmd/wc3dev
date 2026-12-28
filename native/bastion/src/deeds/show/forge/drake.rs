//! The star drake's fire: violet, and where it touches the ground crystal grows.
use super::*;
pub const ROSE: Hue = [1.9, 0.3, 1.25];
pub const DEEP: Hue = [0.4, 0.08, 1.25];
const PULL: f32 = 15.;

/// A crystal that shoots out of the ground along `turn` and stands until `until`; then only splinters.
#[allow(clippy::too_many_arguments)]
fn shoot(s: &mut Storm, x: f32, z: f32, turn: f32, a: f32, long: f32, seed: i32, until: f32) {
    if a <= 0. {
        return;
    }
    let g = s.floor(x, z);
    let lean = 0.3 + 0.5 * dice(seed, 1);
    let dir = [turn.cos() * lean, 1., turn.sin() * lean];
    if a < until {
        let up = 1. - (-a * 26.).exp() * (a * 30.).cos();
        // It hums before it breaks.
        let near = way(a, until - 0.35, until);
        let shake = 0.04 * near * (s.time * 70. + seed as f32).sin();
        let mid = long * (0.88 * up - 0.5);
        let p = [x + dir[0] * mid * 0.6 + shake, g + mid, z + dir[2] * mid * 0.6];
        let heat = 0.35 + 1.5 * (-a * 5.).exp() + 1.7 * near * near;
        // A young one grows out of its foot, leaning away.
        if long > 1.2 {
            let (c, d) = ((seed as f32 * 2.4).cos(), (seed as f32 * 2.4).sin());
            let size = long * (0.36 + 0.2 * dice(seed, 6));
            let q = [x + c * long * 0.2, g + size * (0.8 * up - 0.45), z + d * long * 0.2];
            s.from(x, z, seed + 401);
            s.put(Relic::Crystal, q, [c * 0.7, 1., d * 0.7], 0., size, size, heat)
        }
        s.from(x, z, seed);
        return s.put(Relic::Crystal, p, dir, 0., long, long * 0.95, heat);
    }
    let b = a - until;
    if b > 0.7 {
        return;
    }
    for i in 0..2 {
        let j = seed * 3 + i;
        let t = turn + (dice(j, 2) - 0.5) * 2.;
        let r = (3. + 5. * dice(j, 3)) * b;
        let y = g + long * (0.3 + 0.4 * dice(j, 4)) + (3. + 4. * dice(j, 5)) * b - 0.5 * PULL * b * b;
        let size = long * 0.3 * fade(b, 0.7);
        if y > g {
            let spin = b * 14. + j as f32;
            let p = [x + t.cos() * r, y, z + t.sin() * r];
            s.from(x, z, j);
            s.put(Relic::Crystal, p, [spin.sin(), spin.cos(), 0.3], j as f32, size, size, 1.5)
        }
    }
    s.glow([x, g + long * 0.4, z], long * 0.9, VIOLET, 1.2 * fade(b, 0.16))
}
/// Motes that hang and wink where he has burned.
fn motes(s: &mut Storm, n: &Mark, a: f32, r: f32, many: i32, life: f32) {
    if a > life {
        return;
    }
    for i in 0..many {
        let j = n.seed + i;
        let far = r * dice(j, 1).sqrt() * out3(a * 6.);
        let p = n.round(s, i as f32 * 2.4, far, 0.2 + (1. + 3.4 * dice(j, 2)) * out3(a * 1.6));
        let wink = 0.6 + 0.4 * (s.time * 13. + i as f32 * 2.).sin();
        s.glow(p, 0.3, if i % 4 > 0 { VIOLET } else { STARLIGHT }, 2. * fade(a, life) * wink)
    }
}
/// Violet fire out of the jaws. Path: how long, and the point it burns, if it aims at one.
pub fn starfire(s: &mut Storm, n: &Mark, a: f32) {
    let life = n.path[0];
    let (dx, dz) = n.way();
    let g = if n.path.len() > 3 {
        n.at(1)
    } else {
        let (x, z) = (n.p[0] + dx * n.size, n.p[2] + dz * n.size);
        [x, s.floor(x, z), z]
    };
    let d = less(add(g, [0., 0.3, 0.]), n.p);
    let far = dot(d, d).sqrt().max(0.01);
    if a < life + 0.12 {
        let u = if a < life { 0.12 } else { 0.12 + (a - life) / 0.12 * 0.85 };
        let reach = far * (a / 0.07).min(1.);
        for (i, ink) in [VIOLET, ROSE, VIOLET, DEEP].into_iter().enumerate() {
            let j = n.seed + i as i32;
            let w = [(dice(j, 1) - 0.5) * 0.2, (dice(j, 2) - 0.5) * 0.14, (dice(j, 3) - 0.5) * 0.2];
            let f = i as f32;
            s.jet(n.p, add(mul(d, 1. / far), w), reach * (1.12 - f * 0.12), 1.5 + f * 0.45, ink, j, u)
        }
        s.glow(n.p, 2.6, VIOLET, 1.1 * (1. - u))
    }
    let b = a - 0.07;
    if b <= 0. {
        return;
    }
    if b < 0.1 {
        s.scorch(g[0], g[2], 1.9, 0., 0., 0.6, 1.)
    }
    s.glow(add(g, [0., 0.8, 0.]), 4.2, VIOLET, 1.2 * fade(b, 0.3));
    for i in 0..5 {
        let j = n.seed + i;
        let turn = i as f32 * 1.257 + n.seed as f32;
        let r = 0.5 + 1.2 * dice(j, 4);
        let long = 1. + 1.1 * dice(j, 5);
        shoot(s, g[0] + turn.cos() * r, g[2] + turn.sin() * r, turn, b - i as f32 * 0.03, long, j, 1.25)
    }
    motes(s, &Mark { p: g, ..n.clone() }, b, 2., 8, 1.6)
}
/// Two rows of crystal teeth that shut where his jaws do.
pub fn gnash(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.45 {
        return;
    }
    let shut = (a / 0.06).min(1.).powi(2);
    let (sn, cs) = n.way();
    for i in 0..5 {
        let f = (i - 2) as f32;
        let (off, bow) = (f * 0.62, -0.18 * f * f);
        for up in [1., -1.] {
            let y = up * (0.55 + 1.7 * (1. - shut));
            let p = add(n.p, [cs * off + sn * bow, y, -sn * off + cs * bow]);
            let size = (1.5 - 0.16 * f.abs()) * fade(a, 0.45).powf(0.4);
            s.from(n.p[0], n.p[2], n.seed + i);
            s.put(Relic::Crystal, p, [0., -up, 0.], i as f32, size, size * 0.8, 1.6)
        }
    }
    s.glow(n.p, 3., VIOLET, 1.4 * fade(a, 0.14));
    motes(s, n, a, 2.2, 8, 0.45)
}
/// He is the star: a crown of crystal in three circles, higher towards the middle, that bursts as one.
pub fn crown(s: &mut Storm, n: &Mark, a: f32, stands: f32) {
    let mid = add(n.p, [0., 1.6, 0.]);
    s.glow(mid, n.size * 1.5, VIOLET, 2. * fade(a, 0.24));
    s.glow(mid, n.size * 0.7, STARLIGHT, 1.8 * fade(a, 0.12));
    if a < 0.1 {
        s.scorch(n.p[0], n.p[2], n.size * 0.75, 0., 0., 1., 1.)
    }
    for k in 0..3 {
        let many = 7 + k * 5;
        let f = k as f32;
        for i in 0..many {
            let j = n.seed + i * 3 + k * 61;
            let turn = (i as f32 + 0.7 * dice(j, 1)) / many as f32 * TAU;
            let p = n.round(s, turn, (2.6 + f * 2.4) * (0.9 + 0.22 * dice(j, 2)), 0.);
            let long = (4.4 - 1.05 * f) * (0.65 + 0.5 * dice(j, 3));
            let born = 0.02 + f * 0.05 + 0.03 * dice(j, 4);
            shoot(s, p[0], p[2], turn, a - born, long, j, stands - born + f * 0.03)
        }
    }
    for i in 0..8 {
        let turn = i as f32 * 0.785;
        s.plate(n.p[0] + turn.cos() * 2., n.p[2] + turn.sin() * 2., turn, a, 1.1, n.seed + i, 0.)
    }
    for i in 0..14 {
        let turn = i as f32 * 0.449;
        let far = n.size * (0.3 + 0.8 * out3(a * 4.));
        let p = add(n.p, [turn.cos() * far, 0.7 + a * 1.2, turn.sin() * far]);
        s.puff(p, 1.8 + a * 2.6, n.seed + i, 0.1 + a * 0.6, [0.2, 0.15, 0.24])
    }
    let b = a - stands;
    if b > 0. {
        s.ring(n.p, n.size * (0.5 + 0.6 * out3(b * 7.)), VIOLET, n.seed, b / 0.35);
        s.glow(add(n.p, [0., 2., 0.]), n.size, ROSE, 1.3 * fade(b, 0.18))
    }
    motes(s, n, a, n.size, 34, 3.)
}
