//! The bell arrests time and falls on the field.
use super::*;

const HANGS: f32 = 1.62;
const LOCK: f32 = 0.7;
const FALLS: f32 = 0.17;
/// Metres of the bell, and how high its mouth hangs.
const BELL: f32 = 4.2;
const HIGH: f32 = 3.7;
/// Where the bell is `age` seconds from the toll: its mouth above the ground and how far it leans.
fn hangs(age: f32) -> (f32, f32) {
    let show = ease((age + HANGS) / 0.55);
    let swing = |s: f32| 0.34 * (s * 6.83).sin();
    if age < -LOCK {
        return (HIGH + 1.1 * (1. - show), swing(age + HANGS) * show);
    }
    // Time stops it in the middle of its swing. Then it comes down upright.
    let fall = sat((age + FALLS) / FALLS);
    (HIGH * (1. - fall * fall), swing(HANGS - LOCK) * (1. - ease(fall * 1.6)))
}
/// His chains hold it over the field. Under it time stands still, and then he lets go.
pub fn tolling(k: &mut Kit, b: &Body, p: P3, age: f32) {
    let hook = add(p, [0., hangs(age).0 + BELL, 0.]);
    if age > -HANGS + 0.12 && age < -FALLS * 0.7 {
        for (i, name) in ["HandR", "HandL"].into_iter().enumerate() {
            let hand = b.anchor(name);
            let taut = ease((age + HANGS - 0.12) / 0.3);
            let slack = 1.3 - 1.1 * taut + 0.12 * (age * 11. + i as f32).sin() * f32::from(age < -LOCK);
            let path = |f: f32| add(mix(hand, hook, f * taut), [0., -slack * (PI * f).sin(), 0.]);
            k.chain(&path, 26, i as f32 * 2., 0.62)
        }
    }
    let ready = ease((age + HANGS) / 0.9);
    pulse(k, b.anchor("Ruby"), BLOOD, RED_LAMP, 0.6 * ready, 0.9);
}
/// The bell itself, what hangs in the air under it, and the stopped field.
pub fn vault(k: &mut Kit, p: P3, yaw: f32, r: f32, age: f32) {
    if age < -HANGS {
        return;
    }
    let (high, lean) = hangs(age);
    if age < 2.9 {
        let [x, y, z] = spun([BELL; 3], yaw, 0., -lean);
        let show = ease((age + HANGS) / 0.6);
        let heat = if age < 0. { 0.2 + 0.9 * ease((age + LOCK + 0.1) / 0.6) } else { 1.5 * (-age * 2.6).exp() };
        let own = [age, heat, show, p[1]];
        let foot = less(add(p, [0., high + BELL, 0.]), y);
        k.visions[Vision::Bell as usize].push(place(foot, x, y, z, own))
    }
    let drain = sat((age + LOCK + 0.25) / 0.25) * sat(1. - age / 0.35);
    if age < 0.4 {
        k.vision(Vision::Still, [p[0], p[1], p[2], r, age + LOCK, drain, 0., 0.])
    }
    if age >= 0. {
        return;
    }
    // Dust shaken loose by its swing falls until time stops, and then it hangs where it is.
    let clock = (age.min(-LOCK) + HANGS) + 0.03 * (age + LOCK).max(0.);
    let show = ease((age + HANGS) / 0.5);
    for i in 0..k.many(44, 20) {
        let fall = (clock * (0.7 + 0.5 * dice(i, 91)) + dice(i, 92)).fract();
        let turn = i as f32 * 2.4;
        let q = k.around(p, turn, r * 0.95 * dice(i, 93).sqrt(), 0.1 + 4.4 * (1. - fall * fall));
        if i % 2 == 0 {
            let size = (0.05 + 0.15 * rare(i, 94)) * show;
            k.lump(q, q, size, [turn, fall * 5. + turn, turn * 0.7], i, [0., 0.])
        } else {
            let w = 0.025 + 0.06 * dice(i, 95);
            k.gem(q, [w * show, w * 3.2 * show, w * show], [turn, fall * 4., turn], 0.5 * show, i % 3 == 0)
        }
    }
    // The ground gives under its weight before it is there.
    let strain = ease((age + LOCK) / LOCK);
    let w = Wave { age: strain * 0.6, pace: 8., hold: 9., heat: 0.5 * strain, wet: 0., tip: 0.13 };
    k.heave(p, [0.3, r * 0.95], 26, 0.55, w, 3);
    for i in 0..k.many(12, 6) {
        let n = i as f32;
        let f = ((age + HANGS) * 0.8 + noise(n)).fract();
        let q = k.around(p, n * 2.4, r * (0.95 - 0.35 * f), 0.3);
        k.dust(q, 0.9 + f, n + 8., 0.2 + 0.75 * f, mul(SOIL, show))
    }
}
/// It strikes the ground and breaks. Three tolls run out through the earth, each weaker than the last.
pub fn tolled(k: &mut Kit, p: P3, r: f32, a: f32, seed: i32) {
    pulse(k, add(p, [0., 1.2, 0.]), [1., 0.16, 0.07], RED_LAMP, 1.6 * (-a * 8.).exp(), 2.7);
    for (i, power) in [(0, 0.75), (1, 0.4), (2, 0.22)] {
        let own = a - 0.3 * i as f32;
        if own >= 0. {
            k.jolt([p[0], p[2], power * (-own * 7.).exp()]);
            let reach = r * (1. + 0.16 * i as f32);
            k.skirt(
                p,
                [r * 0.5, reach * 1.35],
                own,
                DustRing { count: 20 - 4 * i, size: 2.1 - 0.4 * i as f32, tint: SOIL, seed: seed + i },
            )
        }
    }
    k.strike(p[0], p[2], r * 0.98, 0.8, 1. - ease((a - 1.9) / 1.1));
    k.fault(p, a * 0.7, r * 0.95, BLOOD, seed as f32);
    let w = Wave { age: a, pace: 19., hold: 1.5, heat: 0.9, wet: 0.2, tip: 1.05 };
    k.heave(p, [0.5, r], 58, 0.72, w, seed);
    k.heave(p, [r * 0.7, r * 1.25], 22, 0.36, Wave { age: a - 0.3, tip: 0.4, hold: 0.5, heat: 0., ..w }, seed + 3);
    k.hurl(p, r * 0.8, a, Chunks { count: 54, power: 9.5, size: 0.6, seed, wet: 0.15 });
    k.crown(p, [1.9, 1.9, 1.9], a, [0.1, 0.05, 0.45], seed);
    k.crown(p, [2.7, 1.1, 1.6], a - 0.06, [0.1, 0.03, 0.4], seed + 4);
    blood(k, p, a, seed, Burst::Bell);
    for i in 0..k.many(9, 4) {
        let n = i as f32;
        let q = k.around(p, n * 2.4, r * 0.55 * noise(n), 0.7 + 1.5 * a * (0.4 + noise(n + 2.)));
        k.puff(q, 1.9 + 1.6 * a, n + 3., a / (1.3 + 0.6 * noise(n)), mul(ASH, 1.2))
    }
}
