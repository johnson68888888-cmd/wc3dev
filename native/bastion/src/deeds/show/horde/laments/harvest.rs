//! The earth rises and souls are drawn into the ruby.
use super::*;

pub fn harvest(k: &mut Kit, p: P3, r: f32, u: f32, ruby: P3) {
    let to = less(ruby, p);
    let yaw = to[0].atan2(to[2]);
    k.heave(p, [0.2, r], 26, 0.42, Wave { age: u * 1.3, pace: 7., hold: 9., heat: 0., wet: 0., tip: 0.2 + 0.3 * u }, 5);
    for i in 0..k.many(30, 14) {
        let late = 0.45 * dice(i, 51);
        let f = sat((u - late) / (1. - late));
        let from = k.around(p, i as f32 * 2.4, r * (0.1 + 0.85 * dice(i, 52)).sqrt(), 0.);
        let high = (0.5 + 2.9 * dice(i, 53)) * f.powf(1.6);
        let pull = 0.16 * f * f * dice(i, 54);
        let wave = (u * 5. + i as f32).sin() * 0.06;
        let q = add(from, [to[0] * pull, high + wave, to[2] * pull]);
        let size = (0.06 + 0.24 * rare(i, 55)) * ease(f * 5.);
        k.lump(q, from, size, [i as f32, f * 2.4 + i as f32, f * 1.7], i, [0., 0.])
    }
    souls(k, p, r, u, ruby, yaw);
    for i in 0..k.many(10, 5) {
        let n = i as f32;
        let f = (u * 1.7 + noise(n)).fract();
        let q = k.around(p, n * 2.4, r * (1.05 - 0.5 * f) * (0.6 + 0.4 * noise(n + 3.)), 0.25 + 0.5 * f);
        k.dust(q, 0.9 + 0.8 * f, n + 60., 0.15 + 0.8 * f, mul(ASH, ease(u * 2.)))
    }
    pulse(k, ruby, BLOOD, RED_LAMP, (0.25 + 0.2 * (u * 30.).sin()) * ease(u * 2.) + 0.5 * ease((u - 0.7) / 0.3), 0.9)
}
fn souls(k: &mut Kit, p: P3, r: f32, u: f32, ruby: P3, yaw: f32) {
    for i in 0..k.many(12, 6) {
        let late = 0.04 + 0.5 * i as f32 / 12.;
        let t = (u - late) / 0.46;
        if !(0. ..1.).contains(&t) {
            continue;
        }
        let from = k.around(p, i as f32 * 2.4 + 1., r * (0.2 + 0.7 * dice(i, 61)), 0.);
        let sway = [(dice(i, 62) - 0.5) * 2.4, 0.9 * dice(i, 63), (dice(i, 64) - 0.5) * 2.4];
        // First it clings to the ground, then it is torn away faster and faster.
        let path = |f: f32| {
            let g = f * f * (1.5 - 0.5 * f);
            add(mix(from, ruby, g), mul(sway, (PI * g).sin()))
        };
        let way = less(path((t + 0.04).min(1.)), path(t));
        let flat = way[0].hypot(way[2]);
        let pitch = flat.atan2(way[1].max(0.001)) * ease(t * 2.);
        let near = 1. - 0.72 * t * t;
        k.wail(path(t), 1.65 * near, 1. + 1.1 * t, [yaw + 0.4 * sway[0], pitch, 0.], t);
        for j in 0..3 {
            // Shreds of it stay on the way.
            let w = j as f32 * 2.1 + i as f32;
            let strand = |f: f32| {
                let g = path(f);
                let r = 0.3 * (1. - f) + 0.05;
                add(g, [(w + f * 9.).sin() * r, (w * 1.7 + f * 7.).cos() * r, (w + f * 8.).cos() * r])
            };
            k.curve(&strand, [(t - 0.42).max(0.), t], 9, 0.045, ink(SOUL, 0.55), [0.1, 0.95])
        }
        k.vapour(path(t * 0.75), 1.5 * near, i as f32 * 1.9, 0.12 + t * 0.8, [0.1, 0.06, 0.17])
    }
}
/// The thread snaps: what hung in the air falls, the plates slam shut, and the ground is left grey.
pub fn harvested(k: &mut Kit, p: P3, r: f32, a: f32, seed: i32) {
    pulse(k, add(p, [0., 0.9, 0.]), SOUL, [0.12, 0.05, 0.6], 1.1 * (-a * 9.).exp(), 1.7);
    k.jolt([p[0], p[2], 0.42 * (-a * 7.).exp()]);
    k.strike(p[0], p[2], r * 0.95, 0.5, 1. - ease((a - 1.7) / 1.2));
    k.heave(p, [0.2, r], 30, 0.5, Wave { age: a, pace: 16., hold: 1.1, heat: 0., wet: 0.15, tip: 0.85 }, seed);
    k.hurl(p, r * 0.7, a, Chunks { count: 30, power: 6., size: 0.34, seed: seed + 1, wet: 0.1 });
    k.skirt(p, [0.4, r * 1.25], a, DustRing { count: 16, size: 1.5, tint: ASH, seed });
    k.fault(p, a * 0.8, r * 0.7, mul(SOUL, 0.55), seed as f32);
    for i in 0..k.many(6, 3) {
        // The last of them do not reach him: they rise and are gone.
        let t = (a - 0.05 - 0.4 * dice(i + seed, 71)) / 1.1;
        if (0. ..1.).contains(&t) {
            let q = k.around(p, i as f32 * 2.4 + seed as f32, r * 0.75 * dice(i, 72).sqrt(), 0.2 + 3.1 * t * t);
            let show = (PI * t).sin();
            k.wail(q, 1.35 * show, 1. + 0.5 * t, [i as f32 * 1.7 + t, 0.15, 0.], 0.35 + 0.6 * t);
            k.vapour(q, 1.5, i as f32 + 30., 0.1 + 0.85 * t, [0.09, 0.055, 0.15])
        }
    }
    for i in 0..k.many(34, 14) {
        // Ash comes down for a long while.
        let id = i + seed * 11;
        let t = a / (1.4 + 1.3 * dice(id, 81));
        let turn = i as f32 * 2.4;
        let q = k.around(
            p,
            turn,
            r * 1.1 * dice(id, 82).sqrt() + 0.2 * (t * 5.).sin(),
            0.06 + 2.6 * (1. - t) * dice(id, 83),
        );
        k.leaf(q, 0.07 + 0.08 * dice(id, 84), i as f32, i as f32 + a * 2.2, t, [0.05, 0.047, 0.055])
    }
}
