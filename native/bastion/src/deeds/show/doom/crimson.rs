//! The awakened widow, her lance, bats and puppets.
mod banquet;
mod dance;
use super::super::super::doom::{Stunt, lance, puppets, rip, swarm, waltz};
use super::blood::*;
use super::kit::*;
use super::*;
use banquet::hushed;
pub(super) use banquet::{encore, floor};
use dance::dances;
use waltz::Floor;

/// Both hands torn apart: two huge sets of marks cross and run on, and behind them the furrows stand up.
pub fn crossed(s: &mut Storm, o: &Mark, a: f32) {
    let left = 1. - a / 0.42;
    if left > 0. {
        for side in [1, -1] {
            for k in 0..2 {
                let far = 5. + (o.size - 6.) * sat(a / 0.3 - 0.12 * k as f32);
                let (x, z) = o.from(far, side as f32 * 0.6, 0.);
                let p = [x, s.floor(x, z) + 9., z];
                let wide = 17. - 3. * k as f32;
                s.claw(p, [o.yaw, side as f32 * 0.78], [wide, 20.], left.powf(0.7), o.seed + k + side, 5.)
            }
        }
    }
    for i in 0..16 {
        let u = (i / 2) as f32 / 7.;
        let side = if i % 2 == 1 { 1. } else { -1. };
        // The two lines cross half way.
        let (x, z) = o.from(4. + (o.size - 5.) * u, side * rip::HALF * 0.95 * (1. - 2. * u), 0.);
        let y = s.floor(x, z);
        let b = a - 0.05 - 0.2 * u;
        s.spray([x, y + 0.6, z], b, Fragments { n: 7, speed: 11., size: 0.7 }, o.seed + i * 11, Some(o.yaw));
        s.hurl([x, z], 0.4, b, Fragments { n: 2, speed: 10., size: 1.2 }, o.seed + i * 5);
        if b > 0. {
            s.clod([x, y + 0.6 + b, z], 1.5 + b * 3., o.seed + i, 0.1 + b * 0.8, HAZE)
        }
        let w = [o.yaw + side * 0.5, 0.4, 4.5 + 5.5 * u, 0.45];
        s.spire(x, z, a - rip::WAIT - 0.13 * u, w, o.seed + i * 41)
    }
    let (x, z) = o.from(o.size * 0.5, 0., 0.);
    s.thud(x, z, a, rip::WAIT, 0.09)
}
/// Through all of them in a blink, and where it stands a forest opens round it. Its path: where it stands.
pub fn lanced(s: &mut Storm, o: &Mark, a: f32) {
    let (tx, tz) = (o.path[0], o.path[1]);
    let ty = s.floor(tx, tz);
    let way = less([tx, ty - 2., tz], o.p);
    let d = dot(way, way).sqrt();
    let u = sat(a / lance::FLIGHT);
    let back = 13. / d;
    let mid = |k: f32| add(o.p, mul(way, k - back));
    let b = a - lance::FLIGHT;
    let ends = b - lance::BLOOMS - 0.75;
    if ends < 0. {
        let heat = 1.1 + 1.6 * (-b * 6.).exp().min(1.) + 1.5 * sat(1. + ends / 0.25).powi(2);
        s.skewer(mid(u), way, 32., 38., a * 9., heat)
    }
    // What it left in the air: threads wound about its way, and rings that burst off it.
    let left = 1. - a / 0.4;
    let yaw = way[0].atan2(way[2]);
    if left > 0. {
        for k in 0..3 {
            let at = |v: f32| {
                let w = v * 11. + k as f32 * 2.1 + a * 6.;
                add(mid(u.min(v) + back * 0.4), [w.sin() * 1.1, w.cos() * 1.1, (w * 1.3).cos() * 0.8])
            };
            for i in 0..6 {
                if u > i as f32 / 6. {
                    s.strand(at(i as f32 / 6.), at((i + 1) as f32 / 6.), 3. * left, o.seed + k, 1.3 * left)
                }
            }
        }
        for i in 1..4 {
            if u > i as f32 / 4. {
                s.claw(mid(i as f32 / 4.), [yaw, i as f32], [5. + 8. * spent(a * 9.), 7.], left * 0.8, o.seed + i, 2.)
            }
        }
    }
    if b <= 0. {
        return;
    }
    s.thud(tx, tz, b, 0., 0.12);
    s.stirred(tx, tz, b, 5., 18, o.seed);
    s.crown([tx, tz], b, 2.4, 8., o.seed, 5.);
    s.spray([tx, ty + 1., tz], b, Fragments { n: 26, speed: 16., size: 0.9 }, o.seed, Some(yaw));
    s.spill(tx, tz, o.size, o.seed, b / 6.);
    forest(s, tx, tz, o.size, b - lance::BLOOMS, o.seed);
    if ends > 0. {
        for i in 0..6 {
            s.chips(mid(1. - i as f32 * back * 0.32), ends, 9, 11., 2.6, o.seed + i * 61)
        }
    }
}
/// Spires from the middle outwards, the tallest inside.
fn forest(s: &mut Storm, x: f32, z: f32, r: f32, b: f32, seed: i32) {
    if b <= 0. {
        return;
    }
    s.thud(x, z, b, 0., 0.1);
    for i in 0..17 {
        let j = seed + i * 31;
        let k = ((i as f32 + 0.6) / 17.).sqrt();
        let turn = i as f32 * 2.4;
        let w = [turn, 0.12 + 0.5 * k, 11.5 - 5.5 * k + 1.6 * dice(j, 1), 0.75 - 0.16 * k];
        let (dx, dz) = turned(turn, r * k);
        s.spire(x + dx, z + dz, b - 0.15 * k, w, j)
    }
    s.crown([x, z], b, r * 0.6, 7., seed + 3, 6.);
    s.haze([x, s.floor(x, z) + 1., z], b, 14, r, 2.4, seed)
}
/// She comes apart, and all of her rolls over them like a river in the air.
pub fn river(s: &mut Storm, o: &Mark, a: f32) {
    let runs = swarm::TO - swarm::FROM - 0.1;
    for i in 0..250 {
        let j = o.seed + i * 3;
        let u = (a - 0.336 * dice(j, 1)) / (runs - 0.12 + 0.1 * dice(j, 2));
        if u <= -0.12 || u >= 1.12 {
            continue;
        }
        let (side, high, wind) = (2. * dice(j, 3) - 1., dice(j, 4), dice(j, 5) * TAU);
        let at = |s: &Storm, k: f32| {
            let v = sat(k);
            // Out of her body, wide over them, and together again.
            let wide = 1.4 + (swarm::HALF + 1.6) * (PI * (v * 1.08).min(1.)).sin().max(0.).powf(0.7);
            let (x, z) = o.from(o.size * k, side * wide + 1.1 * (k * 13. + wind).sin(), 0.);
            let body = 2. + 15. * high;
            let low = 1.2 + 10. * high + 1.3 * (k * 11. + wind).sin();
            [x, s.floor(x, z) + body + (low - body) * sat((PI * v).sin() * 2.4), z]
        };
        let wide = (1.8 + 1.5 * dice(j, 6)) * sat((u + 0.12) * 9.) * sat((1.12 - u) * 9.);
        s.bat_along(at, u, wide, j)
    }
    s.crown([o.p[0], o.p[2]], a, 2.6, 8., o.seed, 4.);
    for i in 0..12 {
        let v = (i as f32 + 0.5) / 12.;
        let b = a - runs * v;
        if b <= 0. {
            continue;
        }
        let j = o.seed + i;
        let (x, z) = o.from(o.size * v, (dice(j, 1) - 0.5) * swarm::HALF * 1.4, 0.);
        // The blood it whips up on both sides of its way.
        let high = 7. + 3. * dice(j, 2);
        let rx = swarm::HALF * 0.8;
        let w = Curtain { yaw: o.yaw, rx, rz: 2.6, high, out: 3., hang: 0.08, fall: 0.6, ..Curtain::default() };
        s.sheet_of(x, z, b, w, o.seed + i * 3);
        let y = s.floor(x, z);
        s.spray([x, y + 1.4, z], b, Fragments { n: 9, speed: 10., size: 0.7 }, o.seed + i * 23, Some(o.yaw));
        if i % 2 == 1 {
            s.spill(x, z, 4.4, j, b / 6.)
        }
        s.clod([x, y + 1. + b, z], 2. + b * 3., j, 0.12 + b * 0.8, HAZE)
    }
}
/// She is herself again, and what was left over bursts away from her.
pub fn alight(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.crown([x, z], a, 3., 10., o.seed, 7.);
    s.crown([x, z], a - 0.06, o.size * 0.7, 5.5, o.seed + 4, 7.);
    s.spray([x, y + 4., z], a, Fragments { n: 30, speed: 17., size: 0.9 }, o.seed, None);
    for i in 0..11 {
        let turn = i as f32 / 11. * TAU;
        let (dx, dz) = turned(turn, o.size * 0.72);
        let w = [turn, 0.75, 6. + 1.5 * dice(o.seed + i, 1), 0.4];
        s.spire(x + dx, z + dz, a - 0.03, w, o.seed + i * 47)
    }
    for i in 0..50 {
        let j = o.seed + i * 5;
        let u = (a - 0.1 * dice(j, 1)) / (0.8 + 0.4 * dice(j, 2));
        if u > 0. && u < 1. {
            let (dx, dz) = turned(dice(j, 3) * TAU, 13. + 12. * dice(j, 4));
            s.flit([[x, y + 7., z], [x + dx, y + 9. + 16. * dice(j, 5), z + dz]], u, 3., 1.8, j, (1. - u) * 3.)
        }
    }
}
/// The threads bite: one splash for each.
pub fn strings(s: &mut Storm, o: &Mark, a: f32) {
    for (i, at) in o.path.chunks(2).enumerate() {
        let p = [at[0], s.floor(at[0], at[1]) + 1.8, at[1]];
        s.spray(p, a - 0.05, Fragments { n: 6, speed: 7., size: 0.5 }, o.seed + i as i32 * 9, None);
        s.spill(at[0], at[1], 1.7, o.seed + i as i32, a / 5.)
    }
}
/// Both fists: the heap of them is run through from every side and goes up as one fountain.
pub fn crush(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.stirred(x, z, a, 5., 20, o.seed);
    for i in 0..10 {
        let turn = i as f32 / 10. * TAU;
        let (dx, dz) = turned(turn, o.size);
        // They lean in over the heap.
        s.spire(x + dx, z + dz, a + 0.05, [turn + PI, 0.62, 9.5, 0.26], o.seed + i * 37)
    }
    let b = a - 0.24;
    s.thud(x, z, b, 0., 0.13);
    s.crown([x, z], b, 3., 15., o.seed, 6.);
    s.crown([x, z], b - 0.05, o.size, 8., o.seed + 4, 9.);
    for h in [3, 8] {
        let p = [x, y + h as f32, z];
        s.chips(p, b, 18, 17., 2.8, o.seed + h);
        s.spray(p, b, Fragments { n: 26, speed: 18., size: 1. }, o.seed + h * 3, None)
    }
    s.thorns(x, z, b, Bed { r: o.size, n: 14, long: 6., stands: 0.25, lean: 0.95 }, o.seed);
    s.haze([x, y + 3., z], b, 18, o.size * 1.6, 3., o.seed);
    s.spill(x, z, o.size * 1.3, o.seed, a / 6.)
}
/// Blood runs from b to the finger at a; it hangs through until it is pulled, and beads of it hurry along.
fn thread(s: &mut Storm, a: P3, b: P3, pull: f32, seed: i32) {
    let now = s.time;
    let sag = 2.2 * (1. - pull);
    let at = |u: f32| {
        let mut p = part(b, a, u);
        p[1] += 0.22 * (u * 14. + now * 11. + seed as f32).sin() - sag * 4. * u * (1. - u);
        p
    };
    for k in 0..6 {
        s.strand(at(k as f32 / 6.), at((k + 1) as f32 / 6.), 1. + 0.5 * pull, seed, 0.3 + 0.7 * pull)
    }
    for k in 0..3 {
        let u = (now * 1.8 + k as f32 / 3. + seed as f32 * 0.13).fract();
        s.gore(at(u), less(a, b), 0.55, 1.)
    }
}
/// Drops off the hem of one who hangs in the air.
fn drip(s: &mut Storm, [x, y, z]: P3) {
    for i in 0..7 {
        let own = s.time * 1.1 + dice(5 + i, 1);
        let k = 5 + i * 7 + (own.floor() as i32 % 4001) * 31;
        let u = own.fract();
        let (dx, dz) = turned(dice(k, 2) * TAU, 1.2 + 2.6 * dice(k, 3));
        let floor = s.floor(x + dx, z + dz);
        let h = y + 1.2 - floor - 36. * (u - 0.35).max(0.).powi(2);
        if h > 0. {
            let fall = if u > 0.35 { -9. } else { 0. };
            s.gore([x + dx, floor + h, z + dz], [0., fall, 0.], 0.3 * sat(u * 4.), 0.9)
        } else {
            s.spill(x + dx, z + dz, 0.7, k, 0.15 + (u - 0.6))
        }
    }
}
/// The lance grows out of what streams together over her hand, and points where it will go.
fn arm(s: &mut Storm, b: &Body) {
    let hit = 0.96;
    let grown = sat((b.t - 0.16) / 0.5);
    let Some((tip, ..)) = fingers(b, "R") else { return };
    if grown <= 0. || b.t >= hit {
        return;
    }
    let (x, z) = (b.of.aim.0 / b.of.k, b.of.aim.1 / b.of.k);
    let way = unit(less([x, s.floor(x, z) - 2., z], tip));
    let long = 32. * grown.powf(0.7);
    let at = add(tip, mul(way, 2. * grown));
    let heat = 0.5 + 1.6 * sat(b.t / hit).powi(3);
    s.skewer(at, way, long, 38. * grown.powf(0.4), s.time * 5., heat);
    for i in 0..16 {
        let u = (s.time * 2.2 + i as f32 * 0.23).fract();
        let w = i as f32 * 2.4 + u * 5.;
        let r = 7. * (1. - u);
        let p = add(at, mul(way, (((i * 7) % 16) as f32 / 16. - 0.5) * long));
        let p = add(p, [w.sin() * r, w.cos() * r * 0.6, w.cos() * r]);
        s.gore(p, [0., 4., 0.], 0.8 * u * (1. - grown * 0.5), 0.9)
    }
}
/// A thread from each finger to somebody who hangs on it.
fn pull(s: &mut Storm, b: &Body) {
    const BITES: f32 = 0.36;
    if b.t < BITES || b.t > puppets::DRAWS[1] + 0.02 {
        return;
    }
    let tight = sat((b.t - BITES) / 0.35);
    let hands = ["L", "R"].map(|h| fingers(b, h));
    for (i, p) in b.of.held.iter().enumerate() {
        let Some((tip, way, side)) = hands[i % 2] else { continue };
        let from = add(add(tip, mul(side, ((i / 2 % 5) as f32 - 2.) * 0.55)), mul(way, 3.2));
        let (x, z) = (p.p.0 / b.of.k, p.p.1 / b.of.k);
        thread(s, from, [x, s.floor(x, z) + (1.4 + p.up) / b.of.k, z], tight, i as i32 * 7 + 1)
    }
}
pub fn breathe(s: &mut Storm, b: &Body) {
    let span = match b.of.act {
        Stunt::Rip => [0.06, 1.05],
        Stunt::Puppets => [0.12, 2.],
        Stunt::Unfurl => [1.35, 2.3],
        _ => [0., 0.],
    };
    grown(s, b, &["L", "R"], span);
    let y = s.floor(b.p[0], b.p[2]);
    if b.of.act != Stunt::Death {
        drip(s, [b.p[0], y + 2., b.p[2]])
    }
    match b.of.act {
        Stunt::Lance => arm(s, b),
        Stunt::Puppets => pull(s, b),
        Stunt::Banquet => dances(s, b),
        _ => {}
    }
}
