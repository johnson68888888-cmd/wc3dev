//! The first form: lightning frozen in glass, the blades and the wind of his wings, geysers, the trench of the cannon.
use super::*;
const WIND: Hue = [0.2, 0.62, 1.7];

/// A spire of glass out of the ground, leaning along `turn`. At `ends` it breaks and is gone.
#[allow(clippy::too_many_arguments)]
fn spire(s: &mut Storm, x: f32, z: f32, turn: f32, a: f32, long: f32, seed: i32, ends: f32) {
    if a <= 0. || a > ends + 0.12 {
        return;
    }
    let grow = 1.12 * out3(a * 13.) - 0.12 * way(a, 0.1, 0.22);
    let size = long * grow * (1. - way(a, ends, ends + 0.12));
    let tilt = 0.22 + 0.35 * dice(seed, 7);
    let dir = [turn.cos() * tilt, 1., turn.sin() * tilt];
    let mid = size * 0.42;
    let p = [x + dir[0] * mid, s.floor(x, z) + mid, z + dir[2] * mid];
    let heat = 0.45 + 2. * (-a * 7.).exp() + 1.6 * way(a, ends - 0.25, ends);
    s.from(x, z, seed);
    s.put(Relic::Spire, p, dir, seed as f32, size, size * (0.42 + 0.22 * dice(seed, 8)), heat)
}
/// The fist of thunder: what it struck stands up as lightning in glass, tallest in the middle.
pub fn fulgur(s: &mut Storm, n: &Mark, a: f32) {
    s.glow(add(n.p, [0., 1., 0.]), n.size * 1.1, BLUE, 1.6 * fade(a, 0.16));
    if a < 0.08 {
        s.scorch(n.p[0], n.p[2], n.size * 0.6, 1., 0., 0.8, 1.)
    }
    for i in 0..15 {
        let j = n.seed + i;
        let inner = i < 5;
        let turn = i as f32 * if inner { 1.257 } else { 0.628 } + dice(j, 1) * 0.4;
        let far = n.size * if inner { 0.3 } else { 0.78 } * (0.85 + 0.3 * dice(j, 2));
        let long = if inner { 3.9 } else { 2.3 } * (0.7 + 0.5 * dice(j, 3));
        let p = n.round(s, turn, far, 0.);
        let late = if inner { 0. } else { 0.07 };
        spire(s, p[0], p[2], turn, a - late, long, j, 1.05 + 0.25 * dice(j, 4));
        if i % 2 == 1 {
            s.dust([p[0], n.p[1] + 0.6 + a * 1.4, p[2]], 1.7 + a * 2.4, j, 0.08 + a * 0.6)
        }
    }
    for i in 0..7 {
        let turn = i as f32 * 0.9;
        s.plate(n.p[0] + turn.cos() * 2.4, n.p[2] + turn.sin() * 2.4, turn, a, 1.1, n.seed + i, 0.)
    }
    s.throw_rock(n.p[0], n.p[2], a, 14, 0.45, 8., n.seed, 0.);
    s.throw_sparks(n.p[0], n.p[2], a, 14, 10., n.seed)
}
/// Steel off his wings: a crescent of blades that flies low, mows, and stays standing in the ground.
pub fn scythes(s: &mut Storm, n: &Mark, a: f32) {
    let run = (a / 0.38).min(1.);
    for i in 0..15 {
        let j = n.seed + i;
        let v = (i as f32 + 0.5) / 15. * 2. - 1.;
        let turn = n.yaw + v * 0.98;
        let (c, d) = turn.sin_cos();
        let stop = n.size * (0.72 + 0.26 * dice(j, 1)) - 1.6 * v * v;
        let far = 3.5 + (stop - 3.5) * (1. - (1. - run).powf(1.5));
        let (x, z) = (n.p[0] + c * far, n.p[2] + d * far);
        let g = s.floor(x, z);
        let b = a - 0.38;
        let long = (3.2 + 1.3 * dice(j, 2)) * (a * 9.).min(1.) * (1. - way(b, 0.95, 1.12));
        if b < 0. {
            // Edge on to its way, whirling.
            let whirl = a * 26. + i as f32;
            let flat = [whirl.cos(), 0.25, whirl.sin()];
            s.put(Relic::Blade, [x, g + 1.3 + 0.7 * dice(j, 3), z], flat, i as f32, long, long, 1.2);
            // A thread of torn air bends after each of them.
            let y = n.p[1] + 1.3 + 0.7 * dice(j, 3);
            for k in 0..=7 {
                let u = k as f32 / 7.;
                let (e, q) = (turn - 0.16 * v.signum() * (1. - u) * (1. - u)).sin_cos();
                let back = (far - 3.8 * (1. - u)).max(1.);
                let p = [n.p[0] + e * back, y, n.p[2] + q * back];
                s.point(k == 0, p, [q * 0.12 * u, 0.05, -e * 0.12 * u], WIND, 0.8 * u)
            }
            continue;
        }
        let quiver = 0.2 + 0.6 * dice(j, 4) + 0.2 * (-b * 7.).exp() * (b * 70.).sin();
        let dir = [-c * quiver, 1., -d * quiver];
        s.put(
            Relic::Blade,
            [x, g + long * 0.38, z],
            dir,
            turn + dice(j, 5) * 2.4 - 1.2,
            long,
            long,
            0.3 + 1.3 * fade(b, 0.3),
        );
        s.plate(x + c * 0.6, z + d * 0.6, std::f32::consts::FRAC_PI_2 - turn, b, 0.8, j, 0.)
    }
}
fn crescent(s: &mut Storm, n: &Mark, r: f32, on: f32) {
    // Three clear folds of cut air, one behind the other.
    for (k, up, w, bright) in [(0., 1.2, 1.25, 1.1), (1.7, 2.7, 1.5, 0.85), (3.2, 1.5, 0.9, 0.7)] {
        for i in 0..=34 {
            let u = i as f32 / 34.;
            let v = u * 2. - 1.;
            let (c, d) = (n.yaw + v * 1.02).sin_cos();
            let thick = w * (1. - v * v).max(0.).powf(0.6);
            let far = r - k - 1.4 * v * v;
            let (x, z) = (n.p[0] + c * far, n.p[2] + d * far);
            let y = s.floor(x, z) + up * (1. - 0.35 * v * v);
            let wide = [c * thick * 0.8, -thick * 0.55, d * thick * 0.8];
            s.point(i == 0, [x, y, z], wide, [bright, u - 1. / 34., u], 10. + on.clamp(0., 0.99))
        }
    }
}
/// A crescent of wind: two bright edges with torn air between them, blades of light in it, the ground lifted under.
pub fn squall(s: &mut Storm, n: &Mark, a: f32) {
    let run = (a / 0.38).min(1.);
    let r = 3.5 + (n.size - 3.5) * (1. - (1. - run).powf(1.5));
    let on = if a < 0.38 { 1. } else { fade(a - 0.38, 0.24) };
    if on > 0. {
        crescent(s, n, r, on)
    }
    for i in 0..22 {
        let j = n.seed + i;
        let v = (i as f32 + dice(j, 1)) / 22. * 2. - 1.;
        let (c, d) = (n.yaw + v).sin_cos();
        // Feathers of light ahead of it, dust behind it.
        let far = r + 0.8 + 1.6 * dice(j, 2) - 1.2 * v * v;
        let (x, z) = (n.p[0] + c * far, n.p[2] + d * far);
        let y = s.floor(x, z);
        if on > 0.05 {
            let h = y + 0.6 + 3.2 * dice(j, 3);
            let u = 0.2 + 0.6 * (1. - on);
            // They ride the bow of the front, each along its own curve.
            for k in 0..=6 {
                let w = k as f32 / 6.;
                let (e, q) = (n.yaw + v + 0.22 * (w - 0.5)).sin_cos();
                let out = far - 0.9 * (1. - w);
                let p = [n.p[0] + e * out, h - 0.5 * (1. - w), n.p[2] + q * out];
                let thin = 0.09 * (std::f32::consts::PI * w).sin();
                s.point(k == 0, p, [e * thin, thin, q * thin], WIND, 0.8 * (1. - u))
            }
        }
        let roll = (r + a * 2.).min(n.size + 2.) * (0.7 + 0.3 * dice(j, 4));
        let p = [n.p[0] + c * roll, y + 0.7 + a * 1.4, n.p[2] + d * roll];
        s.puff(p, 1.8 + a * 3., j, 0.08 + a * 0.7, if i % 3 > 0 { DUST } else { GREY })
    }
    // Plates of ground in the wind's way.
    for ring in 0..4 {
        for i in 0..9 {
            let k = i + ring * 9;
            let far = 4.5 + ring as f32 * (n.size - 6.) / 4.;
            let turn = n.yaw + (i as f32 / 8. - 0.5) * 1.9 + dice(n.seed + k, 5) * 0.12;
            let (x, z) = (n.p[0] + turn.sin() * far, n.p[2] + turn.cos() * far);
            let lean = std::f32::consts::FRAC_PI_2 - turn;
            let b = a - 0.05 - ring as f32 * 0.08;
            s.plate(x, z, lean, b, 0.6 + 0.6 * dice(k, 6), n.seed + i + ring * 11, 0.12)
        }
    }
}
/// The ground gives its pressure back in one hard column.
pub fn geyser(s: &mut Storm, n: &Mark, a: f32) {
    let r = n.size;
    let high = r * 2.6 * (a * 13.).min(1.) * (1. - 0.45 * a);
    for i in 0..4 {
        let j = n.seed + i;
        let turn = i as f32 * 1.571 + dice(n.seed, 3) * 6.;
        let (far, big) = if i > 0 { (r * 0.35, 0.85) } else { (0., 1.5) };
        let p = n.round(s, turn, far, 0.);
        let long = r * big * (0.8 + 0.4 * dice(j, 4));
        spire(s, p[0], p[2], turn, a - i as f32 * 0.02, long, j, 0.5 + 0.06 * i as f32)
    }
    if a < 0.3 {
        for i in 0..2 {
            let j = n.seed + i;
            let d = [(dice(j, 1) - 0.5) * 0.5, 1., (dice(j, 2) - 0.5) * 0.5];
            let f = i as f32;
            let ink = if i == 1 { STARLIGHT } else { BLUE };
            let from = add(n.p, [0., -0.2, 0.]);
            s.jet(from, d, high * 0.75 * (1. - f * 0.17), r * (0.6 - f * 0.13), ink, j, (a / 0.3).powi(2))
        }
    }
    if a < 0.08 {
        s.scorch(n.p[0], n.p[2], r * 0.6, 1., 0., 1., 1.)
    }
    s.glow(add(n.p, [0., 1., 0.]), r * 2.1, BLUE, 1.1 * fade(a, 0.2));
    s.ring(n.p, r * (0.25 + out3(a * 8.)), BLUE, n.seed, a / 0.34);
    for i in 0..5 {
        let turn = i as f32 * 1.257;
        let (x, z) = (n.p[0] + turn.cos() * r * 0.5, n.p[2] + turn.sin() * r * 0.5);
        s.plate(x, z, turn, a, 0.45 + r * 0.14, n.seed + i, 0.6)
    }
    for i in 0..4 {
        let turn = i as f32 * 1.6;
        let p = add(n.p, [turn.cos() * (0.5 + a), 1. + high * 0.3 + a * 2., turn.sin() * (0.5 + a)]);
        s.smoke(p, 1.4 + a * 2., n.seed + i, 0.15 + a * 0.65)
    }
    s.throw_rock(n.p[0], n.p[2], a, 6, 0.4, 7., n.seed, 0.8);
    s.throw_sparks(n.p[0], n.p[2], a, 10, 9., n.seed)
}
/// What the cannon does to the ground: a trench that opens as the front passes, walls of glass standing up along it.
pub fn furrow(s: &mut Storm, n: &Mark, a: f32) {
    let (dx, dz) = n.way();
    for k in 0..34 {
        let u = (k as f32 + 0.5) / 34.;
        let b = a - u * 0.28;
        if b <= 0. || b > 3.6 {
            continue;
        }
        let j = n.seed + k;
        let (x, z) = (n.p[0] + dx * u * n.size, n.p[2] + dz * u * n.size);
        let p = [x, s.floor(x, z), z];
        blows::banks(s, n, b, k, p, dx * 1.25, dz * 1.25);
        if b < 1.5 {
            s.scorch(x, z, 2.2, 1., 0., 0.5, 1.)
        }
        if b < 0.5 && k % 4 == 1 {
            // Fire that spills over the edge of the trench.
            let h = 2.8 + 3.4 * dice(j + (b * 16.) as i32, 15);
            let q = [x - dz * 1.6, p[1], z + dx * 1.6];
            let d = [-dz * 0.45 + dx * 0.5, 0.8, dx * 0.45 + dz * 0.5];
            s.jet(q, d, h, 1.8, if k % 3 > 0 { BLUE } else { STARLIGHT }, j, 0.)
        }
        if k % 2 == 0 {
            let side = if k % 4 > 0 { 1. } else { -1. };
            let turn = (-dx * side).atan2(dz * side);
            let long = 2.6 + 2. * dice(j, 21);
            spire(s, x + dz * side * 3., z - dx * side * 3., turn, b, long, j, 1.45 + 0.18 * u);
            let o = 3. * (k as f32).sin();
            s.dust([x + dz * o, p[1] + 0.6 + b, z - dx * o], 1.8 + b * 1.6, j, 0.1 + b * 0.3)
        } else {
            s.smoke(add(p, [0., 0.9 + b * 1.7, 0.]), 2. + b * 1.6, j, 0.12 + b * 0.35)
        }
    }
}
/// The old armour goes: light bursts through every seam of the shell while the second body shows.
pub fn unveil(s: &mut Storm, n: &Mark, a: f32) {
    let line = 1.1 + 12.3 * a / 0.68;
    if a < 0.72 {
        for i in 0..12 {
            let (d, c) = (i as f32 * 0.524 + a * 4.).sin_cos();
            let r = 2. * ((a / 0.7).min(1.) * 2.6 + 0.4).sin();
            let p = add(n.p, [c * r, line, d * r]);
            let ink = if i % 4 > 0 { BLUE } else { STARLIGHT };
            s.jet(p, [c, 0.25, d], 3. + 2. * dice(n.seed + i, 1), 1.3, ink, n.seed + i, 0.25)
        }
    }
    s.glow(add(n.p, [0., line.min(9.5), 0.]), 9., BLUE, 1.5 * fade(a, 0.9));
    s.throw_sparks(n.p[0], n.p[2], a, 40, 14., n.seed)
}
