//! The suspended waltz, the broken ribbon and rings of petals.
use super::*;

const RELEASE: f32 = 0.42;
const NEAR: f32 = 46.;
const ASH: [f32; 3] = [0.46, 0.42, 0.39];

/// The same falling petal must still be there when the last cut opens.
pub(super) fn hushed(t: f32) -> f32 {
    use waltz::*;
    t.min(STOPS) + (t - RUNS).max(0.)
}
/// The floor of the waltz and what hangs over it while time stands.
pub fn floor(s: &mut Storm, o: &Mark, a: f32) {
    let t = a + waltz::LAYS;
    let wilt = o.cut.map_or(1., |c| 1. - sat((a - c) * 3.));
    let wilt = wilt * (1. - sat((t - waltz::RUNS) / RELEASE));
    if wilt <= 0. {
        return;
    }
    let [x, _, z] = o.p;
    let slow = hushed(t);
    let near = away(s.eye, o.p) * s.lens < NEAR;
    let age = slow - waltz::LAYS;
    // Beads that were rising to her hand when time stopped, and petals that were falling.
    for i in 0..if near { 90 } else { 24 } {
        let j = o.seed + i * 3;
        let own = age - 0.39 * dice(j, 1);
        if own > 0. {
            let (dx, dz) = turned(dice(j, 2) * TAU, o.size * dice(j, 3).sqrt());
            let y = s.floor(x + dx, z + dz) + (6. + 12. * dice(j, 4)) * own;
            let size = (0.25 + 0.5 * dice(j, 5).powi(2)) * sat(own * 6.) * wilt;
            let flow = if (waltz::STOPS..waltz::RUNS).contains(&t) { 0.6 } else { 9. };
            s.gore([x + dx, y, z + dz], [0., flow, 0.], size, 0.9);
            if near && i % 3 == 0 {
                let p = [x + dx + own, y - own * 3., z + dz];
                s.puff(p, size * 2.2, j, sat(own + 1. - wilt), ASH)
            }
        }
    }
    for i in 0..if near { 56 } else { 12 } {
        let j = o.seed + i * 11;
        let own = age + 0.2;
        let turn = dice(j, 1) * TAU + own * 0.4;
        let (dx, dz) = turned(turn, o.size * dice(j, 2).sqrt());
        let low = s.floor(x + dx, z + dz);
        let y = low + 7. + 17. * dice(j, 3) - 6. * own + 0.4 * (own * 5. + i as f32).sin();
        let long = (1.5 + 1.2 * dice(j, 4)) * sat(age * 3.) * wilt;
        let f = i as f32;
        let own =
            Petal { yaw: turn * 3., open: own * 3.4 + f, long, wide: long, heat: 0.25, twist: own * 2. + f, belly: 0. };
        s.petal([x + dx, y.max(low + 0.2), z + dz], own)
    }
}
#[test]
fn suspended_until_the_release() {
    use waltz::*;
    assert_eq!(hushed(STOPS), hushed(SNAP));
    assert_eq!(hushed(SNAP), hushed(RUNS));
    assert!((hushed(RUNS + RELEASE) - STOPS - RELEASE).abs() < 1e-6);
}
/// Petals laid out on the ground from the middle outwards: how many, how far out, how long, how far open, how late.
const RINGS: [[f32; 5]; 4] =
    [[5., 1.5, 9., 0.75, 0.], [8., 5., 11.5, 1.12, 0.04], [11., 10.5, 13., 1.36, 0.08], [15., 16.5, 13.5, 1.42, 0.12]];
/// Time runs on: all the white lines open at once, and where she danced there lies a rose. Its path: where she came
/// from, and where each of them stood.
pub fn encore(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    victims(s, o, a);
    // The ribbon goes to pieces where it hangs.
    let f = Floor { x, z, fx: o.path[0], fz: o.path[1] };
    let b = a - 0.04;
    if b > 0. && b < 1.3 {
        for i in 0..64 {
            let j = o.seed + i * 7;
            let [px, high, pz] = f.tip(1. + (waltz::ENDS - 1.) * (i as f32 + dice(j, 1)) / 64.);
            let turn = dice(j, 2) * TAU;
            let (dx, dz) = turned(turn, 9. * spent(b * 2.));
            let (qx, qz) = (px + dx, pz + dz);
            let y = (s.floor(px, pz) + high + 4. * b - 9. * b * b).max(s.floor(qx, qz) + 0.2);
            let long = (1.6 + 1.6 * dice(j, 3)) * sat((1.3 - b) * 2.5);
            let (open, heat) = (b * 6. + i as f32, 0.8 * (-b * 3.).exp());
            s.petal([qx, y, qz], Petal { yaw: turn, open, long, wide: long, heat, twist: i as f32, belly: 0. })
        }
    }
    for (k, [n, r, long, open, wait]) in RINGS.into_iter().enumerate() {
        let b = a - wait;
        let grown = spent(sat(b / 0.3) * 4.) * (1. - sat((b - 1.3) / 0.7));
        if b <= 0. || grown <= 0. {
            continue;
        }
        for i in 0..n as i32 {
            let turn = (i as f32 + 0.5 * (k % 2) as f32) / n * TAU + k as f32 * 0.4;
            let (dx, dz) = turned(turn, r);
            let p = [x + dx, s.floor(x + dx, z + dz) + 1.3 - 0.1 * k as f32, z + dz];
            let own = Petal {
                yaw: turn + PI,
                open: open * (0.35 + 0.65 * spent(b * 6.)),
                long: long * grown,
                wide: long * 0.85 * grown,
                heat: 0.9 * (-b * 3.).exp() + 0.15,
                twist: 0.,
                belly: 1.2,
            };
            s.petal(p, own)
        }
    }
    s.haze([x, y + 2., z], a, 16, o.size * 1.3, 2.6, o.seed);
    s.spill(x, z, o.size * 0.95, o.seed, 0.05 + a / 6.5)
}
fn victims(s: &mut Storm, o: &Mark, a: f32) {
    let men = &o.path[2..];
    let n = men.len() as i32 / 2;
    for (i, at) in men.chunks(2).enumerate() {
        let i = i as i32;
        let p = [at[0], s.floor(at[0], at[1]) + 3.2, at[1]];
        let flash = 1. - a / 0.13;
        if flash > 0. {
            s.slit([at[0], at[1]], 0., false, i, 1.3 + a * 9., 3. * flash)
        }
        let few = if n > 30 { 2 } else { 5 };
        s.petals(p, a, Storms { n: few, r: 0.6, high: 2.5, long: 3.4, speed: 13. }, o.seed + i * 13);
        s.spray(p, a, Fragments { n: 9, speed: 14., size: 0.8 }, o.seed + i * 17, None);
        if i % 2 == 1 {
            s.chips(p, a, 4, 12., 1.7, o.seed + i * 29)
        } else {
            s.crown([at[0], at[1]], a, 1.3, 6. + 3. * dice(i, 2), o.seed + i, 2.5)
        }
    }
}
/// The threads bite: one splash for each.
pub fn strings(s: &mut Storm, o: &Mark, a: f32) {
    for (i, at) in o.path.chunks(2).enumerate() {
        let p = [at[0], s.floor(at[0], at[1]) + 1.8, at[1]];
        let j = o.seed + i as i32 * 9;
        s.spray(p, a - 0.05, Fragments { n: 6, speed: 7., size: 0.5 }, j, None);
        // What runs down them falls beside their feet, more here and hardly any there.
        let (dx, dz) = turned(dice(j, 2) * TAU, 1.3 * dice(j, 3));
        s.spill(at[0] + dx, at[1] + dz, 0.5 + 1.5 * dice(j, 4).powi(2), j, a / 5.)
    }
}
