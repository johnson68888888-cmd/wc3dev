//! The final rupture, its eye and the forks of lightning.
use super::*;

/// Everything to the rim cracks, in clumps, and lets go of what lived in it: torn strands of soul shoot up.
pub(super) fn nova(k: &mut Kit, p: P3, r: f32, age: f32, seed: i32) {
    const RUN: f32 = 0.42;
    let down = sunk(age);
    k.jolt([p[0], p[2], 1. * (-age * 4.5).exp()]);
    k.light(add(p, [0., 2.4, 0.]), DOOM_LAMP, 120. * (-age * 3.).exp() + 5. * (1. - down), r * 1.7);
    for i in 0..9 {
        let q = k.around(p, i as f32 * 2.399, r * 0.34 * (i as f32).sqrt(), 0.);
        let own = age - i as f32 * 0.045;
        if own > 0. {
            k.strike(q[0], q[2], r * 0.34, DRY, 1. - down)
        }
    }
    fractures(k, p, r, age, seed);
    for i in 0..k.many(120, 56) {
        let id = i + seed * 173;
        let turn = i as f32 * 2.39996 + dice(id, 61) * 0.6;
        let far = r * (0.12 + 0.86 * ((i as f32 + dice(id, 62)) / k.many(120, 56) as f32).sqrt()).min(0.97);
        let own = age - far / r * RUN - 0.06 * dice(id, 63);
        if own <= 0. {
            continue;
        }
        let surge = 0.5 + 0.5 * (turn * 3. + far * 0.6).sin() * (turn * 2. + seed as f32).sin();
        let size = rare(id, 64) * (0.3 + surge);
        let q = k.around(p, turn, far, 0.);
        let up = heave(own / 0.18) * (1. - down);
        let heat = 1.2 * (-own * 1.5).exp();
        let shape = [0.3 + 1.25 * size, 0.45 + 2.3 * size];
        plate(k, q, turn, shape, [up, 0.35 + 0.6 * dice(id, 65)], mul(DOOM_SEAM, heat), id);
        if i % 6 == 1 {
            wrung(k, q, own - 0.05, 3.4 + 4.6 * surge, id, [DOOM, DOOM_PALE])
        }
        if i % 11 == 3 {
            k.debris(q, 1.3, own, id % 97, 0., true)
        }
    }
    let front = r * sat(age / RUN);
    for i in 0..if age < RUN + 0.3 { k.many(46, 22) } else { 0 } {
        let n = i as f32;
        let q = k.around(p, n * 2.399, front * (0.9 + 0.12 * noise(n)), 0.3 + 0.7 * noise(n + 3.));
        k.dust(q, 1.6 + 1.4 * noise(n + 8.), n, sat(age / (RUN + 0.3)), ASH)
    }
    k.billow(p, age, r * 1.08, ASH);
    verdict(k, p, r, age, seed)
}
fn fractures(k: &mut Kit, p: P3, r: f32, age: f32, seed: i32) {
    // One great break runs from under him to the rim; lesser ones branch off where it bends.
    k.fault(p, age * 0.5, r * 0.98, DOOM_VEIN, seed as f32);
    k.fault(p, age * 0.62, r * 0.6, DOOM_VEIN, seed as f32 + 1.1);
    for i in 0..3 {
        let id = i + seed * 5;
        let own = age - 0.16 - 0.05 * i as f32;
        if own > 0. {
            let q = k.around(p, i as f32 * 2.1 + dice(id, 66), r * (0.45 + 0.2 * dice(id, 67)), 0.);
            k.fault(q, own * 0.6, r * (0.2 + 0.16 * dice(id, 68)), DOOM_VEIN, id as f32)
        }
    }
}
/// The eye sinks into him while bolts leap from it all over the broken field.
fn verdict(k: &mut Kit, p: P3, r: f32, age: f32, seed: i32) {
    let t = age / 1.64;
    let left = 1. - (1.32 * t).powi(3);
    if left <= 0. {
        return;
    }
    let eye = add(p, [0., EYE.0 - (t * 1.35).min(1.).powi(4) * 5.4, 0.]);
    k.doom(eye, EYE.1 * left, 1.);
    let beat = (age * 16.).floor() as i32;
    for i in 0..k.many(6, 3) {
        let n = beat + i * 13 + seed;
        let turn = i as f32 * TAU / 6. + 0.7 * dice(n, 71) + i as f32;
        let q = k.around(p, turn, r * (0.35 + 0.58 * dice(n, 72)), 0.05);
        let glow = (0.6 + 0.4 * dice(n, 74)) * left;
        fork(k, eye, q, n, 0.15, glow);
        k.halo(add(q, [0., 0.3, 0.]), 0.8, DOOM, 0.9 * glow);
        for j in 0..k.many(4, 1) {
            let a = turn + j as f32 * 1.7 + dice(n, 75) * 2.;
            let run = k.around(q, a, 0.9 + 1.7 * dice(n + j, 76), 0.06);
            fork(k, q, run, n * 5 + j, 0.05, glow * 0.8)
        }
    }
}
/// A bolt from `a` to `b` that is another one the next moment: a thin white heart in a violet breath, with limbs.
pub(super) fn fork(k: &mut Kit, a: P3, b: P3, seed: i32, wide: f32, power: f32) {
    let long = far(a, b);
    let way = unit(less(b, a));
    let (x, y) = (beside(way), cross(way, beside(way)));
    let bend = |f: f32| {
        let mut p = mix(a, b, f);
        for (step, share) in [(3., 0.1), (7., 0.055), (17., 0.026), (41., 0.011)] {
            let at = f * step;
            let (n, u) = (at.floor() as i32 + step as i32 * 31, at.fract());
            let side = |c: i32| (dice(seed + n, c) * (1. - u) + dice(seed + n + 1, c) * u - 0.5) * 2.;
            let gain = long * share * (f * PI).sin().max(0.).sqrt();
            p = add(p, add(mul(x, side(81) * gain), mul(y, side(82) * gain)))
        }
        p
    };
    let n = k.many(26, 12);
    k.trail(&bend, n, wide * 3.6, ink(DOOM, 0.28 * power), 0.35);
    k.trail(&bend, n, wide, ink(DOOM, 1.5 * power), 0.3);
    k.trail(&bend, n, wide * 0.36, ink([1.5, 1.3, 2.1], power), 0.3);
    if wide < 0.1 {
        return;
    }
    for i in 0..k.many(3, 1) {
        let root = bend(0.25 + 0.5 * dice(seed + i, 83));
        let out = add(mul(x, dice(seed + i, 84) - 0.5), add(mul(y, dice(seed + i, 85) - 0.5), mul(way, 0.7)));
        fork(
            k,
            root,
            add(root, mul(unit(out), long * (0.16 + 0.2 * dice(seed + i, 86)))),
            seed + i * 7 + 3,
            0.055,
            power * 0.6,
        )
    }
}
