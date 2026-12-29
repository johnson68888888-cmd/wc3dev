//! The skills of the rank and file, drawn from the seconds of the cast: fists, bile, wings, thread, claws.
use super::{
    blows::shot,
    body::{Body, Cuts},
    kit::*,
};
use crate::deeds::show::storm::{P3, TAU, add, less, mul, unit};
use std::f32::consts::PI;
const BLOOD: Hue = [1., 0.06, 0.05];
const EMBER: Hue = [1., 0.24, 0.05];
const SOIL: Hue = [0.2, 0.155, 0.12];
const NIGHT: Hue = [0.62, 0.42, 1.];
const UP: P3 = [0., 1., 0.];

/// Both fists into the ground: it cracks to the edge of the blow, slabs jump and fire looks out of the seams.
pub fn shake(b: &Body, k: &mut Kit) {
    let (at, r) = (b.act.events[0].time, b.act.events[0].r);
    let (s, h) = (b.s, b.h);
    let hold = ease((s - 0.45) / 0.4) * (1. - ease((s - at) / 0.08));
    for tag in ["Focus", "Second"] {
        b.prime(k, tag, hold, h * 0.17);
        b.edge(k, tag, 0.47, 0.074, h * 0.07, EMBER);
        b.blow(k, tag, [0.47, at], h * 0.4, true, Spray::Hot)
    }
    let age = s - at;
    if age < 0. {
        return;
    }
    let mid = b.floor(mix(b.tip_at("Focus", 0.47), b.tip_at("Second", 0.47), 0.5));
    k.fault(mid, age, r * 1.25, EMBER, 5.);
    k.billow(mid, age, r * 1.45, SOIL);
    k.mark(SCORCH, mid, r * 2.3, paint(1., age / 0.95, [2.2, 0.75, 0.2]), Some(0.4));
    k.mark(DIRT, add(mid, UP), r * (0.8 + 1.5 * ease(age / 0.3)), paint(2., age / 0.5, SOIL), None);
    let size = 0.5 * (1. - ease((age - 0.8) / 0.45));
    for i in 0..k.many(18, 8) {
        k.toss(Stone::Basalt, mid, i, 63, age, Toss { reach: r * 1.2, up: 2.1, size, wet: 0. })
    }
}
/// Bile: the pipe coughs, the sac bursts into a crown of slime that falls back over the pool.
pub fn spew(b: &Body, k: &mut Kit) {
    shot(b, k);
    let c = b.tone.hue;
    let cough = (b.s - 0.383 * b.duration) / 0.42;
    if cough > 0. && cough < 1. {
        let from = b.tip_at("Focus", 0.383);
        let way = unit(add(b.forward, [0., 0.8, 0.]));
        let out = b.h * (0.45 + 0.7 * ease(cough * 1.7));
        let n = k.many(12, 5);
        let h = b.h;
        k.plume(Sheet::Breath, paint(4.1, 0.1 + 0.88 * cough, c), n, &|f| add(from, mul(way, out * f)), &|f| {
            h * (0.12 + 0.42 * f)
        });
        k.spray(from, cough, way, h * 0.9, c, Spray::Venom.scatter(19, 30))
    }
    let e = &b.act.events[0];
    splash(b, k, b.floor(b.local(b.reach, 0., 0.)), b.s - e.time, e.r)
}
/// Sheets of slime rise joined at the foot, curl outward and drop: one wall, not single flames.
fn splash(b: &Body, k: &mut Kit, at: P3, age: f32, r: f32) {
    if !(0. ..=0.8).contains(&age) {
        return;
    }
    let c = b.tone.hue;
    let u = age / 0.62;
    let n = k.many(11, 6);
    for i in 0..if u < 1. { n } else { 0 } {
        let e = i as f32;
        let a = e / n as f32 * TAU + 0.3 * noise(e);
        let lean = [a.sin(), 0., a.cos()];
        let foot = k.around(at, a, r * (0.12 + 0.3 * ease(u * 1.6)), 0.05);
        let tall = r * (0.62 + 0.4 * noise(e + 8.));
        let path = |f: f32| {
            let p = add(foot, mul(lean, tall * f * (0.35 + 0.9 * u * f)));
            [p[0], p[1] + tall * f * (1.5 - 1.1 * f) * (PI * (0.2 + u).min(1.)).sin(), p[2]]
        };
        let m = k.many(9, 5);
        k.plume(Sheet::Breath, paint(e * 2.3, 0.04 + 0.7 * u, ink(c, 0.8)), m, &path, &|f| r * (0.95 - 0.35 * f))
    }
    for i in 0..k.many(16, 6) {
        k.toss(Stone::Gob, at, i, 47, age, Toss { reach: r * 1.15, up: 1.9, size: 0.34, wet: 0.95 })
    }
    let count = k.many(80, 66);
    k.spray(at, age / 0.8, UP, r * 1.5, c, Spray::Venom.scatter(71, count))
}
/// Out of the sky: torn shadow down the whole line of the dive, then talons through whoever stood there.
pub fn dive(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    let (from, to) = b.act.rush.unwrap_or((0., 1.));
    let gone = sat((s - from) / (to - from));
    let left = 1. - ease((s - to) / 0.3);
    if gone > 0. && left > 0. {
        // The wake lets go from behind.
        let old = 0.75 * ease((s - to + 0.08) / 0.25);
        let line = [-b.leap.0 * gone, 1.55 * gone, -b.leap.1 * gone];
        let wake = |p: P3, f: f32| add(p, mul(line, 1. - f));
        for (off, wide) in [(-0.42, 0.2), (0., 0.62), (0.42, 0.2)] {
            let p = b.local(h * 0.3, h * 0.4, off * h);
            let width = |f: f32| h * wide * (0.2 + 0.9 * (PI * (f + 0.12).min(1.)).sin());
            let c = ink([0.1, 0.05, 0.24], 0.75 * left);
            let path = |f: f32| wake(p, 1. - (1. - old) * f);
            k.plume(Sheet::Breath, paint(2. + off, 0.2 + 0.7 * (1. - left), c), 12, &path, &width);
            let c = ink([0.4, 0.28, 0.8], 0.8 * left);
            k.trail(&|f| wake(p, old + (1. - old) * f), 9, h * 0.03, c, 0.87)
        }
        for i in 0..k.many(20, 8) {
            let i = i as f32;
            let p = b.local(0., h * (0.2 + 0.4 * noise(i)), (noise(i + 5.) - 0.5) * h);
            let p = wake(p, old + (1. - old) * noise(i + 13.));
            k.leaf(p, h * 0.13, 2. * i + 1., s * 7. + i, 1. - left, [0.067, 0.052, 0.093])
        }
    }
    let e = &b.act.events[0];
    b.blow(k, "Focus", [0.46, e.time], h * 0.42, false, Spray::Feather);
    let at = b.tip_at("Focus", 0.46);
    let age = s - e.time;
    b.rents(k, at, age, 0.75, Cuts { size: h * 0.62, count: 3, tint: NIGHT, last: 0.34 });
    b.rents(k, at, age - 0.07, -0.75, Cuts { size: h * 0.62, count: 3, tint: NIGHT, last: 0.34 });
    k.spray(at, age / 0.6, b.forward, h * 0.8, BLOOD, Spray::Blood.scatter(27, 40));
    b.stain(k, at, age, 0.8, 5.);
    let floor = b.floor(at);
    k.debris(floor, h * 0.45, age, 41, 0.1, k.solo);
    k.billow(floor, age, e.r, SOIL)
}
/// The worm goes under: soil bursts where it dives and comes up, and heaps over its back between.
pub fn burrow(b: &Body, k: &mut Kit) {
    let (s, h) = (b.s, b.h);
    let (from, to) = b.act.rush.unwrap_or((0., 1.));
    let gone = b.leap.0.hypot(b.leap.1) * sat((s - from) / (to - from));
    k.debris(b.floor(b.local(-gone, 0., 0.)), h * 1.15, s - 0.18, 17, 0.1, k.solo);
    if s > from && s < to + 0.5 {
        for i in 0..9 {
            let f = i as f32;
            if f * 0.42 < gone {
                let p = b.floor(b.local(-f * 0.42, 0., 0.));
                k.toss(
                    Stone::Clod,
                    p,
                    i,
                    40 + i % 5,
                    0.05 + f * 0.05 + sat(s - to),
                    Toss { reach: 0.85, up: 0.6, size: 0.55, wet: 0.1 },
                );
                k.dust(p, 0.95 + 0.14 * f, f, 0.1 + 0.08 * f, [0.17, 0.115, 0.075])
            }
        }
    }
    k.debris(b.floor(b.local(0.3, 0., 0.)), h * 1.5, s - to - 0.06, 23, 0.1, true);
    b.blow(k, "Focus", [0.45, 1.12], h * 0.8, true, Spray::Hot)
}
/// The needle goes in. Threads leap from the ground, cross over the victim, and are pulled tight until they snap.
pub fn sew(b: &Body, k: &mut Kit) {
    shot(b, k);
    let e = &b.act.events[0];
    let (age, r, c) = (b.s - e.time, e.r, b.tone.hue);
    if age < 0. {
        return;
    }
    let at = b.floor(b.local(b.reach, 0., 0.));
    let end = b.act.seconds - e.time;
    let loose = ease((age - end + 0.16) / 0.16);
    let tight = ease(age / 0.2);
    let n = k.many(9, 5);
    for i in 0..n {
        let i = i as f32;
        let a = i / n as f32 * TAU + 0.2;
        let peg = k.around(at, a, r * 0.8, 0.05);
        let over = k.around(at, a + 2.5 + 0.5 * noise(i), r * 0.8, 0.05);
        let top = 1.1 + 0.9 * noise(i + 3.);
        let path = |f: f32| {
            let p = mix(peg, over, f);
            // Drawn in at the waist as it tightens, humming under the load.
            let arch = (PI * f).sin();
            let high = top * arch * (1. + 0.03 * (b.s * 60. + i).sin()) + 0.5 * loose * arch;
            let pull = arch * 0.62 * tight;
            [p[0] + (at[0] - p[0]) * pull, p[1] + high, p[2] + (at[2] - p[2]) * pull]
        };
        let grown = sat((age - 0.018 * i) / 0.14);
        k.curve(&path, [0., grown], k.many(14, 7), 0.05, ink(c, 1.7 * (1. - loose)), [0., 0.12]);
        k.spark(peg, 0.2, 1.3 * (1. - loose), c, 1.);
        if grown > 0. {
            k.spark(path(grown), 0.16, 1.8 * (1. - ease((age - 0.2) / 0.2)), [1., 0.7, 0.66], 1.)
        }
    }
    let hand = b.tip("Focus");
    let line = |f: f32| add(mix(hand, at, f), [0., 1.1 * f, 0.]);
    k.trail(&line, 8, 0.035, ink(c, 1.2 * (1. - loose)), 0.2);
    k.spray(add(at, [0., 1.1, 0.]), (age - end + 0.16) / 0.3, UP, r * 0.8, c, Spray::Blood.scatter(57, 40))
}
/// Where the soul strikes, cold fire winds up out of the ground round its victim and is drawn off to the caller.
pub fn lure(b: &Body, k: &mut Kit) {
    shot(b, k);
    let e = &b.act.events[0];
    let (age, r, c) = (b.s - e.time, e.r, b.tone.hue);
    let u = age / 0.78;
    if u <= 0. || u >= 1. {
        return;
    }
    let at = b.floor(b.local(b.reach, 0., 0.));
    for i in 0..2 {
        let i = i as f32;
        k.mark(TWIRL, at, r * (1.9 - 0.6 * i), paint(1., 0.25 + 0.75 * u, ink(c, 0.75)), Some(i * 2. - age * 9.))
    }
    for i in 0..6 {
        let i = i as f32;
        let v = (u * 1.5 + i / 6.).fract();
        let q = k.around(at, i * 2.4 + age * 4., r * 0.55 * (1. - 0.5 * v), 0.5 + 2.1 * v);
        k.mark(FLAME, q, 1.1 + 0.9 * v, paint(i, v.max(u), ink(c, 0.9)), None)
    }
    let hand = b.tip("Focus");
    let n = k.many(5, 3);
    let up = ease(u * 1.7);
    let land = b.land.clone();
    for i in 0..n {
        let i = i as f32;
        let path = |f: f32| {
            let a = i * (TAU / n as f32) + f * 3.4 + age * 6.;
            let rho = r * (0.8 - 0.62 * f) * (0.55 + 0.45 * up);
            let (x, z) = (at[0] + a.sin() * rho, at[2] + a.cos() * rho);
            let p = [x, land.floor(x, z) + 0.1 + 2.7 * f * up, z];
            add(p, mul(less(hand, p), 0.22 * f * f * u))
        };
        let m = k.many(18, 8);
        k.plume(Sheet::Breath, paint(i * 3.1, 0.1 + 0.85 * u, ink(c, 0.7)), m, &path, &|f| 1.05 - 0.6 * f);
        k.trail(&path, k.many(14, 6), 0.05, ink(c, 1.3 * (1. - u)), 0.8)
    }
    k.billow(at, age, r, [0.05, 0.2, 0.17])
}
/// Two arms that do not match: each rips three furrows, the second across the first.
pub fn rend(b: &Body, k: &mut Kit) {
    for (i, (tag, phase, tilt)) in [("Focus", 0.46, 0.7), ("Second", 0.685, -0.7)].into_iter().enumerate() {
        let (n, e, h) = (i as f32, &b.act.events[i], b.h);
        b.edge(k, tag, phase, 0.075, h * 0.07, b.tone.hue);
        b.blow(k, tag, [phase, e.time], h * 0.34, false, Spray::Blood);
        let p = b.tip_at(tag, phase);
        let age = b.s - e.time;
        b.rents(k, p, age + 0.03, tilt, Cuts { size: h * (0.5 + 0.12 * n), count: 3, tint: BLOOD, last: 0.42 });
        let count = k.many(54, 47);
        k.spray(p, age / 0.55, b.forward, h * 0.75, BLOOD, Spray::Blood.scatter(61 + i as i32 * 9, count));
        b.stain(k, p, age, 0.75 + 0.25 * n, 31. + n * 8.)
    }
}
/// Off the ground and onto the throat: earth thrown back by the hind legs, jaws shut, the body dragged down.
pub fn tackle(b: &Body, k: &mut Kit) {
    let (h, e) = (b.h, &b.act.events[0]);
    let age = b.s - e.time;
    k.debris(b.floor(b.local(-h * 0.45, 0., 0.)), h * 0.55, age + 0.2, 13, 0., k.solo);
    b.edge(k, "Focus", 0.46, 0.05, h * 0.05, b.tone.hue);
    b.blow(k, "Focus", [0.46, e.time], h * 0.42, false, Spray::Blood);
    let p = add(b.tip_at("Focus", 0.46), [0., h * 0.2, 0.]);
    // Upper and lower fangs close on each other.
    let open = [0., h * 0.2 * (1. - sat((age + 0.05) / 0.09)), 0.];
    b.rents(k, add(p, open), age + 0.05, 0.16, Cuts { size: h * 0.8, count: 2, tint: BLOOD, last: 0.45 });
    b.rents(k, less(p, open), age + 0.05, -0.16, Cuts { size: h * 0.8, count: 2, tint: BLOOD, last: 0.45 });
    k.spray(p, age / 0.6, b.forward, h * 1.1, BLOOD, Spray::Blood.scatter(83, k.many(60, 51)));
    b.stain(k, p, age, 0.95, 47.);
    let floor = b.floor(b.local(b.reach, 0., 0.));
    k.debris(floor, h * 0.6, age - 0.12, 29, 0.25, k.solo);
    k.billow(floor, age - 0.12, e.r, SOIL)
}
/// Left, then right: the first staggers, the second breaks the ground under whoever is left standing.
pub fn twin(b: &Body, k: &mut Kit) {
    for (i, (tag, phase)) in [("Focus", 0.352), ("Second", 0.626)].into_iter().enumerate() {
        let (n, e, h) = (i as f32, &b.act.events[i], b.h);
        let age = b.s - e.time;
        b.prime(k, tag, ease((age + 0.4) / 0.3) * (1. - ease(age / 0.06)), h * 0.17);
        b.edge(k, tag, phase, 0.07, h * 0.09, EMBER);
        b.blow(k, tag, [phase, e.time], h * (0.34 + 0.1 * n), false, Spray::Hot);
        let p = b.tip_at(tag, phase);
        let floor = b.floor(p);
        k.spray(p, age / 0.4, b.forward, h * 0.9, EMBER, Spray::Spark.scatter(17 + i as i32 * 30, k.many(44, 35)));
        k.billow(floor, age, e.r * (0.7 + 0.5 * n), SOIL);
        if i == 1 {
            k.fault(floor, age, e.r * 0.85, EMBER, 9.);
            k.debris(floor, h * 0.55, age, 53, 0.05, k.solo)
        }
    }
}
