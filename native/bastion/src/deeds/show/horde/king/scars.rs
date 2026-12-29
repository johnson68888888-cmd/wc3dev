//! Ground wounds left by the fists of the king and the arrival of his guard.
use super::*;

pub fn scar(k: &mut Kit, v: &Verse, age: f32) {
    let p = [v.p.0, k.floor(v.p.0, v.p.1) + 0.05, v.p.1];
    let seed = ((v.p.0 * 7. + v.p.1 * 13.).round().abs() as i32 + v.at as i32) % 89;
    match Wound::of(v.n) {
        Wound::Slam => slam(k, p, v.reach, age, seed),
        Wound::Echo => echo(k, p, v.reach, age, seed),
        Wound::Nova => nova::nova(k, p, v.reach, age, seed),
        Wound::Call => graves(k, p, v.yaw, v.reach, age, seed),
    }
}
fn slam(k: &mut Kit, p: P3, r: f32, age: f32, seed: i32) {
    let (down, cool) = (sunk(age), (-age * 1.7).exp());
    k.strike(p[0], p[2], r * 0.95, DRY, 1. - down);
    k.jolt([p[0], p[2], 0.75 * (-age * 7.).exp()]);
    k.light(add(p, [0., 1.1, 0.]), LAMP, 46. * (-age * 3.2).exp() + 3. * (1. - down), r * 2.6);
    k.spill(p, r * 0.62, seed as f32, [age, 1. - down], mul(BILE, 0.5), 9);
    k.fault(p, age * 0.62, r * 1.02, VEIN, seed as f32);
    // Broken plates, small ones everywhere, great ones at the rim, high on some sides and open on others.
    for i in 0..k.many(46, 20) {
        let id = i + seed * 73;
        let turn = i as f32 * 2.4 + dice(id, 1) * 0.9;
        let far = r * (0.24 + 0.68 * dice(id, 2).sqrt());
        let size = rare(id, 3);
        let up = heave((age - far * 0.022) / 0.17) * (1. - down);
        let q = k.around(p, turn, far, 0.);
        slab(k, q, turn, [0.24 + 0.85 * size, 0.4 + 1.1 * size], [up, 0.4 + 0.7 * dice(id, 4)], cool, id)
    }
    for i in 0..k.many(17, 9) {
        let id = i + seed * 17;
        let turn = (i as f32 + 0.9 * dice(id, 5)) / 17. * TAU;
        let surge = 0.5 + 0.5 * (turn * 2. + seed as f32).sin() * (turn * 3. + 2.1).sin();
        if surge < 0.28 {
            continue;
        }
        let q = k.around(p, turn, r * (0.68 + 0.24 * dice(id, 6)), 0.);
        let up = heave((age - 0.03 - 0.06 * dice(id, 7)) / 0.2) * (1. - down);
        let high = 0.8 + 2.4 * surge * rare(id, 8);
        slab(k, q, turn, [0.4 + 0.3 * high, high], [up, 0.5], 1.2 * cool, id);
        if i % 3 == 0 {
            gush(k, q, age - 0.05, 1.3 + 2.2 * surge, id)
        }
    }
    gush(k, p, age, 3.6, seed);
    gush(k, add(p, [0.6, 0., 0.4]), age - 0.06, 2.7, seed + 3);
    k.debris(p, r * 1.05, age, seed, 0., true);
    k.spray(p, age / 0.8, [0., 0.4, 0.], r * 1.5, ROT, Spray::Venom.scatter(seed, 60));
    k.spray(p, age / 0.55, [0., 0.6, 0.], r * 1.2, PALE, Spray::Spark.scatter(seed + 7, 22));
    k.billow(p, age, r * 1.25, SOIL);
    reek(k, p, r, age - 0.2, 12, seed)
}
/// The ground gives a second time outside the first break. It bursts at uneven places on its way out.
fn echo(k: &mut Kit, p: P3, r: f32, age: f32, seed: i32) {
    let inner = r * 0.6;
    let (run, down) = (r - inner, sunk(age + 0.35));
    k.jolt([p[0], p[2], 0.42 * (-age * 6.).exp()]);
    for i in 0..k.many(64, 30) {
        let id = i + seed * 59;
        let turn = (i as f32 + (dice(id, 21) - 0.5) * 1.4) * 2.399;
        let far = inner + 0.2 + (run - 0.5) * dice(id, 22);
        let own = age - (far - inner) / run * 0.26 - 0.05 * dice(id, 23);
        if own <= 0. {
            continue;
        }
        let surge = 0.5 + 0.5 * (turn * 2. + seed as f32).sin() * (turn * 3. + 1.3).sin();
        let size = rare(id, 24) * (0.35 + surge);
        let q = k.around(p, turn, far, 0.);
        let up = heave(own / 0.16) * (1. - down);
        let heat = 1.1 * (-own * 1.8).exp();
        slab(k, q, turn, [0.24 + 0.85 * size, 0.4 + 1.6 * size], [up, 0.4 + 0.6 * dice(id, 25)], heat, id);
        if i % 5 == 0 && surge > 0.3 {
            gush(k, q, own, 1.1 + 2.2 * surge, id);
            k.debris(q, 0.9, own, id % 97, 0., i % 10 == 0)
        }
    }
    for i in 0..5 {
        let q = k.around(p, i as f32 * 1.26 + seed as f32, inner + run * 0.5, 0.);
        k.strike(q[0], q[2], run * 0.75, DRY, 1. - down)
    }
    k.billow(p, age - 0.05, r * 1.1, SOIL);
    k.light(add(p, [0., 0.8, 0.]), LAMP, 26. * (-age * 3.5).exp(), r * 1.7);
    reek(k, p, r, age, 8, seed + 5)
}
/// One strand of life wrung out of the ground.
fn soul(k: &mut Kit, p: P3, age: f32, high: f32, seed: i32) {
    wrung(k, p, age, high, seed, [ROT, PALE])
}
pub(super) fn wrung(k: &mut Kit, p: P3, age: f32, high: f32, seed: i32, [deep, pale]: [Hue; 2]) {
    let u = age / (0.75 + 0.5 * dice(seed, 41));
    if !(0. ..1.).contains(&u) {
        return;
    }
    let (turn, spin) = (dice(seed, 42) * TAU, 2.5 + 2. * dice(seed, 43));
    let head = high * (1. - (1. - u).powi(3));
    let path = |f: f32| {
        let y = head * (1. - 0.75 * f);
        let a = turn + spin * (y / high) + u * 2.;
        let w = 0.35 * (y / high) + 0.05;
        add(p, [a.sin() * w, y, a.cos() * w])
    };
    let c = ink(pale, 1.2 * (1. - u) * sat(u * 8.));
    k.plume(Sheet::Breath, paint(seed as f32, 0.2 + 0.6 * u, ink(deep, 0.8 * (1. - u))), 9, &path, &|f| {
        0.42 * (1. - 0.6 * f)
    });
    k.trail(&path, 10, 0.07, c, 0.95);
    k.spark(path(0.), 0.2, 1.4 * (1. - u), pale, 1.4)
}
/// Four graves burst round him, and his guard climbs out.
fn graves(k: &mut Kit, p: P3, yaw: f32, r: f32, age: f32, seed: i32) {
    for i in 0..4 {
        let turn = yaw + i as f32 * TAU / 4.;
        let q = k.around(p, turn, r, 0.05);
        let own = age - 0.05 * i as f32;
        if own < 0. {
            continue;
        }
        let id = seed + i * 23;
        k.strike(q[0], q[2], 1.25, DRY, 1. - sunk(own));
        for j in 0..k.many(13, 7) {
            let n = j + id * 7;
            let a = j as f32 * TAU / 13. + dice(n, 51);
            let s = k.around(q, a, 0.95 + 0.35 * dice(n, 52), 0.);
            let high = 0.6 + 1.1 * rare(n, 53);
            slab(
                k,
                s,
                a,
                [0.3 + 0.35 * dice(n, 54), high],
                [heave(own / 0.2) * (1. - sunk(own)), 0.75],
                (-own * 1.4).exp(),
                n,
            )
        }
        k.debris(q, 1.5, own, id, 0., true);
        gush(k, q, own, 2.6, id);
        reek(k, q, 1.5, own, 6, id);
        soul(k, add(q, [0.3, 0., 0.2]), own, 3.2, id);
        soul(k, add(q, [-0.3, 0., -0.1]), own - 0.12, 2.6, id + 1);
        k.light(add(q, [0., 0.7, 0.]), LAMP, 14. * (-own * 2.).exp(), 4.5)
    }
}
