//! The gate falls and the dead rise along the road.
use super::*;

pub(super) fn citadel(s: &mut Storm, o: &Mark, a: f32) {
    const GIVES: f32 = 0.38;
    const LIES: f32 = 0.72;
    const BREAKOUT: f32 = 2.6;
    const SLAM: f32 = 3.17;
    let (gx, gz) = o.from(16.5, 0., 0.);
    s.thud(gx, gz, a, GIVES, 0.05);
    s.thud(gx, gz, a, LIES, 0.07);
    s.thud(gx, gz, a, BREAKOUT, 0.1);
    let since = a - GIVES;
    if since > 0. && since < 1.1 {
        for i in 0..26 {
            let (x, z) = o.from(15.8 + spent(since * 4.) * 5. * dice(i, 1), (dice(i, 2) - 0.5) * 6.4, 0.);
            let y = s.floor(x, z) + 0.6 + 8. * dice(i, 3) * (1. - since * 0.5);
            s.clod([x, y, z], 1.4 + since * 2.6, i, 0.05 + since * 0.8, CLOD)
        }
    }
    let (x, z) = o.from(21.5, 0., 0.);
    s.hurl([x, z], 3., a - LIES, Fragments { n: 12, speed: 8., size: 0.9 }, 77);
    let strain = sat((a - 1.1) / 1.5).powf(1.5);
    if a > 1.1 && a < BREAKOUT {
        // Mortar runs out of every joint.
        for i in 0..54 {
            if dice(i, 1) > 0.25 + strain {
                continue;
            }
            let u = (a * (1.3 + dice(i, 2)) + dice(i, 3)).fract();
            let (x, z) = o.from(18. + 0.8 * dice(i, 4) + u * 0.8, (dice(i, 5) - 0.5) * 15., 0.);
            let y = 2. + 14. * dice(i, 6) - 8. * u * u;
            if y < 0.2 {
                continue;
            }
            let p = [x, s.floor(x, z) + y, z];
            s.clod(p, 0.5 + 1.1 * u, i, 0.12 + 0.8 * u, if i % 3 > 0 { CLOD } else { BONE });
            if i % 2 > 0 {
                s.from(x, z, i);
                s.rubble(Relic::Rock, p, [0.16 + 0.34 * dice(i, 7); 3], [i as f32, u * 7., u * 5. + i as f32], 0.)
            }
        }
    }
    breakout(s, o, a - BREAKOUT);
    avenue(s, o, a - SLAM)
}
fn breakout(s: &mut Storm, o: &Mark, b: f32) {
    if b > 0. {
        masonry(s, o, b, [15., 9., 8.], 34, 31);
        if b < 2.6 {
            for i in 0..70 {
                let side = (dice(i, 1) - 0.5) * 2.;
                let run = spent(b * 3.4) * (5. + 11. * dice(i, 2));
                let (x, z) = o.from(16. + run, side * (6. + run * 0.7), 0.);
                let y = s.floor(x, z) + 1. + 15. * dice(i, 3) * (-b * 1.3).exp();
                s.clod([x, y, z], 1.6 + b * 2.6, i, 0.04 + b * 0.37, if i % 4 > 0 { CLOD } else { BONE })
            }
        }
        for (k, side) in [-4., 0., 4.].into_iter().enumerate() {
            let (x, z) = o.from(18., side, 0.);
            s.hurl([x, z], 1.5, b, Fragments { n: 12, speed: 13., size: 1.7 }, 900 + k as i32 * 40)
        }
        for i in 0..40 {
            let (v, lift) = (6. + 13. * dice(i, 4), 4. + 9. * dice(i, 5));
            let y = 6. * dice(i, 6) + lift * b - 10. * b * b;
            if y > -0.3 {
                let (x, z) = o.from(17. + v * b, (dice(i, 7) - 0.5) * (9. + 14. * b), 0.);
                let (q, c) = (b * (6. + 6. * dice(i, 8)) + i as f32).sin_cos();
                let p = [x, s.floor(x, z) + y, z];
                s.shard_of(p, [c, q, 0.4], 0.8 + 1.4 * dice(i, 9), (i % 4) as usize)
            }
        }
    }
}
/// Two rows of ribs break out along the forecourt, bow over it and fall to pieces.
fn avenue(s: &mut Storm, o: &Mark, b: f32) {
    if b <= 0. || b > 4. {
        return;
    }
    let (sn, cs) = o.yaw.sin_cos();
    for i in 0..16 {
        let (k, side) = ((i >> 1) as f32, if i % 2 > 0 { 1. } else { -1. });
        let t = b - 0.05 - k * 0.07;
        if t <= 0. {
            continue;
        }
        let (x, z) = o.from(24. + k * 3.5 + dice(i, 1), side * (8.6 + 1.2 * dice(i, 2)), 0.);
        let up = spent(t * 11.);
        let bow = 0.5 * (t * 1.6).min(1.).powi(2);
        let curl = [-0.42 + 0.2 * bow, 0.25 + 0.3 * bow, 0.35 + 0.35 * bow, 0.4 + 0.3 * bow];
        let y = s.floor(x, z);
        let inward = [cs * side, 0., -sn * side];
        let root = [x, y - 7. * (1. - up) - 0.4, z];
        s.finger(root, [0., 1., 0.], inward, 1.55 + 0.45 * dice(i, 3), curl, t - 1.7 - 0.06 * k);
        if t < 1.5 {
            s.hurl([x, z], 0.5, t, Fragments { n: 4, speed: 9., size: 1.2 }, 1200 + i * 30);
            for n in 0..4 {
                let (dx, dz) = turned(n as f32 * 2.4, spent(t * 5.) * (1. + 2. * dice(i, n + 5)));
                let at = [x + dx, s.floor(x + dx, z + dz) + 0.5 + t, z + dz];
                s.clod(at, 1. + 1.8 * t, i * 7 + n, 0.06 + t * 0.6, if n % 2 > 0 { CLOD } else { BONE })
            }
        }
    }
}
