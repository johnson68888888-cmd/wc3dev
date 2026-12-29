//! The arbiter's law: feathers of gold and ivory with an edge. No stone, no current, no fire.
use super::*;
use crate::deeds::show::forms::Axis;
const LEAF: f32 = 1.75;

/// A thin line drawn with a ruler.
fn ruled(s: &mut Storm, a: P3, b: P3, w: f32, seed: i32, u: f32) {
    s.shaft(a, b).layer(w, GOLD, seed as f32, u).layer(w * 0.35, STARLIGHT, seed as f32 + 1., u);
}
/// One feather: off the wheel, over the condemned, through him into the ground, and back to its master. Path: where it
/// left, when it falls, its number, when it is called back, where he is then, and whose body it hangs over.
pub fn verdict(s: &mut Storm, n: &Mark, a: f32, stage: &Stage) {
    let [falls, k, home, hx, hz, id] = std::array::from_fn(|i| n.path[i + 3]);
    let (x, z) = stage.place(id as u32).map_or((n.p[0], n.p[2]), |q| (q[0], q[2]));
    let g = s.floor(x, z);
    let lean = 0.3 * (dice(n.seed, 1) - 0.5);
    let foot = [x + lean, g + LEAF * 0.42, z - lean];
    let high = [x + lean * 2., g + 5.4 + (k as i32 % 3) as f32 * 0.45, z - lean * 2.];
    if a > home {
        let b = a - home;
        if b > 0.24 {
            return;
        }
        let u = (b / 0.24).powf(1.6);
        let to = [hx, s.floor(hx, hz) + 2., hz];
        let p = part(foot, to, u);
        s.put(Relic::Feather, p, Axis(less(to, foot), b * 30., LEAF, LEAF), 1.8);
        let tail = part(foot, to, u - 0.4);
        return s.beam(tail, p, 0.3, GOLD, n.seed as f32, 0.3);
    }
    let out = 1. - (1. - (a / 0.26).min(1.)).powi(3);
    let drop = sat((a - falls) / 0.07);
    let mut p = part(part(n.at(0), high, out), foot, drop * drop);
    // It draws back a hand's breadth before it goes.
    p[1] += 0.55 * way(a, falls - 0.22, falls) * (1. - drop);
    let heat = if drop < 1. { 0.6 + 1.2 * (a / falls).powi(2) } else { 1.6 * ((falls - a) * 2.).exp() + 0.45 };
    s.put(Relic::Feather, p, Axis([lean * 0.5, -1., -lean * 0.5], k, LEAF, LEAF), heat);
    // The line it will fall along.
    if out >= 1. && drop < 1. {
        s.beam(p, [foot[0], g, foot[2]], 0.045, mul(GOLD, 0.35), n.seed as f32, 0.9 - 0.5 * (a / falls))
    }
    let b = a - falls - 0.07;
    if b <= 0. {
        return;
    }
    if b < 0.22 {
        ruled(s, [foot[0], g, foot[2]], add(high, [0., 2., 0.]), 0.34 * fade(b, 0.22), n.seed, b / 0.22)
    }
    s.glow([foot[0], g + 0.3, foot[2]], 1.8, GOLD, 1.3 * fade(b, 0.15));
    s.ring([x, g, z], 0.2 + 0.4 * out3(b * 12.), GOLD, n.seed, b / 0.2)
}
/// A crescent with a hard edge: gold behind, white before. Path: which side it starts from.
pub fn slash(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.3 {
        return;
    }
    let side = n.path[0];
    let head = (a / 0.06).min(1.);
    let tail = ((a - 0.04) / 0.24).max(0.);
    // One clear crescent of cut air: the painter gives it its folds, its bright lip and the holes in its back.
    let left = fade(a, 0.3).clamp(0., 0.99);
    for i in 0..=28 {
        let v = i as f32 / 28.;
        let u = tail + (head - tail) * v;
        let (c, d) = (n.yaw + side * (1.45 - 2.9 * u)).sin_cos();
        // While it is short it is narrow: a stub of full width would be a bar.
        let deep = 0.72 * ((head - tail) * 1.8).clamp(0., 1.) * (std::f32::consts::PI * v).sin().max(0.).sqrt();
        let r = n.size - deep;
        let ink = [1. + 0.3 * dice(n.seed, 5), v - 1. / 28., v];
        s.point(i == 0, add(n.p, [c * r, 2.6 - 2. * u, d * r]), [c * deep, 0.12 * deep, d * deep], ink, 8. + left)
    }
    // Slivers struck off the edge.
    for i in 0..6 {
        let (c, d) = (n.yaw + side * (1.2 - 0.48 * i as f32)).sin_cos();
        let r = n.size + 5. * a * (0.5 + dice(n.seed + i, 1));
        s.glow(add(n.p, [c * r, 2.4 - 0.33 * i as f32, d * r]), 0.28, GOLD, 2.4 * fade(a, 0.3))
    }
}
/// The line he went through: a hair of light, a breath, then it opens from end to end. Path: how late.
pub fn parting(s: &mut Storm, n: &Mark, a: f32) {
    let (dx, dz) = n.way();
    let from = add(n.p, [0., 1.3, 0.]);
    let to = add(from, [dx * n.size, 0., dz * n.size]);
    let b = a - n.path[0];
    if b < 0. {
        return s.beam(from, to, 0.22, STARLIGHT, n.seed as f32, 0.25);
    }
    if b < 0.3 {
        ruled(s, from, to, 1.9 * fade(b, 0.3), n.seed, b / 0.3)
    }
    for i in 0..12 {
        let c = b - i as f32 * 0.012;
        if c <= 0. || c > 0.5 {
            continue;
        }
        let u = (i as f32 + 0.5) / 12.;
        let side = if i % 2 == 1 { 1. } else { -1. };
        let (x, z) = (n.p[0] + dx * u * n.size, n.p[2] + dz * u * n.size);
        let fly = 4. * out3(c * 7.);
        let d = [dz * side * 0.7 + dx * 0.3, 0.9, -dx * side * 0.7 + dz * 0.3];
        let g = [x, s.floor(x, z), z];
        let p = add(add(g, [0., 0.6, 0.]), mul(d, fly));
        let size = 0.95 * fade(c, 0.5).sqrt();
        s.put(Relic::Feather, p, Axis(d, c * 20., size, size), 1.6);
        if c < 0.2 {
            s.beam(g, p, 0.35, GOLD, (n.seed + i) as f32, c / 0.2)
        }
    }
}
