//! A corridor of ribs and vertebrae closes over the victims.
use super::*;

impl Kit {
    fn rib(&mut self, p: P3, inward: f32, [tall, thick]: [f32; 2], shut: f32, gore: f32, seed: i32) {
        if tall > 0.05 {
            self.visions[Vision::Rib as usize].bone(p, [thick, tall, tall], [inward, shut, 0.], gore, Some(seed))
        }
    }
}
/// The corridor runs from him to its end at `p`. Its ribs come up open, one pair after the other, and shut on the blow.
pub fn corridor(k: &mut Kit, p: P3, way: P3, long: f32, half: f32, age: f32) {
    const RUNS: f32 = 0.62;
    let side = beside(way);
    let yaw = way[0].atan2(way[2]);
    let pairs = ((long / 0.66).ceil() as i32).clamp(4, if k.solo { 17 } else { 9 });
    let shut = ease((age + 0.1) / 0.1);
    let strain = if (0. ..0.5).contains(&age) { 0.05 * (age * 60.).sin() * (-age * 9.).exp() } else { 0. };
    let at = |u: f32, off: f32| add(p, add(mul(way, (u - 1.) * long), mul(side, off)));
    for i in 0..pairs {
        let u = (i as f32 + 0.75) / pairs as f32;
        let t = age + (1. - u) * RUNS;
        if t <= -0.05 {
            continue;
        }
        for s in [-1., 1.] {
            let id = i * 2 + (s > 0.) as i32;
            let own = t - 0.05 * dice(id, 1);
            let gone = ease((age - 1.25 - 0.55 * dice(id, 2)) / 0.75);
            let up = (1. - (1. - sat(own / 0.15)).powi(3)) * (1. - gone);
            let q = at(u + 0.02 * (dice(id, 3) - 0.5), s * half * (1.02 + 0.12 * dice(id, 4)));
            let tall = (1.9 + 1.1 * u + 0.75 * rare(id, 5)) * (0.86 + 0.14 * shut);
            let foot = [q[0], k.floor(q[0], q[2]) - 0.3 - tall * 0.95 * (1. - up), q[2]];
            let away = yaw + if s > 0. { -PI * 0.5 } else { PI * 0.5 } + (dice(id, 6) - 0.5) * 0.34;
            let lean = -0.62 + (0.8 + 0.12 * dice(id, 7)) * shut + strain;
            k.rib(foot, away + PI, [tall, 0.85 + 0.5 * dice(id, 8) + 0.2 * u], lean, 0.12 + 0.32 * dice(id, 9), id);
            // The ground stands open round each root.
            for j in 0..3 {
                let n = id * 5 + j;
                let open = crate::deeds::show::horde::ground::swing(
                    own - 0.02 * j as f32,
                    1.5 - age.min(0.) + 0.5 * dice(n, 11),
                );
                let q = add(q, add(mul(side, s * (0.12 + 0.2 * j as f32)), mul(way, (j as f32 - 1.) * 0.36)));
                let size = 0.24 + 0.26 * dice(n, 12);
                let turn = away + (j as f32 - 1.) * 0.7;
                k.plate([q[0], q[2]], turn, [size * 1.2, size], [open * (0.5 + 0.5 * dice(n, 13)), 0.], n, [0., 0.35])
            }
            k.hurl(q, 0.2, own, Chunks { count: 4, power: 3.6, size: 0.22, seed: id + 9, wet: 0.2 });
            if i % 2 == 0 && own > 0. {
                k.dust(add(q, [0., 0.35 + own * 0.5, 0.]), 0.9 + own * 1.1, id as f32, own / 1.2, SOIL)
            }
        }
        spine(k, at(u - 0.02, 0.), yaw, t, age, i)
    }
    crush(k, p, half, age, at)
}
fn crush(k: &mut Kit, p: P3, half: f32, age: f32, at: impl Fn(f32, f32) -> P3) {
    if age < 0. {
        return;
    }
    k.jolt([p[0], p[2], 0.4 * (-age * 8.).exp()]);
    for i in 0..5 {
        let q = at(i as f32 / 4., 0.);
        k.strike(q[0], q[2], half * 0.95, 0.55, 1. - ease((age - 1.6) / 1.2));
        if i % 2 == 0 {
            pulse(k, add(q, [0., 1., 0.]), BLOOD, RED_LAMP, 0.7 * (-age * 9.).exp(), half * 1.2)
        }
        // Shut, it presses the blood out between its ribs.
        k.crown(q, [0.35, 1.3 + 0.7 * dice(i, 3), 0.9], age - 0.02 * i as f32, [0.08, 0.04, 0.38], i * 7 + 3)
    }
    for i in 0..k.many(38, 16) {
        let u = dice(i, 31);
        let v = [dice(i, 32) - 0.5, 0.35 + 0.65 * dice(i, 33), dice(i, 34) - 0.5];
        let y = 1.2 + 6. * v[1] * age - 8. * age * age;
        if y > 0. {
            let q = add(at(u, 0.), [v[0] * 5. * age, y, v[2] * 5. * age]);
            k.clot(q, [v[0] * 5., 6. * v[1] - 16. * age, v[2] * 5.], 0.04 + 0.13 * rare(i, 35), 2.)
        }
    }
}
/// Vertebrae down the middle: short thorns that lift the man off his feet.
fn spine(k: &mut Kit, p: P3, yaw: f32, t: f32, age: f32, i: i32) {
    let up = sat((t - 0.08) / 0.12) * (1. - ease((age - 1.1 - 0.4 * dice(i, 41)) / 0.7));
    for j in 0..3 {
        let id = i * 3 + j;
        let q = k.around(p, dice(id, 42) * TAU, 0.38 * dice(id, 43), -0.15);
        let tall = (0.35 + 0.75 * rare(id, 44)) * up;
        let r = 0.09 + 0.08 * dice(id, 45);
        k.bone(
            q,
            [r, tall, r],
            [yaw + dice(id, 46) * TAU, (dice(id, 47) - 0.5) * 0.7, (dice(id, 48) - 0.5) * 0.7],
            0.55,
        )
    }
}
