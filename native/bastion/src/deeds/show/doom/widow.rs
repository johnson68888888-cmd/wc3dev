//! What the pale widow does to the world: the marks of her claws, red rain and its thorns, her coffins, the bats she
//! becomes, and the bud of blood that shuts round her as she wakes.
use super::super::super::doom::{Stunt, shower, summon, swap};
use super::blood::*;
use super::kit::*;
use super::night::{Crag, Stone, jut};
use super::*;

/// Five marks of a claw fly on from her hand, and where they passed the ground stands up in crystal. Its path: which
/// way the hand went, how big it is, and how long the crystal stands.
pub fn claw(s: &mut Storm, o: &Mark, a: f32) {
    let [side, big, stands] = [o.path[0], o.path[1], o.path[2]];
    let left = 1. - a / 0.42;
    if left > 0. {
        for k in 0..2 {
            let far = 5. + (o.size * 0.86 - 5.) * spent((a + 0.02) * (13. - 4. * k as f32));
            let (x, z) = o.from(far, 0., 0.);
            let p = [x, s.floor(x, z) + 7.4 - k as f32 * 2., z];
            s.claw(p, [o.yaw + side * 0.12, side * 0.5], [13. * big, 17.], left, o.seed + k, 5.)
        }
    }
    // Five furrows across her front, each later the farther it lies.
    for i in 0..15 {
        let (lane, u) = ((i % 5) as f32, (i / 5) as f32 / 2.);
        let r = o.size * (0.42 + 0.115 * lane);
        let w: f32 = side * (0.62 - 1.24 * u) + 0.1 * dice(o.seed + i, 1);
        let (x, z) = o.from(r * w.cos(), r * w.sin(), 0.);
        let b = a - 0.03 - 0.05 * u - 0.012 * lane;
        let long = (4. + 2.6 * dice(o.seed + i, 2)) * big;
        let turn = o.yaw - side * 1.1;
        let own = Crag { kind: Stone::Thorn, turn, lean: 0.75, long, slim: 0.8, stands, pieces: 3, fling: 7. };
        s.crag(x, z, b, own, o.seed + i * 37);
        let y = s.floor(x, z);
        if i % 2 == 1 {
            s.spray(
                [x, y + 0.8, z],
                b,
                Fragments { n: 5, speed: 9. * big, size: 0.55 },
                o.seed + i * 9,
                Some(o.yaw - side * 0.9),
            )
        }
        if i % 3 == 0 {
            s.hurl([x, z], 0.3, b, Fragments { n: 2, speed: 7. * big, size: 0.8 }, o.seed + i * 7)
        }
    }
    for i in 0..7 {
        let w: f32 = side * (0.7 - 0.23 * i as f32);
        let (x, z) = o.from(o.size * 0.7 * w.cos(), o.size * 0.7 * w.sin(), 0.);
        let p = [x, s.floor(x, z) + 0.5 + a, z];
        s.clod(p, 1.4 + a * 3., o.seed + i, 0.15 + a * 0.85, if i % 2 == 1 { CLOD } else { HAZE })
    }
}
/// Her fist shuts: what stuck in them comes out as a flower of crystal.
pub fn clench(s: &mut Storm, o: &Mark, a: f32) {
    for (i, at) in o.path.chunks(2).enumerate() {
        let (x, z, i) = (at[0], at[1], i as i32);
        let j = o.seed + i * 31;
        let b = a - 0.04 * dice(j, 1);
        let y = s.floor(x, z);
        s.thorns(x, z, b, Bed { r: 0.6, n: 5, long: 7., stands: 0.2, lean: 1. }, j);
        s.spray([x, y + 1.6, z], b, Fragments { n: 9, speed: 10., size: 0.65 }, j, None);
        if i % 2 == 0 {
            s.crown([x, z], b, 0.8, 4.4, j, 2.)
        }
        if b > 0. && b < 0.18 {
            s.glow([x, y + 1.8, z], 2.6, ROSE, 0.8 * (1. - b / 0.18))
        }
    }
}
/// A pact called in: the crystal stands up out of the wound.
pub fn bloom(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.thorns(x, z, a, Bed { r: 0.8, n: 7, long: 3.6, stands: 0.28, lean: 0.9 }, o.seed);
    s.crown([x, z], a, 0.9, 3.4, o.seed, 2.);
    if a < 0.3 {
        s.glow([x, y + 1.8, z], 3.4, ROSE, 0.8 * (1. - a / 0.3))
    }
}
/// One shower on (x, z), `b` seconds after it strikes; it begins to fall before that.
fn downpour(s: &mut Storm, o: &Mark, x: f32, z: f32, b: f32, i: i32) {
    let (y, r, seed) = (s.floor(x, z), o.size, o.seed);
    let (sy, cy) = o.yaw.sin_cos();
    if b > -0.32 && b < 0.42 {
        for k in 0..84 {
            let j = seed + i * 97 + k * 5;
            let (dx, dz) = turned(dice(j, 1) * TAU, r * dice(j, 2).sqrt());
            let h = 26. * (1. - (b + 0.32 - 0.36 * dice(j, 3)) / 0.32);
            if !(0. ..=26.).contains(&h) {
                continue;
            }
            // It slants, the way the umbrella threw it.
            let p = [x + dx - sy * h * 0.4, y + h, z + dz - cy * h * 0.4];
            let up = 4.5 + 3. * dice(j, 4);
            s.strand(p, add(p, [-sy * up * 0.4, up, -cy * up * 0.4]), 0.95, j, 0.2)
        }
    }
    if b <= 0. {
        return;
    }
    s.thud(x, z, b, 0., 0.04);
    s.spill(x, z, r * 1.05, seed + i, b / 6.);
    s.crown([x, z], b, r * 0.45, 2.6, seed + i, 3.);
    for k in 0..5 {
        let (dx, dz) = turned(k as f32 / 5. * TAU + i as f32, r * 0.6);
        s.spray([x + dx, y + 0.2, z + dz], b, Fragments { n: 6, speed: 6., size: 0.4 }, seed + k * 31 + i * 7, None)
    }
    let bed = Bed { r: r * 0.9, n: 15, long: 4.6, stands: 0.5, lean: 0.5 };
    s.thorns(x, z, b - shower::THORNS, bed, seed + i * 53);
    s.haze([x, y + 0.6, z], b, 9, r, 1.4, seed + i * 19)
}
pub fn showers(s: &mut Storm, o: &Mark, a: f32) {
    // What the umbrella threw up.
    if a < 0.45 {
        for k in 0..26 {
            let j = o.seed + k * 3;
            let (dx, dz) = turned(dice(j, 1) * TAU, 6. * dice(j, 2) * a);
            let p = add(o.p, [dx, 46. * a * (0.7 + 0.5 * dice(j, 3)), dz]);
            s.gore(p, [0., 40., 0.], 0.9 * dice(j, 4), 0.9)
        }
    }
    for i in 0..shower::FALLS {
        let at = shower::FIRST + shower::BEAT * i as f32;
        if o.cut.is_none_or(|c| c >= at) {
            let k = i as usize * 2;
            downpour(s, o, o.path[k], o.path[k + 1], a - at, i)
        }
    }
}
/// The ground breaks where a coffin comes through; when its lid falls, what was shut in comes out first.
pub fn coffin(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.stirred(x, z, a, 3.6, 16, o.seed);
    s.crown([x, z], a - 0.06, 2.6, 7., o.seed, 2.);
    s.spill(x, z, 4.6, o.seed, a / 8.5);
    let b = a - summon::LIDS;
    if b <= 0. {
        return;
    }
    s.thud(x, z, b, 0., 0.05);
    let (px, pz) = o.from(2., 0., 0.);
    s.spray([px, y + 4., pz], b, Fragments { n: 16, speed: 11., size: 0.7 }, o.seed + 3, Some(o.yaw));
    for i in 0..12 {
        let j = o.seed + i;
        let far = 1. + 6. * spent(b * 2.2) * (0.4 + 0.6 * dice(j, 1));
        let (px, pz) = o.from(far, (dice(j, 2) - 0.5) * (2. + 3. * b), 0.);
        let p = [px, s.floor(px, pz) + 0.7 + 1.6 * dice(j, 3), pz];
        s.clod(p, 1.3 + b, j, 0.1 + b * 0.55, HAZE)
    }
    for i in 0..7 {
        let j = o.seed + i * 7;
        let u = (b - 0.05 * i as f32) / 0.9;
        if u > 0. && u < 1. {
            let (tx, tz) = o.from(10. + 6. * dice(j, 1), (dice(j, 2) - 0.5) * 16., 0.);
            s.flit([[x, y + 5., z], [tx, y + 13. + 9. * dice(j, 3), tz]], u, 3., 1.5, j, (1. - u) * 4.)
        }
    }
}
/// The box itself, for as long as it stands. `t`: seconds since it was called.
pub fn stands(s: &mut Storm, x: f32, z: f32, yaw: f32, t: f32) {
    if t <= 0. {
        return;
    }
    let up = jut(t / (summon::STAND * 1.6));
    let b = t - summon::LIDS;
    // Thrown open, against its stop, and back a little.
    let open = if b > 0. { 2.15 * (1. - (-b * 16.).exp() * (b * 19.).cos()) } else { 0. };
    s.casket(x, z, yaw, up, open, 0.03 * (t * 40.).sin() * (-t * 5.).exp())
}
pub fn splinters(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    for h in [1.5, 4., 6.5] {
        s.chips([x, y + h, z], a, 13, 9., 2.4, o.seed + (h * 10.) as i32)
    }
    s.hurl([x, z], 1., a, Fragments { n: 10, speed: 8., size: 1.1 }, o.seed);
    s.crown([x, z], a, 1.8, 5., o.seed, 2.)
}
/// She comes apart into bats, they bite, and gather where she will be.
pub fn bats(s: &mut Storm, o: &Mark, a: f32) {
    let ([x, y, z], tx, tz) = (o.p, o.path[0], o.path[1]);
    let to = s.floor(tx, tz);
    for i in 0..95 {
        let j = o.seed + i * 3;
        let u = (a - 0.12 * dice(j, 1)) / (swap::CROSSES - 0.16 + 0.1 * dice(j, 2));
        if u > 0. && u < 1.25 {
            let r = 2. + 3.6 * dice(j, 4);
            let own = [r * (i as f32).sin(), 18. * dice(j, 3), r * (i as f32).cos()];
            s.flit([add([x, y, z], own), add([tx, to, tz], own)], sat(u), 5.5, 2.1, j, (1.25 - u) * 4.)
        }
    }
    s.crown([x, z], a, 2.6, 5., o.seed, 3.);
    s.spill(x, z, 4., o.seed, a / 4.);
    s.haze([tx, to + 6., tz], a - 0.38, 14, 4.5, 2.2, o.seed);
    if a < 0.5 {
        s.clod([x, y + 6. + a * 8., z], 5. * (1. + a), o.seed, 0.25 + a, HAZE)
    }
}
/// Seconds after she begins to wake: when the bud is shut, and when it goes to pieces (the first blow of Unfurl).
const SHUT: f32 = 1.35;
const SPLIT: f32 = 3.1;
struct Ring {
    n: i32,
    r: f32,
    long: f32,
    wide: f32,
    turn: f32,
}
fn ring(s: &mut Storm, o: &Mark, w: &Ring, grown: f32, open: f32, heat: f32, belly: f32) {
    if grown <= 0. {
        return;
    }
    for i in 0..w.n {
        let j = o.seed + i * 7 + w.n;
        let turn = (i as f32 + 0.16 * dice(j, 1)) / w.n as f32 * TAU + w.turn;
        let (dx, dz) = turned(turn, w.r);
        let (x, z) = (o.p[0] + dx, o.p[2] + dz);
        let y = s.floor(x, z) - 0.5 - w.long * 0.12 * (1. - grown) - 2. * sat(-open * 3.);
        let own = Petal {
            yaw: turn + PI,
            open: open + 0.07 * (dice(j, 3) - 0.5),
            long: w.long * (0.92 + 0.16 * dice(j, 2)) * grown,
            wide: w.wide * grown,
            heat,
            twist: 0.1 * (dice(j, 4) - 0.5),
            belly: belly * grown,
        };
        s.petal([x, y, z], own)
    }
}
pub fn bud(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    let wilt = o.cut.map_or(1., |c| 1. - sat((a - c) * 1.4));
    s.spill(x, z, 9., o.seed, 0.02 + 0.6 * sat(a / 9.));
    if a >= SPLIT || wilt <= 0. {
        return;
    }
    s.stirred(x, z, a - 0.1, 5., 18, o.seed);
    let strain = sat((a - SHUT - 0.2) / (SPLIT - SHUT - 0.2));
    let heat = 0.35 + 1.7 * strain * strain;
    // The outer ring is up first and shuts last.
    let inner = Ring { n: 6, r: 5.4, long: 30., wide: 11., turn: 0.5 };
    let outer = Ring { n: 7, r: 7.4, long: 26., wide: 12., turn: 0. };
    let swell = 0.09 * strain * (a * 9.).sin().powi(2);
    let shuts = |from: f32, over: f32| 1. - glide((a - from) / over);
    let up = |t: f32| spent(sat(t / 0.8) * 4.) * wilt;
    ring(s, o, &inner, up(a - 0.12), 0.7 * shuts(0.35, 0.8) - 0.34 + swell, heat, 4.4);
    ring(s, o, &outer, up(a), 1.05 * shuts(0.5, 0.85) - 0.4 + swell, heat, 5.);
    for i in 0..6 {
        let (dx, dz) = turned(i as f32 / 6. * TAU + 0.4, 5.6);
        let h = 22. * (0.2 + 0.6 * dice(o.seed + i, 1));
        let k = strain * wilt;
        let power = 0.55 * k * (0.75 + 0.25 * (a * 23. + i as f32 * 2.).sin());
        s.glow([x + dx, y + h, z + dz], 2.4 + 1.2 * k, ROSE, power)
    }
    // Blood is drawn in from all round while it is shut.
    for i in 0..26 {
        let own = a * 0.9 + dice(o.seed + i, 1);
        let k = o.seed + i * 5 + own.floor() as i32 * 77;
        let u = own.fract();
        let (dx, dz) = turned(dice(k, 2) * TAU, 1.);
        let r = 7. + 13. * (1. - u * u);
        if a > 0.7 {
            let p = [x + dx * r, s.floor(x + dx * r, z + dz * r) + 0.4 + 5. * u * u, z + dz * r];
            s.gore(p, [-dx * 14., 5., -dz * 14.], 0.7 * sat(u * 4.), 0.9)
        }
    }
    // The umbrella goes to pieces inside it.
    s.chips([x, y + 19., z], a - 1.3, 16, 7., 1.8, o.seed)
}
pub fn unfurl(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    s.petals([x, y + 3., z], a, Storms { n: 44, r: 5., high: 20., long: 7.5, speed: 30. }, o.seed);
    s.crown([x, z], a, 5., 13., o.seed, 9.);
    s.crown([x, z], a - 0.06, 8., 7., o.seed + 5, 10.);
    for h in [5, 13] {
        let p = [x, y + h as f32, z];
        s.spray(p, a, Fragments { n: 34, speed: 20., size: 1.05 }, o.seed + h * 7, None);
        s.chips(p, a, 16, 18., 2.6, o.seed + h * 3)
    }
    s.stirred(x, z, a, 6., 16, o.seed);
    for i in 0..80 {
        let j = o.seed + i * 5;
        let u = (a - 0.1 * dice(j, 3)) / (1. + 0.5 * dice(j, 4));
        if u > 0. && u < 1. {
            let (dx, dz) = turned(dice(j, 1) * TAU, 18. + 18. * dice(j, 2));
            let to = [x + dx, y + 12. + 22. * dice(j, 5), z + dz];
            s.flit([[x, y + 8., z], to], u, 4., 2., j, (1. - u) * 3.)
        }
    }
}
pub fn breathe(s: &mut Storm, b: &Body) {
    if b.of.act == Stunt::Talons {
        grown(s, b, &["L"], [0.1, 1.05])
    }
}
