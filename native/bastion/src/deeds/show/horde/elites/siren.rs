//! Breath, flying blades and shock fronts of the siren.
use super::*;

const MIST: Hue = [0.13, 0.055, 0.21];
const PALE: Hue = [0.2, 0.17, 0.2];
/// Threads of air and light run into the throat until it gives voice.
fn inhale(b: &Body, k: &mut Kit, from: f32, to: f32) {
    let (s, h, c) = (b.s, b.h, b.tone.hue);
    let gain = ease((s - from) / 0.3) * (1. - ease((s - to) / 0.08));
    if gain <= 0.01 {
        return;
    }
    let mouth = b.tip("Focus");
    k.halo(mouth, h * 0.13 * gain, c, 1.4 * gain);
    b.shine(k, mouth, 3. * gain, h * 0.3);
    for i in 0..k.many(14, 6) {
        let i = i as f32;
        let u = (s * 1.9 + noise(i)).fract();
        let a = i * 2.399;
        let far = h * (0.35 + 0.55 * noise(i + 9.));
        let out = add(add(mouth, mul(b.forward, far)), mul(b.side, a.cos() * far * 0.8));
        let out = add(out, [0., a.sin() * far * 0.6, 0.]);
        let path = |f: f32| add(mix(out, mouth, f), mul(b.side, 0.18 * (f * 5. + a).sin() * (1. - f)));
        k.curve(&path, [(u - 0.35).max(0.), u], 5, h * 0.011, ink(c, 1.5 * gain * (PI * u).sin()), [0., 0.9]);
        k.vapour(path(u), h * 0.13 * (1. - u) * gain, i, 0.3 + 0.5 * u, MIST)
    }
}
/// One pulse of the wail: a standing front of sound that sweeps the fan, dust torn up under it.
fn fan(b: &Body, k: &mut Kit, e: &Contact, age: f32) {
    let u = age / 0.42;
    if u <= 0. || u >= 1.25 {
        return;
    }
    let (h, c) = (b.h, b.tone.hue);
    let half = e.arc.acos();
    let r = 0.9 + (e.r - 0.9) * (1. - (1. - sat(u)).powf(1.6));
    let dim = 1. - ease((u - 0.65) / 0.6);
    let at = |w: f32, rho: f32, y: f32| b.low(b.local(w.cos() * rho, 0., w.sin() * rho), y);
    let mouth = b.tip("Focus");
    for j in -1..=1 {
        let j = j as f32;
        let end = at(j * half * 0.62, r * 0.92, h * 0.42);
        let n = k.many(10, 5);
        k.plume(
            Sheet::Breath,
            paint(e.time * 3. + j, 0.35 + 0.6 * sat(u), ink(c, 0.6 * dim)),
            n,
            &|f| mix(mouth, end, f),
            &|f| 0.12 + r * 0.42 * f,
        )
    }
    for j in 0..2 {
        let j = j as f32;
        let back = r * (1. - 0.13 * j);
        let tall = h * (0.6 + 0.3 * sat(u)) * (1. - 0.3 * j);
        let (gone, n) = (1. - dim * (1. - 0.4 * j), k.many(30, 12));
        k.strip(Sheet::Wave, paint(e.time * 7. + j * 5.1, gone, ink(c, 1.35 - 0.4 * j)), n, &|f| {
            let w = half * (2. * f - 1.) * (1. - 0.1 * j);
            let ruff = 1. + 0.03 * (w * 9. + e.time * 20.).sin();
            [at(w, back * 0.8, 0.12), at(w, back * ruff, tall)]
        })
    }
    for i in 0..k.many(14, 6) {
        let i = i as f32;
        let w = half * (2. * noise(i + e.time * 31.) - 1.);
        k.dust(at(w, r * 0.95, 0.15), 0.4 + 0.7 * u, i, 0.15 + 0.7 * sat(u), PALE);
        k.spark(at(w, r, 0.3 + noise(i) * h * 0.5), 0.09, 1.6 * dim, c, 1.6)
    }
}
/// A blade of sound in flight: a bright bow across its path, each one turned another way.
fn blade(b: &Body, k: &mut Kit, i: usize, age: f32, d: &Blades) {
    let x = 0.7 + age * d.speed;
    let spent = ease((x - d.reach + 0.6) / 1.4);
    if age < 0. || spent >= 1. {
        return;
    }
    let c = b.tone.hue;
    let mid = b.local(x, b.h * 0.4, 0.);
    let tilt = [0.75f32, -0.75, 1.5][i % 3];
    let across = add(mul(b.side, tilt.sin()), [0., tilt.cos(), 0.]);
    let wide = 0.95 + 0.35 * ease(age / 0.2);
    for j in 0..2 {
        let j = j as f32;
        let n = k.many(16, 8);
        k.strip(Sheet::Slash, paint(i as f32 * 3.3 + j, 0.1 + 0.8 * spent, ink(c, 1.7 - 0.8 * j)), n, &|f| {
            let v = 2. * f - 1.;
            let p = add(mid, mul(across, v * wide * (1. - 0.2 * j)));
            let bow = -0.75 * v * v - 0.5 * j;
            [add(p, mul(b.forward, bow - 0.55 * (1. - v * v))), add(p, mul(b.forward, bow + 0.12))]
        })
    }
    for v in [-1., 0., 1.] {
        let p = add(mid, mul(across, v * wide * 0.8));
        let tail = add(p, mul(b.forward, -x.min(2.6)));
        k.trail(&|f| mix(p, tail, f), 4, 0.05, ink(c, 1.1 * (1. - spent)), 0.9)
    }
    k.dust(b.low(b.local(x, 0., 0.), 0.1), 0.7, i as f32 + 5., 0.3, PALE);
    b.shine(k, mid, 3. * (1. - spent), 1.)
}
/// A ring of sound running out along the ground, broken along its length, with a low curtain on it.
fn front(k: &mut Kit, p: P3, u: f32, reach: f32, c: Hue, gain: f32) {
    if u <= 0. || u >= 1. {
        return;
    }
    let r = reach * (1. - (1. - u).powf(2.2));
    let dim = (1. - ease((u - 0.55) / 0.45)) * gain;
    let land = k.heights.clone();
    let spot = |w: f32, rho: f32, y: f32| {
        let (x, z) = (p[0] + w.cos() * rho, p[2] + w.sin() * rho);
        [x, land.floor(x, z) + y, z]
    };
    let parts = k.many(7, 4);
    for i in 0..parts {
        let e = i as f32;
        let a = e / parts as f32 * TAU + 0.3 * noise(e + reach);
        let span = TAU / parts as f32 * (1.02 + 0.1 * noise(e + 4.));
        k.strip(Sheet::Wave, paint(e * 2.7 + reach, 1. - dim, ink(c, 1.25)), k.many(14, 8), &|f| {
            let tall = 0.95 * (1. - 0.6 * u) * (1. + 0.16 * (f * 9. + e).sin());
            [spot(a + span * f, (r - 0.5 - 0.3 * u).max(0.), 0.07), spot(a + span * f, r, tall)]
        })
    }
    for i in 0..k.many(18, 7) {
        let e = i as f32;
        let w = e * 2.399 + reach;
        k.dust(spot(w, r, 0.12), 0.35 + 0.6 * u, e, 0.15 + 0.75 * u, [0.19, 0.16, 0.18]);
        if i % 2 == 1 {
            k.spark(spot(w, r, 0.25 + 0.5 * noise(e)), 0.09, 1.7 * dim, c, 1.7)
        }
    }
}
pub fn wail(b: &Body, k: &mut Kit) {
    inhale(b, k, 0.15, 1.02);
    for e in &b.act.events {
        fan(b, k, e, b.s - e.time + 0.06)
    }
}
pub fn sever(b: &Body, k: &mut Kit, d: &Blades) {
    for (i, at) in d.leave.iter().enumerate() {
        let near = 1. - sat((b.s - at + 0.05).abs() / 0.14);
        b.prime(k, if i % 2 == 1 { "RWrist" } else { "LWrist" }, near, b.h * 0.14);
        blade(b, k, i, b.s - at, d)
    }
}
pub fn dirge(b: &Body, k: &mut Kit) {
    inhale(b, k, 0.1, 0.98);
    let p = b.floor(b.root);
    for e in &b.act.events {
        front(k, p, (b.s - e.time + 0.1) / 0.5, e.r, b.tone.hue, 1.)
    }
}
/// The siren's last cry, out of the falling body.
pub fn cry(k: &mut Kit, at: P3, s: f32, reach: f32, c: Hue) {
    let heart = add(at, [0., 1.7, 0.]);
    if s < 0.7 {
        k.halo(heart, 0.9, c, 2.4 * (-s * 5.).exp())
    }
    k.spray(heart, s / 0.6, UP, 2.6, c, Spray::Spark.scatter(5, 60));
    front(k, at, s / 0.42, reach, c, 1.);
    front(k, at, (s - 0.14) / 0.42, reach * 0.84, c, 0.7)
}
