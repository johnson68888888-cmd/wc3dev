//! What the widow awake does to the world: torn air and furrows, a lance as long as a tower and its forest, a river of
//! bats, puppets crushed together, and the waltz: a sword of blood, the silk it draws after it, white lines on
//! everybody, and the rose that lies there afterwards.
use super::super::super::doom::{Stunt, lance, puppets, rip, swarm, waltz};
use super::blood::*;
use super::kit::*;
use super::*;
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
                s.claw(p, o.yaw, side as f32 * 0.78, wide, 20., left.powf(0.7), o.seed + k + side, 5.)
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
        s.spray([x, y + 0.6, z], b, 7, 11., 0.7, o.seed + i * 11, Some(o.yaw));
        s.hurl(x, z, 0.4, b, 2, 10., 1.2, o.seed + i * 5);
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
                s.claw(mid(i as f32 / 4.), yaw, i as f32, 5. + 8. * spent(a * 9.), 7., left * 0.8, o.seed + i, 2.)
            }
        }
    }
    if b <= 0. {
        return;
    }
    s.thud(tx, tz, b, 0., 0.12);
    s.stirred(tx, tz, b, 5., 18, o.seed);
    s.crown(tx, tz, b, 2.4, 8., o.seed, 5.);
    s.spray([tx, ty + 1., tz], b, 26, 16., 0.9, o.seed, Some(yaw));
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
    s.crown(x, z, b, r * 0.6, 7., seed + 3, 6.);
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
    s.crown(o.p[0], o.p[2], a, 2.6, 8., o.seed, 4.);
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
        s.spray([x, y + 1.4, z], b, 9, 10., 0.7, o.seed + i * 23, Some(o.yaw));
        if i % 2 == 1 {
            s.spill(x, z, 4.4, j, b / 6.)
        }
        s.clod([x, y + 1. + b, z], 2. + b * 3., j, 0.12 + b * 0.8, HAZE)
    }
}
/// She is herself again, and what was left over bursts away from her.
pub fn alight(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.crown(x, z, a, 3., 10., o.seed, 7.);
    s.crown(x, z, a - 0.06, o.size * 0.7, 5.5, o.seed + 4, 7.);
    s.spray([x, y + 4., z], a, 30, 17., 0.9, o.seed, None);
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
            s.flit([x, y + 7., z], [x + dx, y + 9. + 16. * dice(j, 5), z + dz], u, 3., 1.8, j, (1. - u) * 3.)
        }
    }
}
/// The threads bite: one splash for each.
pub fn strings(s: &mut Storm, o: &Mark, a: f32) {
    for (i, at) in o.path.chunks(2).enumerate() {
        let p = [at[0], s.floor(at[0], at[1]) + 1.8, at[1]];
        s.spray(p, a - 0.05, 6, 7., 0.5, o.seed + i as i32 * 9, None);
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
    s.crown(x, z, b, 3., 15., o.seed, 6.);
    s.crown(x, z, b - 0.05, o.size, 8., o.seed + 4, 9.);
    for h in [3, 8] {
        let p = [x, y + h as f32, z];
        s.chips(p, b, 18, 17., 2.8, o.seed + h);
        s.spray(p, b, 26, 18., 1., o.seed + h * 3, None)
    }
    s.thorns(x, z, b, Bed { r: o.size, n: 14, long: 6., stands: 0.25, lean: 0.95 }, o.seed);
    s.haze([x, y + 3., z], b, 18, o.size * 1.6, 3., o.seed);
    s.spill(x, z, o.size * 1.3, o.seed, a / 6.)
}
/// The clock of what hangs in stopped time: it all but stands.
fn hushed(t: f32) -> f32 {
    use waltz::*;
    let still = (t - STOPS).clamp(0., RUNS - STOPS);
    t.min(STOPS) + still * 0.06 + (t - RUNS).max(0.)
}
/// The floor of the waltz and what hangs over it while time stands.
pub fn floor(s: &mut Storm, o: &Mark, a: f32) {
    let t = a + waltz::LAYS;
    let wilt = o.cut.map_or(1., |c| 1. - sat((a - c) * 3.));
    if wilt <= 0. || t > waltz::RUNS {
        return;
    }
    let [x, _, z] = o.p;
    s.gloom(x, z, o.size, sat(a * 4.) * wilt * if t < waltz::STOPS { 1. } else { 0.55 });
    s.spill(x, z, o.size * 0.5, o.seed, 0.03 + 0.1 * sat(a));
    let slow = hushed(t);
    // Beads that were rising to her hand when time stopped, and petals that were falling.
    for i in 0..130 {
        let j = o.seed + i * 3;
        let own = slow - waltz::LAYS - 0.6 * dice(j, 1);
        if own > 0. {
            let (dx, dz) = turned(dice(j, 2) * TAU, o.size * dice(j, 3).sqrt());
            let y = s.floor(x + dx, z + dz) + (6. + 12. * dice(j, 4)) * own;
            let size = (0.25 + 0.5 * dice(j, 5).powi(2)) * sat(own * 6.) * wilt;
            s.gore([x + dx, y, z + dz], [0., if t < waltz::STOPS { 9. } else { 0.6 }, 0.], size, 0.9)
        }
    }
    for i in 0..84 {
        let j = o.seed + i * 11;
        let own = slow - waltz::LAYS + 0.2;
        let turn = dice(j, 1) * TAU + own * 0.4;
        let (dx, dz) = turned(turn, o.size * dice(j, 2).sqrt());
        let low = s.floor(x + dx, z + dz);
        let y = low + 7. + 17. * dice(j, 3) - 6. * own + 0.4 * (own * 5. + i as f32).sin();
        let long = (1.5 + 1.2 * dice(j, 4)) * sat(a * 3.) * wilt;
        let f = i as f32;
        let own =
            Petal { yaw: turn * 3., open: own * 3.4 + f, long, wide: long, heat: 0.25, twist: own * 2. + f, belly: 0. };
        s.petal([x + dx, y.max(low + 0.2), z + dz], own)
    }
}
/// Petals laid out on the ground from the middle outwards: how many, how far out, how long, how far open, how late.
const RINGS: [[f32; 5]; 4] =
    [[5., 1.5, 9., 0.75, 0.], [8., 5., 11.5, 1.12, 0.04], [11., 10.5, 13., 1.36, 0.08], [15., 16.5, 13.5, 1.42, 0.12]];
/// Time runs on: all the white lines open at once, and where she danced there lies a rose. Its path: where she came
/// from, and where each of them stood.
pub fn encore(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    let men = &o.path[2..];
    let n = men.len() as i32 / 2;
    for (i, at) in men.chunks(2).enumerate() {
        let i = i as i32;
        let p = [at[0], s.floor(at[0], at[1]) + 3.2, at[1]];
        let flash = 1. - a / 0.13;
        if flash > 0. {
            s.slit(at[0], at[1], 0., false, i, 1.3 + a * 9., 3. * flash)
        }
        let few = if n > 30 { 2 } else { 5 };
        s.petals(p, a, Storms { n: few, r: 0.6, high: 2.5, long: 3.4, speed: 13. }, o.seed + i * 13);
        s.spray(p, a, 9, 14., 0.8, o.seed + i * 17, None);
        if i % 2 == 1 {
            s.chips(p, a, 4, 12., 1.7, o.seed + i * 29)
        } else {
            s.crown(at[0], at[1], a, 1.3, 6. + 3. * dice(i, 2), o.seed + i, 2.5)
        }
    }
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
/// Seconds of the waltz: the sword sets, her right hand has it, and it falls to petals again.
const SETS: [f32; 2] = [0.22, 0.51];
const TAKEN: [f32; 2] = [0.47, 0.57];
const SHEDS: [f32; 2] = [1.54, 1.72];
fn palm(b: &Body) -> Option<P3> {
    Some(part(b.on("HandL")?, b.on("NailL")?, 0.55))
}
fn dances(s: &mut Storm, b: &Body) {
    let t = b.t;
    let k = b.of.k;
    let f = Floor { x: b.of.aim.0 / k, z: b.of.aim.1 / k, fx: b.of.gate.0 / k, fz: b.of.gate.1 / k };
    let rings = spent(sat((t - waltz::STOPS) / 0.2) * 4.) / spent(4.);
    let felt = sat((t - waltz::STOPS) / 0.06) * (1. - sat((t - waltz::RUNS) / 0.1));
    let lip = felt * (1. - sat((t - waltz::STOPS - 0.14) / 0.14));
    s.hush(f.x, f.z, waltz::R * rings, felt, lip);
    silk(s, &f, t);
    let Some(hand) = palm(b) else { return };
    gathers(s, &f, b.p, hand, t);
    sword(s, b, hand, t);
    snaps(s, hand, t - waltz::SNAP);
    if (waltz::STOPS..waltz::RUNS).contains(&t) {
        cuts(s, b, &f)
    }
}
/// The sword over her left palm, then in her right hand; it goes from there as petals, from the point down.
fn sword(s: &mut Storm, b: &Body, hand: P3, t: f32) {
    let Some(f) = b.frame("Held", b.pose, b.whole()) else { return };
    let (at, [px, py, _]) = (f.p, f.axes);
    let u = glide((t - TAKEN[0]) / (TAKEN[1] - TAKEN[0]));
    let turn = b.yaw + 2.6 * (1. - glide(t / TAKEN[1]));
    let up = unit(part([0., 1., 0.], py, u));
    let side = part([turn.cos(), 0., -turn.sin()], px, u);
    let side = unit(less(side, mul(up, dot(side, up))));
    let p = part(add(hand, [0., 4.7 + 0.25 * (t * 5.).sin(), 0.]), at, u);
    let made = if t < SHEDS[0] {
        glide((t - SETS[0]) / (SETS[1] - SETS[0]))
    } else {
        1. - sat((t - SHEDS[0]) / (SHEDS[1] - SHEDS[0]))
    };
    s.brand(p, side, up, made, 0.35 + 1.4 * (-((t - 0.54) / 0.08).powi(2)).exp());
    for i in 0..12 {
        let u = i as f32 / 11.;
        let c = t - SHEDS[0] - (SHEDS[1] - SHEDS[0]) * (1. - u);
        if c > 0. && c < 0.9 {
            let turn = dice(i, 5) * TAU;
            let (dx, dz) = turned(turn, 4. * c);
            let q = add(add(p, mul(up, 13. * u)), [dx, -5. * c * c, dz]);
            let open = c * 5. + i as f32;
            let long = 1.7 * sat((0.9 - c) * 3.);
            s.petal(q, Petal { yaw: turn, open, long, wide: 1.7, heat: 0.5, twist: i as f32, belly: 0. })
        }
    }
}
/// Blood out of the ground and out of them winds itself into her palm.
fn gathers(s: &mut Storm, f: &Floor, her: P3, hand: P3, t: f32) {
    for i in 0..90 {
        let u = (t - 0.04 - 0.2 * dice(i, 1)) / 0.27;
        if u <= 0. || u >= 1. {
            continue;
        }
        let turn = dice(i, 2) * TAU;
        let (dx, dz) = turned(turn, if i % 3 > 0 { waltz::R * dice(i, 3).sqrt() } else { 8. });
        let (fx, fz) = if i % 3 > 0 { (f.x + dx, f.z + dz) } else { (her[0] + dx, her[2] + dz) };
        let v = u * u * (1.6 - 0.6 * u);
        let (sw, cw) = (turn + u * 7.).sin_cos();
        let w = (1. - v) * v * 4.5;
        let foot = [fx, s.floor(fx, fz) + 0.5, fz];
        let p = part(foot, add(hand, [0., 0.8, 0.]), v);
        let run = [(hand[0] - fx) * 2., 6., (hand[2] - fz) * 2.];
        s.gore(add(p, [sw * w, 10. * v * (1. - v), cw * w]), run, 0.75 * sat(u * 5.), 0.9)
    }
    // The pool in her hand, before it stands up as a sword.
    let pool = sat((t - 0.12) / 0.11) * (1. - sat((t - 0.33) / 0.14));
    if pool > 0. {
        for i in 0..9 {
            let w = i as f32 * 2.4 + t * 9.;
            let (dx, dz) = turned(w, if i > 0 { 0.7 * pool } else { 0. });
            s.gore(add(hand, [dx, 0.9 + 0.35 * (w * 1.7).sin(), dz]), [0., 3., 0.], 1.5 * pool, 1.)
        }
    }
}
/// What her fingers strike out of the air.
fn snaps(s: &mut Storm, hand: P3, a: f32) {
    s.thud(hand[0], hand[2], a, 0., 0.05);
    if a <= 0. || a > 0.7 {
        return;
    }
    for i in 0..9 {
        let turn = (i as f32 + dice(i, 4)) / 9. * TAU;
        let far = 1.2 + 6. * spent(a * 5.);
        let (dx, dz) = turned(turn, far);
        let p = add(hand, [dx, 0.6 * dice(i, 6) * far - 5. * a * a, dz]);
        let (open, long) = (a * 7. + i as f32, 0.75 * sat((0.7 - a) * 4.));
        s.petal(p, Petal { yaw: turn, open, long, wide: 0.75, heat: 0.5, twist: i as f32, belly: 0. })
    }
}
/// A line on each from the moment the ribbon passes. While she raises her hand they light up one after another, and the
/// snap of her fingers draws six more.
fn cuts(s: &mut Storm, b: &Body, f: &Floor) {
    let (t, k, n) = (b.t, b.of.k, b.of.held.len().max(1) as f32);
    for (i, p) in b.of.held.iter().enumerate() {
        let (x, z) = (p.p.0 / k, p.p.1 / k);
        let since = t - f.slice(x, z);
        let drawn = sat(since / 0.06);
        if drawn <= 0. {
            continue;
        }
        let lights = waltz::ENDS + 0.1 + (waltz::SNAP - waltz::ENDS - 0.3) * i as f32 / n;
        let dims = if t > waltz::SNAP { 0.3 } else { 1. };
        let lit = dims * (0.75 + 0.9 * (-since * 9.).exp() + 1.1 * sat((t - lights) / 0.05));
        let i = i as i32;
        s.slit(x, z, p.up / k, p.big, i, drawn, lit);
        for (j, at) in waltz::STRIKES.into_iter().enumerate() {
            let since = t - waltz::SNAP - at - 0.03 * dice(i, j as i32);
            if since > 0. {
                let own = i + 97 * (j as i32 + 1);
                let drawn = 0.35 + 1.15 * sat(since / 0.045);
                s.slit(x, z, p.up / k, p.big, own, drawn, 0.22 + 1.7 * (-since * 16.).exp())
            }
        }
    }
}
/// The ribbon of blood behind the dancing sword, along the way its point has gone, hanging where time hung it.
fn silk(s: &mut Storm, f: &Floor, t: f32) {
    const BEGINS: f32 = 0.98;
    const N: i32 = 220;
    let tight = sat((t - waltz::RUNS) / 0.07);
    let left = 1. - sat((t - waltz::RUNS - 0.05) / 0.32);
    let upto = t.min(waltz::ENDS);
    if upto <= BEGINS + 0.02 || left <= 0. {
        return;
    }
    let (span, drifts, calm) = (upto - BEGINS, hushed(t), 1. - tight);
    let shine = 0.1 * sat((t - waltz::ENDS) / 0.3) + 0.5 * tight;
    let mut long = 0.;
    let mut last = f.tip(BEGINS);
    for i in 0..N {
        let u = i as f32 / (N - 1) as f32;
        let p = f.tip(BEGINS + span * u);
        let q = f.tip(BEGINS + span * u + 0.004);
        long += away([p[0], 0., p[2]], [last[0], 0., last[2]]);
        last = p;
        let run = [q[0] - p[0], 0., q[2] - p[2]];
        let run = if dot(run, run) < 1e-8 { [0., 0., 1.] } else { unit(run) };
        // A point at both ends, and folds that wander along it.
        let wide = 1.9 * sat(u * 7.).powf(0.6) * sat((1. - u) * 26. + 0.12) * (1. - 0.6 * tight);
        let roll = calm * (0.75 * (long * 0.13 + drifts * 2.2).sin() + 0.35 * (long * 0.31 - drifts * 1.7).sin());
        let lift =
            calm * (1.5 * (long * 0.09 + 1.).sin() + 0.7 * (long * 0.23 + drifts * 1.5).sin()) * sat((1. - u) * 9.);
        let (sr, cr) = roll.sin_cos();
        let over = [-run[2] * sr, -cr, run[0] * sr];
        let at = [p[0], s.floor(p[0], p[2]) + p[1] + lift, p[2]];
        // Its folds take the light one after another.
        let fold = 0.6 + 0.4 * (long * 0.4 + roll * 3.).sin();
        let ink = [0.2 * fold + shine, 0.004, 0.012];
        s.strip(i == 0, add(at, mul(over, wide * 0.3)), mul(over, wide * 0.5), ink, left)
    }
}
impl Storm {
    /// One point of the ribbon of silk and half its width as a vector.
    fn strip(&mut self, first: bool, p: P3, d: P3, ink: P3, left: f32) {
        self.point(first, p, d, ink, -left)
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
