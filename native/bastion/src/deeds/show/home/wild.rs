//! The neutral houses of the map (works-houses.mjs, works-hearth.mjs): hearths and chimneys, ore that glows, resin that
//! steams, the sunken court's slow light.
use super::*;

const EMBER: Hue = [1.7, 0.5, 0.06];
const ORE: Hue = [1.5, 0.16, 0.03];
const GOLD: Hue = [1.6, 0.95, 0.24];
const LAMP: Hue = [1.5, 0.78, 0.2];
const AMBER: Hue = [1.5, 0.55, 0.05];
const GEM: Hue = [0.1, 1.25, 1.3];
const SEA: Hue = [0.08, 0.95, 0.85];
const PEARL: Hue = [0.75, 1., 0.95];
const GHOST: Hue = [0.12, 0.7, 0.62];
const MOSS: Hue = [0.5, 1.15, 0.12];
const DUST: Hue = [0.95, 0.8, 0.62];
const STEAM: Hue = [1.1, 0.92, 0.7];
const SPRAY: Hue = [0.75, 1.1, 1.1];
const SOOT: Hue = [0.62, 0.58, 0.55];
pub const LINES: [(&str, Line); 17] = [
    ("iron-mine", iron),
    ("gem-mine", gems),
    ("mercenary-hall", hall),
    ("lost-fort", fort),
    ("resin-works", resin),
    ("warden-lodge", lodge),
    ("forest-depot", depot),
    ("court-palace", palace),
    ("court-spring", spring),
    ("court-temple", temple),
    ("court-vault", vault),
    ("court-stele", stele),
    ("tower", ruin),
    ("mine", mine),
    ("lumber", lumber),
    ("trap", trap),
    ("wreck", wreck),
];
fn breath(t: f32) -> f32 {
    0.62 + 0.38 * t.sin()
}
/// Two tongues of unlike height, sparks that leave them, and their light.
fn fire(s: &mut Spot, [x, y, z]: P3, size: f32, seed: i32) {
    let (t, a) = (s.h.t, s.h.a);
    for k in 0..2 {
        let f = k as f32;
        let lick = 0.86 + 0.14 * (t * (3.1 + f) + seed as f32).sin();
        let card = [size * (1.1 - f * 0.35), size * (1.35 + f * 0.6) * lick];
        s.stand(Of::Hearth, [x, y - 0.1 * size, z], card, 0.1, (seed + k) as f32, a)
    }
    s.halo([x, y + size * 0.5, z], EMBER, size * 2.6, 0.3 * a);
    for i in 0..s.half(6) {
        let u = wrap(t * 0.55 + dice(i + seed, 31));
        let sway = 0.3 * size * (u * 5. + i as f32).sin();
        s.glow([x + sway, y + size * (0.6 + u * 2.6), z + sway * 0.6], GOLD, 0.07, a * (1. - u) * 1.6, 1.6)
    }
    s.light([x, y + size, z], EMBER, 1.5 * a, 5. + size * 3.)
}
/// Smoke that widens, thins and leans off.
fn chimney(s: &mut Spot, [x, y, z]: P3, size: f32, seed: i32) {
    let (t, a) = (s.h.t, s.h.a);
    for i in 0..s.half(9) {
        let u = wrap(t * 0.14 + i as f32 / 9. + dice(seed, 3));
        let wide = size * (0.9 + u * 2.4) * (0.5 + 0.5 * a);
        let p = [x + u * u * 1.7 * size, y + u * 3.6 * size, z + 0.4 * u * ((i + seed) as f32).sin()];
        s.puff(p, SOOT, wide, i + seed, 0.1 + u * 0.8, 1.)
    }
    for i in 0..s.half(4) {
        let u = wrap(t * 0.4 + dice(i + seed, 33));
        let p = [x + 0.3 * u, y + u * 1.7, z + 0.2 * (u * 6. + i as f32).sin()];
        s.glow(p, EMBER, 0.06, a * (1. - u) * 1.5, 1.)
    }
}
/// Vapour that creeps along the ground out of a door.
fn creep(s: &mut Spot, [x, y, z]: P3, wide: f32, out: f32, c: Hue, a: f32) {
    for i in 0..s.half(8) {
        let u = wrap(s.h.t * 0.11 + i as f32 / 8.);
        let p = [x + (dice(i, 41) - 0.5) * wide * (1. + u), y + 0.25 + 0.2 * u, z + out * u];
        s.puff(p, c, (1.6 + 2.2 * u) * a, i, u, 0.6)
    }
}
/// Small lights that wander: fireflies, motes of a shrine.
#[allow(clippy::too_many_arguments)]
fn motes(s: &mut Spot, [x, y, z]: P3, r: f32, high: f32, n: i32, c: Hue, a: f32) {
    let t = s.h.t;
    for i in 0..s.half(n) {
        let u = wrap(t * 0.09 + dice(i, 51));
        let (sn, cs) = (dice(i, 52) * TAU + t * (0.2 + 0.2 * dice(i, 53))).sin_cos();
        let far = r * (0.35 + 0.65 * dice(i, 54));
        let k = (PI * u).sin() * breath(t * 2.3 + i as f32 * 1.7);
        s.glow([x + cs * far, y + high * u, z + sn * far], c, 0.09, a * k * 1.7, 1.)
    }
}
/// Light running along a path of points.
fn run(s: &mut Spot, path: &[P3], t: f32, c: Hue, n: i32) {
    let last = path.len() - 1;
    for i in 0..n {
        let d = wrap(t + i as f32 / n as f32) * last as f32;
        let k = (d as usize).min(last - 1);
        let m = add(path[k], mul(less(path[k + 1], path[k]), d - k as f32));
        let on = (PI * d / last as f32).sin() * s.h.a;
        s.glow(m, c, 0.2, on * 1.8, 1.);
        s.halo(m, c, 1.1, on * 0.5)
    }
}
/// A flash now and then.
fn wink(t: f32, sharp: i32) -> f32 {
    t.sin().max(0.).powi(sharp)
}

fn iron(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let seams = [[-0.21, 5.1, 1.05], [-2.95, 3.38, 1.5], [2.66, 2.46, 1.72], [0.76, 5.34, -0.5]];
    for (k, p) in seams.into_iter().enumerate() {
        let k = k as f32;
        s.halo(p, ORE, 1.9, a * breath(t * 1.3 + k * 1.9) * 0.75);
        let u = wrap(t * 0.33 + k * 0.27);
        s.glow(add(p, [0., -u * u * 1.6, u * 0.7]), EMBER, 0.09, a * (1. - u) * 1.8, 1.)
    }
    s.halo([-0.4, 1., 1.2], EMBER, 2.8, a * 0.18);
    creep(s, [-0.4, 0., 1.4], 1.6, 2.6, DUST, a);
    s.light([-0.4, 1.4, 2.], EMBER, 1.1 * a, 6.)
}
fn gems(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let stones = [
        [-2.6, 4.2, 1.3],
        [-3.65, 2.6, -0.67],
        [-3.3, 1.8, -2.],
        [3.7, 1., -0.9],
        [2.95, 2.15, -0.3],
        [-1.28, 5.4, 0.85],
    ];
    for (k, p) in stones.into_iter().enumerate() {
        let f = k as f32;
        let on = a * breath(t * 1.1 + f * 2.2);
        s.halo(p, GEM, 1.7, on * 0.5);
        s.glow(p, GEM, 0.5, a * wink(t * 0.9 + f * 1.3, 14) * 2.2, 2.);
        s.glow(p, GEM, 0.16, on, 1.);
        let u = wrap(t * 0.3 + f * 0.31);
        s.thread(add(p, [0., u * 1.1, 0.]), [0.1, 1.2, 0.], 0.26, GEM, a * 0.5 * (PI * u).sin(), k as i32)
    }
    motes(s, [0., 1., 0.5], 3.8, 5., 14, GEM, a);
    s.light([-2.4, 4.2, 2.], GEM, 1.1 * a, 6.)
}
fn hall(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    chimney(s, [-1.81, 5.6, -2.67], 0.9, 0);
    chimney(s, [-1.88, 5.6, 2.8], 0.75, 4);
    chimney(s, [3.23, 5.8, 2.6], 0.75, 9);
    // The smith at work behind the great door: a blow, and what flies from it.
    let beat = wrap(t * 0.7);
    let hit = (-beat * 7.).exp() * a;
    s.halo([0.92, 0.7, 3.1], EMBER, 2.4, 0.42 * hit);
    fire(s, [-1.9, 0.1, 4.1], 0.6, 2);
    fire(s, [3.9, 0.1, 4.1], 0.6, 6);
    let u = beat / 0.6;
    for i in 0..if u < 1. { s.half(14) } else { 0 } {
        let side = (dice(i, 61) - 0.5) * 3.2 * u;
        let p = [0.92 + side, 0.9 + (1. + 1.4 * dice(i, 62)) * u - 2.1 * u * u, 3. + 1.5 * u];
        s.glow(p, GOLD, 0.09, a * (1. - u) * 2., 1.6)
    }
    s.halo([1.2, 5.35, 3.05], GOLD, 1., 0.3 * a * breath(t));
    s.light([0.92, 1.4, 4.], EMBER, (0.8 + 1.2 * hit) * a, 6.)
}
fn fort(s: &mut Spot) {
    fire(s, [2.55, 6.7, 4.03], 0.85, 0);
    fire(s, [3.38, 7.85, -3.57], 0.85, 5);
    creep(s, [3.9, 0., -0.18], 3., 1.4, DUST, 0.8 * s.h.a)
}
fn resin(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    chimney(s, [1.46, 8.2, -2.42], 1., 0);
    s.halo([-3.6, 4.6, 0.8], AMBER, 3.4, a * (0.22 + 0.14 * breath(t * 1.7)));
    for i in 0..s.half(8) {
        let u = wrap(t * 0.33 + i as f32 / 8.);
        let p = [-2.6 + 0.5 * u, 8.1 + 1.5 * u, 0.2 + 0.3 * (i as f32).sin()];
        s.puff(p, STEAM, (0.8 + 1.7 * u) * a, i, u, 1.)
    }
    s.halo([-0.1, 1.15, 3.4], AMBER, 1.5, a * 0.55);
    motes(s, [-0.1, 1., 3.4], 0.8, 1.6, 6, AMBER, a);
    s.light([-1.5, 2., 3.4], AMBER, 1.1 * a, 5.)
}
fn lodge(s: &mut Spot) {
    fire(s, [-0.79, 3.8, 2.95], 0.5, 0);
    fire(s, [4.32, 2.8, 2.7], 0.5, 7);
    motes(s, [0., 0.5, 3.5], 5.5, 2.6, 18, MOSS, s.h.a)
}
fn depot(s: &mut Spot) {
    let a = s.h.a;
    chimney(s, [0.74, 6., -1.84], 1., 0);
    s.halo([0.68, 2.28, -3.6], LAMP, 1.5, a * 0.6);
    let p = [1.58 + 0.12 * (s.h.t * 1.4).sin(), 2.46, 3.15];
    s.glow(p, LAMP, 0.24, a * 1.8, 1.);
    s.halo(p, LAMP, 1.9, a * 0.6);
    s.light([1.58, 2.4, 3.4], LAMP, 1.1 * a, 4.5);
    motes(s, [1., 0.4, 2.5], 5., 2.4, 12, MOSS, a)
}
fn palace(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    // The drowned windows answer one another from tower to tower.
    let windows =
        [[-1.56, 8.52, -3.2], [-5.3, 7.98, -4.4], [-4.79, 7.63, -3.8], [-7.75, 1.15, -3.56], [-7.6, 1.09, -1.68]];
    for (k, p) in windows.into_iter().enumerate() {
        s.halo(p, SEA, 2.3, a * 0.42 * breath(t * 0.9 - k as f32 * 1.2))
    }
    s.halo([-0.15, 7.96, -1.7], GOLD, 1.7, a * 0.4 * breath(t * 1.1));
    for i in 0..3 {
        let u = wrap(t * 0.5 + i as f32 / 3.);
        let p = [0.1 * i as f32 - 0.2, 8.6 + u * 1.6, -1.8];
        s.thread(p, [0., 1.6, 0.], 0.36, SEA, 0.6 * a * (PI * u).sin(), i)
    }
    // Sea mist comes down the great stair.
    for i in 0..s.half(10) {
        let u = wrap(t * 0.09 + i as f32 / 10.);
        let p = [(dice(i, 91) - 0.5) * 3.4, 3.2 * (1. - u) + 0.5, 2.6 + 4.6 * u];
        s.puff(p, SPRAY, (1.7 + 1.8 * u) * a, i, u, 0.55)
    }
    motes(s, [0., 1., 3.], 6.5, 7.5, 20, SEA, a);
    s.light([-0.5, 5., 3.5], SEA, 1.3 * a, 9.)
}
fn spring(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let stones = [[-4.5, 2.05, -0.4], [4.45, 2.05, -0.4], [-2.56, 1.8, 3.42], [2.48, 1.84, 3.42]];
    for (k, p) in stones.into_iter().enumerate() {
        s.halo(p, SEA, 1.1, a * 0.6 * breath(t * 1.4 + k as f32 * 1.6));
        s.glow(p, SEA, 0.24, a * 1.4, 1.6)
    }
    s.halo([0., 7.15, -3.4], PEARL, 2.2, a * 0.4 * breath(t));
    motes(s, [0., 1.2, 0.], 4., 5.5, 18, PEARL, a);
    s.light([0., 2.4, 3.], SEA, 1.2 * a, 7.)
}
fn temple(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let lamps = [[4.71, 4., -1.05], [2.21, 4.75, -2.85], [-1.07, 4.95, -3.15], [-4.13, 3.65, -0.25]];
    for (k, p) in lamps.into_iter().enumerate() {
        s.halo(p, SEA, 1.2, a * 0.6 * breath(t * 1.6 + k as f32));
        s.glow(p, SEA, 0.24, a * 1.6, 1.7)
    }
    // Light climbs the ribs of the pearl and goes out at its crown.
    for k in -2..=2 {
        let u = wrap(t * 0.2 + dice(k + 2, 71));
        let (lift, lean) = (u * PI / 2.).sin_cos();
        let p = [k as f32 * 1.25 * lean, 5.4 + 3.4 * lift, -1.7 - 1.5 * (1. - u)];
        s.glow(p, PEARL, 0.26, a * 1.5 * (PI * u).sin(), 1.8);
        s.halo(p, SEA, 1.6, a * 0.42 * (PI * u).sin())
    }
    s.halo([0.07, 7.4, -2.6], PEARL, 5., a * (0.1 + 0.08 * breath(t * 0.8)));
    creep(s, [0.6, 0., -3.], 4.5, -3., SPRAY, a);
    motes(s, [0.3, 0.6, -3.2], 4.6, 5.5, 16, SEA, a);
    s.light([0.6, 2.8, -4.2], SEA, 1.2 * a, 6.)
}
fn vault(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    // The compass on the lock: a needle of light goes round, and its stone answers when it passes north.
    let turn = t * 0.8;
    let c = [0., 2.59, -4.3];
    for i in 0..7 {
        let (sn, cs) = (turn - i as f32 * 0.09).sin_cos();
        s.glow(add(c, [sn * 1.5, cs * 1.5, 0.]), GOLD, 0.24, a * (1. - i as f32 / 7.) * 1.4, 1.)
    }
    s.halo(c, SEA, 1.8, a * (0.4 + 0.6 * turn.cos().max(0.).powi(8)));
    for d in [-1., 1.] {
        s.halo([d * 1.51, 6., -2.4], SEA, 2.8, a * 0.36 * breath(t * 0.9 + d))
    }
    s.glow([0., 7.95, -0.55], GOLD, 0.3, a * breath(t * 1.4), 1.8);
    creep(s, [0., 0., -4.4], 4., -2.8, SPRAY, a);
    motes(s, [0., 0.5, -4.6], 3.6, 4.5, 12, GOLD, 0.8 * a);
    s.light([0., 2.6, -5.2], SEA, 1.1 * a, 5.5)
}
/// The web game lets the foot of this path hang two metres before the stone. Here it keeps to the face.
fn stele(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    let scroll =
        [[0., 0.6, 1.7], [0.1, 2.2, 1.55], [-0.42, 3.71, 1.3], [0.35, 4.9, 1.], [-0.4, 5.88, 0.85], [0., 7., 0.5]];
    run(s, &scroll, t * 0.16, SEA, s.few(6, 3));
    s.halo(scroll[4], SEA, 1.9, a * 0.42 * breath(t * 1.2));
    s.halo([0., 3.27, 1.45], [1.2, 0.06, 0.08], 1.7, a * 0.4 * breath(t * 1.2 + 2.));
    creep(s, [0., 0., 1.6], 3., 2.4, SPRAY, a);
    motes(s, [0., 0.5, 1.6], 2.4, 6.5, 14, SEA, a);
    s.light([0., 3., 3.], SEA, a, 5.5)
}
fn ruin(s: &mut Spot) {
    fire(s, [-0.35, 3.15, 0.35], 0.42, 0)
}
fn mine(s: &mut Spot) {
    let (t, a) = (s.h.t, s.h.a);
    for (k, p) in [[-0.32, 2.27, 0.65], [0.88, 1.02, 0.88], [-0.87, 0.81, 0.63]].into_iter().enumerate() {
        let k = k as f32;
        s.glow(p, GOLD, 0.34, a * wink(t * 1.1 + k * 2.1, 12) * 2., 1.8);
        s.halo(p, GOLD, 0.9, a * 0.24 * breath(t + k))
    }
    s.halo([-0.1, 0.8, 0.7], LAMP, 1.3, a * 0.24);
    s.light([-0.1, 0.9, 1.2], LAMP, 0.8 * a, 3.)
}
fn lumber(s: &mut Spot) {
    let a = s.h.a;
    s.halo([0., 0.95, 1.2], LAMP, 1., a * 0.5 * breath(s.h.t * 2.1));
    s.glow([0., 1.1, 1.3], LAMP, 0.13, a * 1.6, 1.);
    motes(s, [0., 0.4, 1.2], 2., 1.2, 7, LAMP, 0.6 * a)
}
fn trap(s: &mut Spot) {
    // Grit runs out of the net whenever the ropes give.
    for i in 0..s.half(7) {
        let u = wrap(s.h.t * 0.45 + dice(i, 81));
        s.puff([(dice(i, 82) - 0.5) * 0.7, 1.2 - u * 1.1, 0.35], DUST, 0.18 + 0.4 * u * s.h.a, i, u, 1.)
    }
}
fn wreck(s: &mut Spot) {
    let a = s.h.a;
    creep(s, [0., -0.1, -0.2], 3.2, 1., SPRAY, 0.6 * a);
    motes(s, [0., 0.3, 0.], 1.8, 1.8, 9, GHOST, a);
    s.glow([1.81, 0.85, -0.35], GOLD, 0.3, a * wink(s.h.t * 1.3, 10) * 2., 1.8)
}
