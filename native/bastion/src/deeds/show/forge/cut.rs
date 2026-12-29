//! What tears the ground open in lines: the claws of light, and the one sword. Its sides heave up in ranks, the gap
//! stands open on the night, erupts from his feet to its far end, and claps shut.
use super::super::Curtain;
use super::*;
use crate::deeds::show::forms::{Life, Stamp};
use crate::deeds::sky::Verdict;
/// How far before him the claws go in, metres.
const ARM: f32 = 8.6;

/// The three furrows, each a line of ground stood on edge that runs out ahead of the claws. Path: which hand.
pub fn maul(s: &mut Storm, n: &Mark, a: f32) {
    let side = n.path[0];
    let (dx, dz) = n.way();
    let (x, z) = (n.p[0] + dx * ARM, n.p[2] + dz * ARM);
    if a < 0.1 {
        s.glow([x, n.p[1] + 1., z], 7., STARLIGHT, 1.1 * fade(a, 0.09))
    }
    crash(s, x, z, n.seed, a);
    for k in -1..2 {
        let turn = n.yaw + k as f32 * 0.2 - side * 0.05;
        lane(s, n, a, n.seed + (k + 1) * 31, turn)
    }
    Debris { rocks: 26, size: 0.6, speed: 12., heat: 0. }.scatter(s, [x, z], a, n.seed, (22, 13.))
}
/// The weight of it: the ground jumps round the claw at once, slabs on edge and a wave of dust shoved low outwards.
fn crash(s: &mut Storm, x: f32, z: f32, seed: i32, a: f32) {
    if a < 0.08 {
        s.scorch([x, z], 3.6, [1., 1., 0.], 1.)
    }
    let ring = Curtain {
        x,
        z,
        yaw: 0.,
        rx: 3.,
        rz: 3.,
        high: 3.6,
        out: 2.6,
        age: a,
        rise: 0.09,
        hang: 0.08,
        fall: 0.3,
        seed: seed as f32,
    };
    s.wall(Melt::Night, ring, 0.);
    for i in 0..11 {
        let j = seed + 400 + i;
        let turn = i as f32 / 11. * TAU + dice(j, 1) * 0.4;
        let (c, d) = turn.sin_cos();
        let r = 3.6 + dice(j, 2);
        s.crust(Stamp([x + c * r, z + d * r], 2.6 + 1.6 * dice(j, 3), turn), Life(a, 0.42), j);
        let far = 3.4 + 7. * out3(a * 1.7);
        let p = [x + c * far, s.floor(x, z) + 0.7 + a, z + d * far];
        s.dust(p, 2.2 + a * 3.4, j, 0.04 + a * 0.85)
    }
}
fn lane(s: &mut Storm, n: &Mark, a: f32, seed: i32, turn: f32) {
    let (c, d) = turn.sin_cos();
    for i in 0..9 {
        let v = i as f32 / 8.;
        let j = seed + i;
        // It opens outwards from where the claws went in.
        let t = a - 0.16 * v;
        if t < 0. {
            continue;
        }
        let r = 4. + (n.size - 4.) * v;
        let (x, z) = (n.p[0] + c * r, n.p[2] + d * r);
        let y = s.floor(x, z);
        if t < 0.1 {
            s.scorch([x, z], 1.2, [1., 1., 0.], 1.)
        }
        let flank = if i % 2 == 1 { 1. } else { -1. };
        let size = (1.5 + 1.5 * dice(j, 1)) * (1. - 0.45 * v);
        let out = (-c * flank).atan2(d * flank) + dice(j, 2) - 0.5;
        s.crust(Stamp([x + d * flank * 0.9, z - c * flank * 0.9], size, out), Life(t, 0.3 + 0.2 * dice(j, 3)), j);
        s.dust([x, y + 0.6 + t * 1.6, z], 1.7 + t * 2.8, j, 0.08 + t * 0.7);
        let b = a - 0.42 - 0.09 * v;
        if i % 2 == 1 || !(0. ..=0.8).contains(&b) {
            continue;
        }
        // The furrow bursts: a low ragged wall of blue melt along it, and light under it.
        let k = 1. - 0.4 * v;
        let wall = Curtain {
            x,
            z,
            yaw: turn,
            rx: 0.7 * k,
            rz: 1.9 * k,
            high: 4.6 * k,
            out: 1.7 * k,
            age: b,
            rise: 0.1,
            hang: 0.12,
            fall: 0.38,
            seed: j as f32,
        };
        s.wall(Melt::Night, wall, 0.);
        if b < 0.25 {
            s.glow([x, y + 1., z], 5. * k, BLUE, 1.1 * fade(b, 0.2))
        }
    }
}
/// One of the cuts: its way, seconds since the sword went through, and its own share of chance.
struct Cut {
    yaw: f32,
    a: f32,
    key: i32,
}
impl Cut {
    /// `u` -1..1 along it, `off` metres to its side.
    fn spot(&self, n: &Mark, u: f32, off: f32) -> (f32, f32) {
        let (dx, dz) = self.yaw.sin_cos();
        let l = u * n.size * 0.5;
        (n.p[0] + dx * l + dz * off, n.p[2] + dz * l - dx * off)
    }
}
fn split(s: &mut Storm, n: &Mark, cut: &Cut, w: &Verdict) {
    let a = cut.a;
    if a <= 0. {
        return;
    }
    banks(s, n, cut, w);
    // The night comes up out of it: at the stroke along the whole cut, later in eight great bursts one after another.
    let wall = Curtain { yaw: cut.yaw, seed: (n.seed + cut.key) as f32, ..Curtain::default() };
    let along = Curtain { x: n.p[0], z: n.p[2], rx: 0.9, rz: n.size * 0.48, high: 4.2, out: 1.5, age: a, ..wall };
    s.wall(Melt::Night, Curtain { rise: 0.08, hang: 0.06, fall: 0.3, ..along }, 0.1);
    for i in 0..8 {
        let j = n.seed + cut.key + i * 17;
        let b = a - w.bursts - i as f32 * 0.065;
        if !(0. ..=1.3).contains(&b) {
            continue;
        }
        let (x, z) = cut.spot(n, (i as f32 + 0.5) / 4. - 1., 0.);
        let high = 8.5 + 4.5 * dice(j, 1);
        let jet = Curtain { x, z, rx: 1.5, rz: 2.3, high, out: 3.1, age: b, seed: j as f32, ..wall };
        s.wall(Melt::Night, Curtain { rise: 0.11, hang: 0.16, fall: 0.5, ..jet }, 0.);
        s.glow([x, n.p[1] + 2., z], 9., BLUE, 1.4 * fade(b, 0.28));
        if b < 0.09 {
            s.scorch([x, z], 3.4, [1., 1., 0.], 1.)
        }
        Debris { rocks: 9, size: 0.7, speed: 14., heat: 0. }.scatter(s, [x, z], b, j, (9, 15.));
        for k in 0..3 {
            let p = [x + 2. * (dice(j, k) - 0.5), n.p[1] + 1.5 + b * 5., z];
            s.dust(p, 2.6 + b * 4., j + k, 0.12 + b * 0.7)
        }
    }
    // Shut: dirt is squeezed out of the whole seam to both sides.
    let c = a - w.shuts;
    if (0. ..=1.).contains(&c) {
        for i in 0..30 {
            let off = if i % 2 == 1 { 1. } else { -1. } * (0.8 + 8. * out3(c * 2.4));
            let (x, z) = cut.spot(n, ((i / 2) as f32 + 0.5) / 7.5 - 1., off);
            s.dust([x, s.floor(x, z) + 0.8 + c * 1.6, z], 2.6 + c * 4., i + cut.key, 0.04 + c * 0.85)
        }
    }
}
/// Path: 1 when a second cut crosses it.
pub fn cleft(s: &mut Storm, n: &Mark, a: f32, w: &Verdict) {
    let crossed = n.path[0] > 0.;
    let shut = way(a, w.shuts - 0.12, w.shuts).powi(2);
    let half = 3.6 * out3(a * 9.) * (1. - shut);
    let heat = 0.55 + 1.4 * fade(a, 0.4) + 0.8 * way(a, w.bursts - 0.25, w.bursts) + 1.2 * shut;
    if half > 0.02 {
        let second = if crossed && a > 0.2 { 1. } else { 0. };
        s.lay(Sheet::Chasm, n.p[0], n.p[2], n.yaw, n.size, [half, heat, second])
    }
    let first = Cut { yaw: n.yaw, a, key: 0 };
    split(s, n, &first, w);
    if crossed {
        split(s, n, &Cut { yaw: n.yaw + std::f32::consts::FRAC_PI_2, a: a - 0.2, key: 97 }, w)
    }
    if a < 0.2 {
        let ends = [-1., 1.].map(|u| {
            let (x, z) = first.spot(n, u, 0.);
            [x, n.p[1] + 0.8, z]
        });
        s.beam(ends[0], ends[1], 3.4 * fade(a, 0.2), STARLIGHT, n.seed as f32, a / 0.2)
    }
}
fn banks(s: &mut Storm, n: &Mark, cut: &Cut, w: &Verdict) {
    let a = cut.a;
    let (dx, dz) = cut.yaw.sin_cos();
    // The sides, thrown over like turf: the rank at the lip highest.
    let ranks = [(3.9, 12, 4.6, 0.), (6.4, 10, 3.8, 0.07), (8.8, 8, 2.6, 0.14)];
    for (k, (off, many, big, late)) in ranks.into_iter().enumerate() {
        for i in 0..many * 2 {
            let side = if i % 2 == 1 { 1. } else { -1. };
            let j = n.seed + cut.key + k as i32 * 53 + i;
            let u = ((i / 2) as f32 + 0.3 + 0.4 * dice(j, 1)) / many as f32 * 2. - 1.;
            let taper = 1. - 0.55 * u.abs().powi(3);
            let (x, z) = cut.spot(n, u, side * off * (0.75 + 0.25 * taper) + 2. * (dice(j, 2) - 0.5));
            let b = a - late - 0.045 * (u + 1.);
            let stands = w.shuts - late - 0.2 + 0.25 * dice(j, 3);
            let turn = (-dx * side).atan2(dz * side) + 1.5 * (dice(j, 5) - 0.5);
            s.crust(Stamp([x, z], big * taper * (0.4 + 0.95 * dice(j, 4).powf(1.3)), turn), Life(b, stands), j);
            if i % 2 == k as i32 % 2 && b > 0. {
                s.dust([x, s.floor(x, z) + 0.8 + b * 1.6, z], 2.4 + b * 3., j, 0.06 + b * 0.55)
            }
        }
    }
}
