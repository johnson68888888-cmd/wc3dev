//! The corrupted prelate: a sun brought down, fire that rolls over the ground, pyres in widening rings.
use super::{body::Body, elites::sweep, kit::*};
use crate::{
    deeds::{
        horde::{After, Contact},
        show::storm::{P3, TAU, add, less, mul, unit},
    },
    model::P,
};
use std::f32::consts::PI;
pub const FIRE: Hue = [1., 0.21, 0.03];
pub const DEEP: Hue = [0.95, 0.07, 0.015];
pub const GOLD: Hue = [1., 0.46, 0.1];
const SOOT: Hue = [0.09, 0.062, 0.052];
const LAMP: Hue = [1., 0.195, 0.016];

/// The staff drinks fire: tongues are drawn along the haft into the ruby while he holds it up.
fn gather(b: &Body, k: &mut Kit, from: f32, to: f32) {
    let (s, h) = (b.s, b.h);
    let gain = ease((s - from) / 0.25) * (1. - ease((s - to) / 0.07));
    if gain <= 0.01 {
        return;
    }
    let (gem, grip) = (b.tip("Focus"), b.tip("Grip"));
    b.shine(k, gem, 4. * gain, h * 0.3);
    for i in 0..k.many(7, 3) {
        let i = i as f32;
        let u = (s * 2.3 + i / 7.).fract();
        let a = i * 2.4 + s * 5.;
        let off = mul([a.sin(), 0.2, a.cos()], h * 0.13 * (1. - u));
        let path = |f: f32| add(mix(grip, gem, sat(u - 0.35 * (1. - f))), mul(off, 1. - f * 0.6));
        let wide = |f: f32| h * 0.05 * (0.5 + f);
        k.plume(Sheet::Breath, paint(i * 2.7, 0.15 + 0.4 * u, ink(FIRE, 0.8 * gain)), 6, &path, &wide)
    }
    for i in 0..4 {
        let c = ink(if i % 2 == 1 { GOLD } else { FIRE }, 0.75 * gain);
        let i = i as f32;
        k.tongue(gem, [h * 0.2 * gain, h * 0.1], (s * 1.9 + i * 0.27).fract(), i * 3.3, c, [0.; 3])
    }
}
/// Flames thrown up at once in a crown, leaning outward, inner ones brighter.
fn crown(k: &mut Kit, p: P3, age: f32, r: f32, tall: f32, seed: f32) {
    for n in 0..k.many(12, 6) {
        let i = n as f32;
        let u = (age - 0.012 * (n % 4) as f32) / (0.42 + 0.24 * noise(i + seed));
        if u <= 0. || u >= 1. {
            continue;
        }
        let a = i * 2.399 + seed;
        let out = r * (0.15 + 0.62 * noise(i + seed + 5.)) * (0.5 + 0.5 * ease(u * 2.2));
        let high = tall * (0.6 + 0.65 * noise(i + seed + 11.));
        let c = ink(if n % 3 > 0 { FIRE } else { GOLD }, 1.05);
        let lean = [a.sin() * 0.55, 0., a.cos() * 0.55];
        k.tongue(k.around(p, a, out, 0.), [high, high * 0.5], u, i * 1.7 + seed, c, lean)
    }
}
pub fn sunstrike(b: &Body, k: &mut Kit) {
    let time = b.act.events[0].time;
    gather(b, k, 0.2, time - 0.12);
    sweep(b, k, 0.4, 0.47, time, 0.5);
    b.blow(k, "Focus", [0.47, time], b.h * 0.34, true, Spray::Hot);
    let at = b.floor(b.tip_at("Focus", 0.47));
    crown(k, add(at, mul(b.forward, 0.3)), b.s - time, 1.3, b.h * 0.42, 3.)
}
/// A sun as heavy as a house: a molten clod in rolling fire, its tail torn upward.
fn star(k: &mut Kit, p: P3, r: f32, s: f32, gain: f32, way: P3) {
    for n in 0..k.many(9, 5) {
        let i = n as f32;
        let a = i * 2.399;
        let off = [a.sin() * 0.45, (i * 0.618).fract() - 0.5, a.cos() * 0.45];
        let q = if n > 0 { add(p, mul(off, r)) } else { p };
        let z = r * if n > 0 { 0.75 + 0.35 * noise(i) } else { 1.35 } * gain;
        k.put(Stone::Basalt, q, [z, z * 0.86, z * 0.93], [s * 2. + i, s * 1.3 + i * 2., i], 1.)
    }
    for n in 0..k.many(11, 5) {
        let i = n as f32;
        let a = i * 2.399 + s * 3.;
        let foot = add(p, [a.sin() * r * 0.75, -0.35 * r, a.cos() * r * 0.75]);
        let long = r * (2.2 + 1.7 * noise(i + 3.)) * gain;
        let path = |f: f32| {
            let w = a + f * 1.6 + s * 4.;
            add(add(foot, mul(way, -long * f)), mul([w.sin(), 0., w.cos()], r * 0.34 * f))
        };
        let c = ink(if n % 3 > 0 { FIRE } else { GOLD }, 0.95 * gain);
        let spans = k.many(9, 5);
        k.plume(Sheet::Breath, paint(i * 1.9, 0.08 + 0.25 * noise(i), c), spans, &path, &|f| r * (1.15 - 0.6 * f))
    }
}
pub fn sunfall(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    let (time, r) = (b.act.events[0].time, b.act.events[0].r);
    gather(b, k, 0.2, time - 0.24);
    sweep(b, k, 0.42, 0.475, 1.18, 0.4);
    let at = b.low(b.local(b.reach, 0., 0.), 0.);
    let born = ease((s - 0.42) / 0.45);
    let fall = sat((s - 1.16) / (time - 1.16)).powi(2);
    let sky = add(add(at, [0., h * 1.75, 0.]), mul(b.forward, -h * 0.35));
    if born > 0. && s < time {
        let p = mix(sky, at, fall);
        let way = if fall > 0. { unit(less(at, sky)) } else { [0., -0.45, 0.] };
        star(k, p, h * 0.2, s, born, way);
        b.shine(k, p, 7. * born, h * 0.5);
        // The ground under it already smokes.
        for i in 0..7 {
            let i = i as f32;
            let u = (s * 1.3 + i / 7.).fract();
            k.puff(k.around(at, i * 2.4, r * 0.7 * noise(i), 0.2 + u), 0.8 + u, i, u, ink(SOOT, 1.6 * born))
        }
        k.mark(SCORCH, at, r * 1.5 * born, paint(1., 0.55, ink(DEEP, 0.9 * born)), Some(s * 0.4))
    }
    let age = s - time;
    if age < 0. {
        return;
    }
    crown(k, at, age, r, h * 0.95, 7.);
    crown(k, at, age - 0.1, r * 1.1, h * 0.6, 31.);
    k.fault(at, age, r * 1.5, b.tone.hue, 5.);
    k.debris(at, r * 0.9, age, 23, 0., k.solo);
    let size = 0.52 * (1. - ease((age - 0.75) / 0.35));
    for i in 0..k.many(22, 9) {
        k.toss(Stone::Basalt, at, i, 71, age, Toss { reach: r * 1.7, up: 3.1, size, wet: 1. - ease(age / 0.9) })
    }
    let up = [0., 1., 0.];
    k.spray(add(at, [0., 0.3, 0.]), age / 0.55, up, r * 2., GOLD, Spray::Spark.scatter(13, 70));
    b.shine(k, at, 16. * (-age * 5.).exp(), r);
    k.mark(SCORCH, at, r * 2.6, paint(1., 0.1 + 0.85 * sat(age), [2.4, 0.8, 0.2]), Some(1.1));
    for i in 0..7 {
        // Black smoke rolls off the burst.
        let i = i as f32;
        let u = (age - 0.05 - 0.02 * i) / 1.05;
        let q = k.around(at, i * 2.399, r * (0.3 + 0.7 * ease(u * 1.6)), 0.5 + 2.1 * sat(u));
        k.puff(q, r * (0.55 + 0.75 * sat(u)), i * 3. + 1., u, SOOT)
    }
}
/// Fire out of the ground: torn sheets that climb, lean outward and break up. No two are alike.
fn pillar(k: &mut Kit, p: P3, age: f32, tall: f32, wide: f32, seed: f32, out: P3) {
    let u = age / (0.5 + 0.3 * noise(seed));
    if u <= 0. || u >= 1. {
        return;
    }
    let up = tall * (1. - (1. - sat(u * 2.6)).powi(2));
    let dim = 1. - ease((u - 0.4) / 0.6);
    for n in 0..k.many(4, 2) {
        let j = n as f32;
        let off = wide * (noise(seed + j * 3.) - 0.5) * 1.7;
        let high = up * (0.5 + 0.6 * noise(seed * 1.7 + j));
        let path = |f: f32| {
            let w = seed + j * 1.9 + f * 4.4 - age * 13.;
            let far = wide * (1.1 * f * f + 0.25 * j * f) + w.sin() * wide * 0.3 * f;
            add(add(p, [out[2] * off, high * f, -out[0] * off]), mul(out, far))
        };
        let c = ink([FIRE, GOLD, DEEP, FIRE][n as usize], 0.95 * dim);
        let spans = k.many(9, 5);
        k.plume(Sheet::Breath, paint(seed + j * 2.3, 0.05 + 0.62 * u, c), spans, &path, &|f| wide * (1.7 - 1.1 * f))
    }
    k.mark(SCORCH, p, wide * 3.6, paint(1., 0.1 + 0.85 * u, [1.7, 0.48, 0.12]), Some(seed));
    k.spray(p, u, [0., 1., 0.], tall * 0.6, GOLD, Spray::Spark.scatter(seed as i32 + 3, 9));
    let q = add(add(p, mul(out, wide * u)), [0., tall * (0.25 + 0.5 * u), 0.]);
    k.puff(q, wide * (2. + 1.8 * u), seed, u, SOOT)
}
pub fn pyre(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    let all = &b.act.events;
    gather(b, k, 0.15, all[0].time - 0.12);
    sweep(b, k, 0.42, 0.475, all[0].time, 0.4);
    let mid = b.low(b.root, 0.);
    b.blow(k, "Focus", [0.475, all[0].time], h * 0.3, true, Spray::Hot);
    k.fault(mid, s - all[0].time + 0.12, all[all.len() - 1].r * 0.95, b.tone.hue, 2.);
    for (n, e) in all.iter().enumerate() {
        let j = n as f32;
        let count = if n > 0 { 18 } else { 9 };
        let r = (if e.inner > 0. { e.inner } else { 0.9 } + e.r) / 2.;
        for i in 0..count {
            let i = i as f32;
            let a = (i + 0.7 * noise(i + j * 5.)) / count as f32 * TAU + j * 0.4;
            let at = k.around(mid, a, r + (noise(i + 9. * j) - 0.5) * if n > 0 { 1.9 } else { 0.8 }, 0.);
            let tall = h * (0.42 + 0.62 * noise(i * 3. + 2. + j).powf(1.4));
            let age = s - e.time + 0.05 - 0.08 * noise(i + 4.);
            pillar(k, at, age, tall, h * (0.16 + 0.07 * noise(i)), i * 1.9 + j * 7., [a.sin(), 0., a.cos()])
        }
        if s >= e.time {
            b.shine(k, mid, 9. * (-(s - e.time) * 5.).exp(), e.r)
        }
    }
}
/// The breaker's front at foot `p`: tongues torn up and thrown forward over a rolling root.
fn breaker(b: &Body, k: &mut Kit, p: P3, size: f32, i: f32, gain: f32) {
    let s = b.s;
    for n in 0..k.many(4, 2) {
        let j = n as f32;
        let life = (s * 3.1 + j * 0.27 + noise(i * 3. + j)).fract();
        let tall = size * (0.75 + 0.75 * noise(i + j * 5.)) * (0.45 + 0.75 * life);
        let drift = (noise(i * 5. + j) - 0.5) * size * 0.9;
        let path = |f: f32| {
            let q = add(p, mul(b.side, drift + 0.16 * size * (f * 5. + s * 12. + i + j).sin()));
            let on = size * (-0.75 + 0.175 * j + 0.35 * f + 1.05 * f * f * life);
            add(add(q, mul(b.forward, on)), [0., tall * (1.95 * f).sin(), 0.])
        };
        let c = ink([FIRE, GOLD, FIRE, DEEP][n as usize], 1.05 * gain * (PI * (0.12 + 0.8 * life)).sin());
        let spans = k.many(9, 5);
        let seed = i * 2.3 + j * 1.7;
        k.plume(Sheet::Breath, paint(seed, 0.08 + 0.5 * life, c), spans, &path, &|f| size * (0.85 - 0.55 * f))
    }
}
/// Fire that rolls over the ground as one ragged front and leaves flames where it has been.
pub fn firewave(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    let (first, last) = (&b.act.events[0], &b.act.events[b.act.events.len() - 1]);
    gather(b, k, 0.2, first.time - 0.12);
    sweep(b, k, 0.4, 0.475, first.time, 0.5);
    b.blow(k, "Focus", [0.47, first.time], h * 0.36, true, Spray::Hot);
    let u = (s - first.time) / (last.time - first.time);
    if u < 0. {
        return;
    }
    let front = first.x + (last.x - first.x) * u.min(1.);
    let dying = 1. - ease((u - 0.92) / 0.45);
    let count = if dying > 0. { k.many(9, 5) } else { 0 };
    for n in 0..count {
        let i = n as f32;
        let v = i / (count - 1) as f32 * 2. - 1.;
        let foot = b.low(b.local(front - 0.55 * v * v, 0., v * last.r * 1.05), 0.);
        let size = h * (0.33 - 0.1 * v.abs()) * (0.6 + 0.4 * ease(u * 3.)) * (0.7 + 0.3 * dying);
        breaker(b, k, foot, size, i, dying);
        if n % 2 == 0 {
            b.shine(k, foot, 2.6 * dying, h * 0.25)
        }
    }
    track(b, k, first, last)
}
/// What it has crossed goes on burning for a breath, low and broken, over a scorched track.
fn track(b: &Body, k: &mut Kit, first: &Contact, last: &Contact) {
    let (s, h) = (b.s, b.h);
    let run = last.x - first.x;
    let lanes = k.many(30, 12);
    for n in 0..lanes {
        let i = n as f32;
        let x = first.x + run * (i + noise(i)) / lanes as f32;
        let since = s - first.time - (x - first.x) / run * (last.time - first.time);
        if since <= 0. {
            continue;
        }
        let big = noise(i * 3. + 1.).powi(2);
        let u = since / (0.35 + 0.55 * big);
        let p = b.low(b.local(x, 0., (noise(i * 7.) - 0.5) * 2. * last.r), 0.);
        if n % 3 == 0 {
            let mid = b.low(b.local(x, 0., 0.), 0.);
            k.mark(SCORCH, mid, last.r * 2.3, paint(1., 0.12 + 0.85 * sat(since), [1.5, 0.4, 0.09]), Some(i))
        }
        let size = h * (0.1 + 0.3 * big);
        for j in [0., 1.] {
            let c = ink(if j > 0. { DEEP } else { FIRE }, 0.9);
            let lean = mul(b.forward, 0.9);
            k.tongue(p, [size * (1. - 0.35 * j), size * 0.95], u + 0.18 * j, i * 2.1 + j * 4., c, lean)
        }
        k.puff(add(p, [0., 0.5, 0.]), 1. + 1.2 * sat(u), i, since - 0.1, SOOT)
    }
}
/// Ground left burning, as long as it still hurts. `left` 1..0 as it goes out.
pub fn embers(k: &mut Kit, a: &After, age: f32, left: f32) {
    let P(x, z) = a.p;
    let r = a.r * ease(age / 0.3);
    let at = [x, k.floor(x, z), z];
    k.strike(x, z, a.r * 0.85, 0.5, left);
    k.mark(SCORCH, at, r * 2.5, paint(1., 0.42 + 0.3 * (1. - left), ink([1.5, 0.34, 0.07], left)), Some(x));
    for n in 0..k.many(12, 5) {
        let i = n as f32;
        let u = (age * (0.95 + 0.5 * noise(i)) + noise(i + 7.)).fract();
        let q = k.around(at, i * 2.399, r * noise(i + 3.).sqrt() * 0.9, 0.);
        let c = ink(if n % 3 > 0 { FIRE } else { GOLD }, 0.85 * left);
        k.tongue(q, [(0.8 + 1.1 * noise(i + 5.)) * left, 0.6], u, i * 2.3, c, [0.; 3]);
        if n % 3 == 0 {
            k.puff(add(q, [0., 1. + u, 0.]), 0.8 + u, i, u, SOOT)
        }
    }
    k.light(add(at, [0., 0.7, 0.]), LAMP, 2.6 * left, 4.5)
}
