//! The five lairs as they give way: masonry driven out of a gate, a crystal of night that bursts and hangs in the air as
//! a fan of blades, a flood down the stairs of a palace, a hatch flung open, a furnace torn from inside. Transcribed
//! from gate-show, citadel-show, crystal-show, blade-fan, birth-show, hatch-show and furnace-show of the web game.
use super::blood::{HAZE, Petal, Storms};
use super::engine::Shower;
use super::night::{Stone, Wreck};
use super::*;

const HOT: [f32; 3] = [1., 0.3, 0.05];
fn soft(u: f32) -> f32 {
    let u = sat(u);
    u * u * (3. - 2. * u)
}
/// `chest`: where the middle of her is, for the widow, who is bats at first.
pub fn born(s: &mut Storm, o: &Mark, a: f32, chest: Option<P3>) {
    match o.path.first().map(|&f| f as usize) {
        Some(crate::war::SLAB) => citadel(s, o, a),
        Some(crate::war::SUNDER) => crystal(s, o, a),
        Some(crate::war::VIGIL) => court(s, o, a, chest),
        Some(crate::war::JAWS) => hatch(s, o, a),
        Some(crate::war::CANNON) => furnace(s, o, a),
        _ => {}
    }
}
/// The gate falls, the wall strains, his shoulders burst it, and the dead stand up along his way.
fn citadel(s: &mut Storm, o: &Mark, a: f32) {
    const GIVES: f32 = 0.38;
    const LIES: f32 = 0.72;
    const BREAKOUT: f32 = 2.6;
    const SLAM: f32 = 3.17;
    let (gx, gz) = o.from(16.5, 0., 0.);
    s.thud(gx, gz, a, GIVES, 0.05);
    s.thud(gx, gz, a, LIES, 0.07);
    s.thud(gx, gz, a, BREAKOUT, 0.1);
    let since = a - GIVES;
    if since > 0. && since < 1.1 {
        for i in 0..26 {
            let (x, z) = o.from(15.8 + spent(since * 4.) * 5. * dice(i, 1), (dice(i, 2) - 0.5) * 6.4, 0.);
            let y = s.floor(x, z) + 0.6 + 8. * dice(i, 3) * (1. - since * 0.5);
            s.clod([x, y, z], 1.4 + since * 2.6, i, 0.05 + since * 0.8, CLOD)
        }
    }
    let (x, z) = o.from(21.5, 0., 0.);
    s.hurl(x, z, 3., a - LIES, 12, 8., 0.9, 77);
    let strain = sat((a - 1.1) / 1.5).powf(1.5);
    if a > 1.1 && a < BREAKOUT {
        // Mortar runs out of every joint.
        for i in 0..54 {
            if dice(i, 1) > 0.25 + strain {
                continue;
            }
            let u = (a * (1.3 + dice(i, 2)) + dice(i, 3)).fract();
            let (x, z) = o.from(18. + 0.8 * dice(i, 4) + u * 0.8, (dice(i, 5) - 0.5) * 15., 0.);
            let y = 2. + 14. * dice(i, 6) - 8. * u * u;
            if y < 0.2 {
                continue;
            }
            let p = [x, s.floor(x, z) + y, z];
            s.clod(p, 0.5 + 1.1 * u, i, 0.12 + 0.8 * u, if i % 3 > 0 { CLOD } else { BONE });
            if i % 2 > 0 {
                s.from(x, z, i);
                s.rubble(Relic::Rock, p, [0.16 + 0.34 * dice(i, 7); 3], i as f32, u * 7., u * 5. + i as f32, 0.)
            }
        }
    }
    let b = a - BREAKOUT;
    if b > 0. {
        masonry(s, o, b, [15., 9., 8.], 34, 31);
        if b < 2.6 {
            for i in 0..70 {
                let side = (dice(i, 1) - 0.5) * 2.;
                let run = spent(b * 3.4) * (5. + 11. * dice(i, 2));
                let (x, z) = o.from(16. + run, side * (6. + run * 0.7), 0.);
                let y = s.floor(x, z) + 1. + 15. * dice(i, 3) * (-b * 1.3).exp();
                s.clod([x, y, z], 1.6 + b * 2.6, i, 0.04 + b * 0.37, if i % 4 > 0 { CLOD } else { BONE })
            }
        }
        for (k, side) in [-4., 0., 4.].into_iter().enumerate() {
            let (x, z) = o.from(18., side, 0.);
            s.hurl(x, z, 1.5, b, 12, 13., 1.7, 900 + k as i32 * 40)
        }
        for i in 0..40 {
            let (v, lift) = (6. + 13. * dice(i, 4), 4. + 9. * dice(i, 5));
            let y = 6. * dice(i, 6) + lift * b - 10. * b * b;
            if y > -0.3 {
                let (x, z) = o.from(17. + v * b, (dice(i, 7) - 0.5) * (9. + 14. * b), 0.);
                let (q, c) = (b * (6. + 6. * dice(i, 8)) + i as f32).sin_cos();
                let p = [x, s.floor(x, z) + y, z];
                s.shard_of(p, [c, q, 0.4], 0.8 + 1.4 * dice(i, 9), (i % 4) as usize)
            }
        }
    }
    avenue(s, o, a - SLAM)
}
/// Lumps of a wall `middle` metres out, `half` to each side and round `high`, thrown over the forecourt, where they lie
/// until they sink.
fn masonry(s: &mut Storm, o: &Mark, b: f32, [middle, high, half]: [f32; 3], n: i32, seed: i32) {
    const G: f32 = 21.;
    for i in 0..n {
        let j = seed + i * 11;
        let (across, up) = ((dice(j, 1) - 0.5) * 2. * half, high * (0.2 + 1.5 * dice(j, 2)));
        let late = b - 0.09 * (across.powi(2) + (up - high).powi(2)).sqrt() / 9.;
        if late <= 0. {
            continue;
        }
        let (ahead, lift) = (6. + 11. * dice(j, 7), 2.5 + 6. * dice(j, 8));
        let down = (lift + (lift * lift + 2. * G * up).sqrt()) / G;
        let t = late.min(down) + 0.22 * spent((late - down).max(0.) * 6.);
        let aside = across + across.signum() * (3. + 5. * dice(j, 6)) * t;
        let (x, z) = o.from(middle + ahead * t, aside, 0.);
        let flies = late.min(down);
        let sunk = 3. * sat((late - 3.6) / 1.8).powi(2);
        if sunk >= 3. {
            continue;
        }
        let size = 1. + 1.5 * dice(j, 9).powi(2);
        let y = s.floor(x, z) + (up + lift * flies - 0.5 * G * flies * flies).max(size * 0.25) - sunk;
        let u = flies / down;
        let own = [size * 1.25, size * 0.8, size];
        s.rubble(Relic::Block, [x, y, z], own, i as f32 + u, PI * u * (1. + dice(j, 10)), dice(j, 11) * u, 0.);
        if late < down && i % 2 > 0 {
            s.clod([x, y, z], 1.1 + late, j, 0.25 + 0.6 * u, CLOD)
        }
    }
}
/// Two rows of ribs break out along the forecourt, bow over it and fall to pieces.
fn avenue(s: &mut Storm, o: &Mark, b: f32) {
    if b <= 0. || b > 4. {
        return;
    }
    let (sn, cs) = o.yaw.sin_cos();
    for i in 0..16 {
        let (k, side) = ((i >> 1) as f32, if i % 2 > 0 { 1. } else { -1. });
        let t = b - 0.05 - k * 0.07;
        if t <= 0. {
            continue;
        }
        let (x, z) = o.from(24. + k * 3.5 + dice(i, 1), side * (8.6 + 1.2 * dice(i, 2)), 0.);
        let up = spent(t * 11.);
        let bow = 0.5 * (t * 1.6).min(1.).powi(2);
        let curl = [-0.42 + 0.2 * bow, 0.25 + 0.3 * bow, 0.35 + 0.35 * bow, 0.4 + 0.3 * bow];
        let y = s.floor(x, z);
        let inward = [cs * side, 0., -sn * side];
        let root = [x, y - 7. * (1. - up) - 0.4, z];
        s.finger(root, [0., 1., 0.], inward, 1.55 + 0.45 * dice(i, 3), curl, t - 1.7 - 0.06 * k);
        if t < 1.5 {
            s.hurl(x, z, 0.5, t, 4, 9., 1.2, 1200 + i * 30);
            for n in 0..4 {
                let (dx, dz) = turned(n as f32 * 2.4, spent(t * 5.) * (1. + 2. * dice(i, n + 5)));
                let at = [x + dx, s.floor(x + dx, z + dz) + 0.5 + t, z + dz];
                s.clod(at, 1. + 1.8 * t, i * 7 + n, 0.06 + t * 0.6, if n % 2 > 0 { CLOD } else { BONE })
            }
        }
    }
}
/// Seconds after the lair opens: the crystal bursts, the fan snaps shut, its first blade leaves it, his sweep.
const FAN: [f32; 4] = [1.7, 2.35, 4.12, 5.55];
fn crystal(s: &mut Storm, o: &Mark, a: f32) {
    let (x, z) = o.from(-2.9, 0., 0.);
    let ground = s.floor(o.p[0], o.p[2]);
    let mid = [x, ground + 15. + 8.1, z];
    s.thud(x, z, a, 0.9, 0.06);
    s.thud(x, z, a, FAN[0], 0.13);
    s.thud(x, z, a, FAN[1], 0.08);
    s.thud(x, z, a, FAN[3], 0.1);
    let burst = a - FAN[0];
    if burst <= 0. {
        let made = soft(a / 0.9);
        let strain = (a / FAN[0]).powi(2);
        // Splinters of the night wind in from all round and set.
        for i in 0..90 {
            let u = (a * (0.75 + 0.4 * dice(i, 2)) + dice(i, 3)).fract();
            let at = |k: f32| {
                let r = 1.2 + (15. + 11. * dice(i, 4)) * (1. - k).powf(1.6);
                let (dx, dz) = turned(dice(i, 5) * TAU + k * (4. + 3. * strain), r);
                [x + dx, mid[1] + (dice(i, 6) - 0.5) * (26. * (1. - k) + 9.), z + dz]
            };
            let (p, q) = (at(u), at(u + 0.02));
            let long = (0.9 + 2.2 * dice(i, 7).powi(2)) * sat(u * 8.) * sat((1. - u) * 9.);
            s.glass(Stone::Shard, p, less(q, p), i as f32, long * 1.4, long * 0.9, 0.3 + 1.8 * u * u)
        }
        let shiver = 0.05 * strain * (a * 71.).sin();
        for i in 0..9 {
            let f = i as f32;
            let (dx, dz) = turned(f * 2.4, if i == 0 { 0. } else { 1.7 + 0.5 * dice(i, 1) });
            let long = made * if i == 0 { 19.4 } else { 8. + 6. * dice(i, 2) };
            let foot = [x + dx + shiver, mid[1] - long * 0.5 + 2. * (dice(i, 3) - 0.5), z + dz];
            let way = [dx * 0.05, 1., dz * 0.05];
            s.glass(Stone::Crag, foot, way, f * 1.3, long, long * 0.5, 0.25 + 2.4 * strain)
        }
        let through = a - 0.9;
        if through > 0. {
            let w = Wreck { n: 22, speed: 16., size: 1.7, up: 0.5, yaw: Some(o.yaw), heat: 1.8, ..Wreck::default() };
            s.splinters(add(mid, [o.yaw.sin() * 3., 0., o.yaw.cos() * 3.]), through, w, 61)
        }
        return;
    }
    for i in 0..9 {
        let w =
            Wreck { n: 7, speed: 21., size: 4.2 - 0.35 * (i as f32 - 4.).abs(), up: 0.5, heat: 3., ..Wreck::default() };
        s.splinters([x, mid[1] - 7. + 1.75 * i as f32, z], burst, w, i * 131)
    }
    if a < FAN[3] + 3. {
        (0..52).for_each(|i| blade(s, o, i, a, mid))
    }
}
/// Blade `i` of the fan the crystal becomes: flung out, caught, snapped into its place behind him, sent down along his
/// road, and broken at one sweep of his sword.
fn blade(s: &mut Storm, o: &Mark, i: i32, a: f32, from: P3) {
    let [bursts, sets, looses, sweeps] = FAN;
    let (sn, cs) = o.yaw.sin_cos();
    let tier = (i % 2) as f32;
    let side = if i % 4 < 2 { 1. } else { -1. };
    let pair = (i >> 2) as f32;
    let turn = side * (0.1 + (pair + tier * 0.5) / 13. * 2.05);
    let long = 9.5 + 3.5 * tier - 2.6 * pair / 13.;
    let far = 8.5 + 5. * tier + long * 0.3;
    let (out, high) = turn.sin_cos();
    let way = [-cs * out - sn * 0.18, high, sn * out - cs * 0.18];
    let slot = add(from, mul(way, far));
    let order = pair + tier * 0.5;
    let leaves = looses + order * 0.055;
    let f = i as f32;
    if a < leaves {
        let t = a - bursts;
        let flung = spent(t * 6.);
        let snap = sat((a - sets + 0.16 - 0.012 * order) / 0.16).powi(3);
        let wild: P3 =
            std::array::from_fn(|k| from[k] + (slot[k] - from[k]) * (0.75 + 0.6 * dice(i, k as i32 + 2)) * flung);
        let spin = f + 5. * flung;
        let tumbled = [spin.sin(), (spin * 1.3).cos(), (spin * 0.7 + 2.).sin()];
        let set = a - sets;
        let draw = 2.2 * sat((a - looses + 0.45) / 0.45).powi(2);
        let sway = if set > 0. {
            0.25 * (a * 2.4 + order * 0.5).sin() - 1.3 * (-set * 9.).exp() * (set * 30.).sin()
        } else {
            0.
        };
        let p = add(part(wild, slot, snap), mul(way, sway + draw));
        let struck = if set > 0. { 2.4 * (-set * 5.).exp() } else { 0. };
        let heat = 0.45 + 2.2 * (-t * 3.).exp() + struck + 0.5 * draw;
        let long = long * (0.45 + 0.55 * snap);
        return s.glass(Stone::Shard, p, part(tumbled, way, snap), f, long, long * 0.5, heat);
    }
    let (mx, mz) = o.from(24. + order * 2.35, side * (6.6 + 4.6 * tier + 0.8 * dice(i, 1)), 0.);
    let mark = [mx, s.floor(mx, mz), mz];
    let stands = [-cs * side * 0.2 - sn * 0.12, 1., sn * side * 0.2 - cs * 0.12];
    let breaks = a - sweeps - order * 0.02;
    if breaks > 0. {
        for k in 0..2 {
            let p = add(mark, mul(stands, long * (0.2 + 0.35 * k as f32)));
            let w = Wreck { n: 5, speed: 13., size: 3.4, up: 0.6, yaw: Some(o.yaw), heat: 3., ..Wreck::default() };
            s.splinters(p, breaks, w, i * 61 + k * 400)
        }
        return;
    }
    const FLIGHT: f32 = 0.3;
    let t = a - leaves;
    let end = add(mark, mul(stands, long * 0.3));
    let hit = t - FLIGHT;
    if hit < 0. {
        let u = t / FLIGHT;
        let start = add(slot, mul(way, 2.2 * (1. - u)));
        let down = unit(less(end, start));
        let p = part(start, end, u.powf(1.8));
        return s.glass(
            Stone::Shard,
            p,
            part(way, down, sat(u * 4.)),
            f,
            long * (1. + 0.25 * u),
            long * 0.45,
            1. + 2. * u,
        );
    }
    let quiver = 0.1 * (-hit * 7.).exp() * (hit * 75.).sin();
    let strain = sat((a - sweeps + 0.2) / 0.2);
    let way = [-stands[0] + quiver, -1., -stands[2] + quiver];
    s.glass(Stone::Shard, end, way, f, long, long * 0.5, 0.4 + 2.6 * (-hit * 4.).exp() + 2. * strain);
    if hit < 1.2 {
        s.stirred(mx, mz, hit, 1.9, 4, i * 31)
    }
}
/// Metres out at which her stairs begin and end, and how high the door lies.
const STAIRS: [f32; 3] = [15., 28.5, 8.1];
impl Mark {
    /// A place `ahead` and `right` of the palace's middle, on the ground or on the stairs.
    fn stair(&self, s: &Storm, ahead: f32, right: f32) -> P3 {
        let (x, z) = self.from(ahead, right, 0.);
        let up = STAIRS[2] * sat((STAIRS[1] - ahead) / (STAIRS[1] - STAIRS[0]));
        [x, s.floor(x, z) + up, z]
    }
}
/// A flood of blood down the stairs, bats off every spire that become her in the air, roses of crystal along her way.
fn court(s: &mut Storm, o: &Mark, a: f32, chest: Option<P3>) {
    const FORMS: f32 = 2.05;
    const FOOT: f32 = 1.15;
    const OPENS: f32 = 4.95;
    let (fx, fz) = o.from(34., 0., 0.);
    s.thud(o.p[0], o.p[2], a, 0.02, 0.04);
    s.thud(fx, fz, a, OPENS, 0.06);
    if a < 7. {
        flood(s, o, a, FOOT)
    }
    if let Some(body) = chest {
        swarm(s, o, a, body, OPENS);
        s.chips(body, a - FORMS, 22, 11., 1.8, 41);
        s.spray(body, a - FORMS, 30, 13., 0.8, 57, None)
    }
    garden(s, o, a);
    let b = a - OPENS;
    if b <= 0. {
        return;
    }
    let y = s.floor(fx, fz);
    s.crown(fx, fz, b, 3.4, 8., 71, 8.);
    s.spray([fx, y + 13., fz], b, 34, 15., 0.8, 73, None);
    for i in 0..70 {
        let j = 900 + i * 3;
        let u = (b - 0.12 * dice(j, 1)) / (0.9 + 0.5 * dice(j, 2));
        if u > 0. && u < 1. {
            let (dx, dz) = turned(dice(j, 3) * TAU, 18. + 16. * dice(j, 4));
            let to = [fx + dx, y + 12. + 20. * dice(j, 5), fz + dz];
            s.flit([fx, y + 14., fz], to, u, 4., 2.1, j, (1. - u) * 3.)
        }
    }
}
fn flood(s: &mut Storm, o: &Mark, a: f32, foot: f32) {
    // One crest behind the other, torn along its lip, down over the steps and out on the ground.
    for i in 0..14 {
        let f = i as f32;
        let own = a - 0.13 * f;
        let ahead = 13. + 17. * own;
        if own <= 0. || ahead > 40. {
            continue;
        }
        let p = o.stair(s, ahead, (dice(i, 1) - 0.5) * 2.);
        let w = Curtain {
            x: p[0],
            z: p[2],
            yaw: o.yaw,
            rx: 3.2 + 0.16 * (ahead - 13.),
            rz: 1.7,
            high: (4.2 - 0.18 * f) * (0.75 + 0.5 * dice(i, 2)) * sat((40. - ahead) / 9.),
            out: 1.9,
            age: 0.1 + 0.02 * f,
            rise: 0.09,
            hang: 0.5,
            fall: 0.5,
            seed: f * 19.,
        };
        let up = p[1] - s.floor(p[0], p[2]);
        s.torn_above(Wet::Vein, w, 0., up)
    }
    // What it throws up as it leaps from step to step.
    for i in 0..340 {
        let j = i * 7;
        let own = a - 0.9 * dice(j, 1).powf(1.6);
        let v = 13. + 8. * dice(j, 2);
        let ahead = 12.5 + v * own;
        if own <= 0. || own > 2.1 || ahead > 42. {
            continue;
        }
        let [x, y, z] = o.stair(s, ahead, (dice(j, 3) - 0.5) * (7. + 0.4 * v * own));
        let beat = own * (6. + 4. * dice(j, 4)) + i as f32;
        let high = (1.6 + 2.6 * dice(j, 5)) * (-own * 0.7).exp();
        let size = (0.18 + 0.55 * dice(j, 6).powi(3)) * sat(own * 6.) * sat((2.1 - own) * 2.);
        let (dx, dz) = turned(o.yaw, v);
        let way = [dx, 7. * beat.cos() * beat.sin().signum() - 4., dz];
        s.gore([x, y + 0.2 + beat.sin().abs() * high, z], way, size, 0.85)
    }
    for i in 0..6 {
        let ahead = 29. + 2. * i as f32;
        let (x, z) = o.from(ahead, (dice(i, 5) - 0.5) * 4., 0.);
        s.spill(x, z, 3.4, 40 + i, (a - (ahead - 13.) / 17.) / 6.)
    }
    for i in 0..if a < 3.4 { 8 } else { 0 } {
        let p = o.stair(s, 12. + 19.6 * spent(a * 1.6) * dice(i, 7), (dice(i, 8) - 0.5) * 9.);
        s.clod(add(p, [0., 1.4 + a, 0.]), 2.2 + a * 1.4, i, 0.12 + a * 0.26, HAZE)
    }
    let (x, z) = o.from(30., 0., 0.);
    s.crown(x, z, a - foot, 5., 6.5, 13, 6.);
    for i in 0..5 {
        let p = [x, s.floor(x, z) + 0.6, z];
        s.spray(p, a - foot - 0.07 * i as f32, 12, 12., 0.9, 29 + i * 17, None)
    }
}
/// Off the spires, once round, and together where she will be. A few go on circling her until she has landed.
fn swarm(s: &mut Storm, o: &Mark, a: f32, body: P3, lands: f32) {
    for i in 0..220 {
        let j = i * 5 + 3;
        let f = i as f32;
        let stays = i % 10 == 0;
        let spread = 2.4 * dice(j, 2);
        let home = add(body, [spread * (f * 2.4).sin(), 17. * (dice(j, 3) - 0.45), spread * (f * 2.4).cos()]);
        let (r, high, wind) = (15. + 9. * dice(j, 4), 21. + 21. * dice(j, 5), dice(j, 6) * TAU);
        let at = |s: &Storm, k: f32| {
            let w = wind + k * (3.6 + 0.9 * dice(j, 7));
            let (x, z) = o.from(w.sin() * r + 3., w.cos() * r, 0.);
            let u = soft((k - 1.05 - 0.35 * dice(j, 8)) / 0.8);
            let to = if stays {
                let w = k * 3.4 + f;
                let r = 4.5 + 1.8 * f.sin();
                add(body, [w.sin() * r, 6. * (k * 1.3 + f * 0.7).sin(), w.cos() * r])
            } else {
                home
            };
            let y = s.floor(x, z) + high * (0.55 + 0.45 * spent(k * 3.)) + 2. * (k * 5. + f).sin();
            part([x, y, z], to, u)
        };
        let own = a - 0.18 * dice(j, 1);
        let ends = if stays { lands } else { 1.85 + 0.35 * dice(j, 8) };
        let size = (1.9 + 1.1 * dice(j, 9)) * sat(own * 5.) * sat((ends - own) * 7.);
        if own > 0. && size > 0.1 {
            s.bat_along(at, own, size, j)
        }
    }
}
/// Roses on both sides of her way: each opens as she comes by, and they break when her umbrella has opened.
fn garden(s: &mut Storm, o: &Mark, a: f32) {
    const WITHERS: f32 = 5.75;
    for i in 0..8 {
        let side = if i % 2 > 0 { 1. } else { -1. };
        let row = (i >> 1) as f32;
        let (x, z) = o.from(27.5 + 3.6 * row, side * (6.2 + 1.3 * (row % 2.) + 0.5 * row), 0.);
        let own = a - 2.5 - 0.4 * row;
        if own <= 0. {
            continue;
        }
        let y = s.floor(x, z);
        let big = 0.8 + 0.4 * dice(i, 31);
        let b = a - WITHERS - 0.05 * row;
        if b > 0. {
            let w = Storms { n: 5, r: 0.8, high: 2., long: 2.4 * big, speed: 9. };
            s.petals([x, y + 0.6, z], b, w, i * 101);
            continue;
        }
        let (size, open) = (big * spent(own * 5.), soft((own - 0.12) / 0.7));
        for (k, n) in [6, 5].into_iter().enumerate() {
            let inner = k as f32;
            for m in 0..n {
                let turn = m as f32 / n as f32 * TAU + inner * 0.6 + i as f32;
                let (dx, dz) = turned(turn, (0.55 - 0.25 * inner) * size);
                let w = Petal {
                    yaw: turn + PI,
                    open: -0.15 + open * (1.15 - 0.5 * inner),
                    long: (3.1 - 0.7 * inner) * size,
                    wide: (2.7 - 0.6 * inner) * size,
                    heat: 0.5 + 0.4 * (1. - open),
                    ..Petal::default()
                };
                s.petal([x + dx, y - 0.1, z + dz], w)
            }
        }
        s.spray([x, y + 0.4, z], own, 7, 7., 0.45, i * 37, None)
    }
}
/// The turf over her is flung open in five flaps, lies about her while she rises, and sinks back.
fn hatch(s: &mut Storm, o: &Mark, a: f32) {
    let (x, z) = o.from(26., 0., 0.);
    s.thud(x, z, a, 0.06, 0.1);
    s.thud(x, z, a, 0.8, 0.07);
    for k in 0..5 {
        let turn = o.yaw + k as f32 * TAU / 5. + TAU / 10.;
        for i in 0..5 {
            let j = 700 + k * 20 + i;
            let off = (i as f32 - 2.) * 0.21;
            let (dx, dz) = turned(turn + off, 6.6 + 1.5 * dice(j, 1));
            let size = 3.2 + 1.4 * dice(j, 2);
            s.crust_cold(x + dx, z + dz, TAU * 0.25 - turn - off, a - 0.06 - 0.02 * (off.abs() * 5.), size, j, 4.6)
        }
    }
    let y = s.floor(x, z);
    if a > 0.25 && a < 2.6 {
        // Earth she still carries falls off her as she rises.
        let high = 13. * sat((a - 0.2) / 1.6);
        for i in 0..40 {
            let u = (a * (1.1 + 0.6 * dice(i, 1)) + dice(i, 2)).fract();
            let (dx, dz) = turned(i as f32 * 2.4, 1.8 + 1.4 * u + dice(i, 3));
            let p = [x + dx, y + high * dice(i, 4) * (1. - u * u), z + dz];
            s.clod(p, 1. + 1.3 * u, i, 0.15 + 0.7 * u, CLOD)
        }
    }
    if a > 0.2 && a < 5.6 {
        // Slime hangs from the rim in strings and drips.
        for i in 0..40 {
            let u = (a * (0.7 + 0.4 * dice(i, 1)) + dice(i, 2)).fract();
            let (dx, dz) = turned(dice(i, 3) * TAU, 4.5 + 3.5 * dice(i, 4));
            let p = [x + dx, y + 3.4 + 1.5 * dice(i, 5) - 6. * u * u, z + dz];
            if p[1] > y {
                s.drop(Wet::Gore, p, [0., -12. * u, 0.], 0.14 + 0.24 * dice(i, 6).powi(2), 0.9 - 0.5 * u)
            }
        }
    }
    let shut = a - 6.5;
    if shut > 0. {
        s.dust_wall(x, z, 4., 5., shut, 26, 1.5, 811)
    }
}
/// A fist through the door, the frame goes, and he bursts out in the melt.
fn furnace(s: &mut Storm, o: &Mark, a: f32) {
    const FIST: f32 = 0.5;
    const FRAME: f32 = 1.12;
    const BURST: f32 = 1.72;
    let (x, z) = o.from(19., 0., 0.);
    let y = s.floor(x, z);
    let door = [x, y + 9., z];
    s.thud(x, z, a, FIST, 0.08);
    s.thud(x, z, a, FRAME, 0.06);
    s.thud(x, z, a, BURST, 0.13);
    let ahead = |n: i32, speed: f32, up: f32| Shower { n, speed, size: 0.4, hot: 0.75, yaw: Some(o.yaw), up };
    s.sparkle(door, a - FIST, ahead(34, 26., 0.5), 11);
    let (fx, fz) = o.from(19., -5.5, 0.);
    s.sparkle([fx, y + 11., fz], a - FRAME, Shower { yaw: None, ..ahead(26, 19., 0.8) }, 57);
    s.steam(door, a - FRAME, 16, 6., 1.6, 3);
    if a < BURST {
        // Breath and sparks out of the cracks, harder with every blow.
        for i in 0..18 {
            let u = (a * 1.9 + dice(i, 1)).fract();
            let (px, pz) = o.from(19. + u * 6., (dice(i, 2) - 0.5) * (6. + u * 4.), 0.);
            let p = [px, s.floor(px, pz) + 5.8 + u * 5., pz];
            s.clod(p, 1. + u * 1.8, i, 0.25 + u * 0.7, CLOD)
        }
        return;
    }
    let b = a - BURST;
    masonry(s, o, b, [17.5, 11., 6.6], 26, 53);
    s.sparkle(door, b, ahead(60, 34., 0.9), 101);
    s.steam(door, b, 34, 12., 2.2, 9);
    for i in 0..3 {
        let f = i as f32;
        let (px, pz) = o.from(21. + f * 4.5, 0., 0.);
        let w = Curtain { x: px, z: pz, rx: 3., rz: 3., high: 9. - f * 2., out: 2.2, ..Curtain::default() };
        s.blaze(w, b - f * 0.07, 60 + i * 9);
        if b > f * 0.07 && b < 5. {
            s.sear(px, pz, 4.4, 1., (-(b - f * 0.07) * 0.8).exp(), 1.)
        }
    }
    let (hx, hz) = o.from(24., 0., 0.);
    s.hurl(hx, hz, 2., b, 18, 18., 1.8, 77);
    for i in 0..40 {
        // Melt that came out with him.
        let j = 300 + i * 7;
        let (v, lift) = (7. + 15. * dice(j, 1), 5. + 11. * dice(j, 2));
        let turn = (dice(j, 3) - 0.5) * 1.5;
        let (px, pz) = o.from(19. + v * b, v * b * turn, 0.);
        let up = 7. + lift * b - 11. * b * b;
        if up > 0. {
            let (dx, dz) = turned(o.yaw - turn, v);
            let p = [px, s.floor(px, pz) + up, pz];
            s.gob(p, [dx, lift - 22. * b, dz], 0.25 + 0.6 * dice(j, 4).powi(2), 1. - b * 0.4)
        }
    }
    circling(s, o, a, b);
    if b < 0.3 {
        s.glow(door, 7., HOT, 0.5 * (1. - b / 0.3))
    }
}
/// His plates go round the place where he hangs in the air, and come home.
fn circling(s: &mut Storm, o: &Mark, a: f32, b: f32) {
    const HOME: f32 = 3.42;
    if a > HOME {
        return;
    }
    let u = sat(b / 0.65);
    let (x, z) = o.from(10. + 15.5 * u, 0., 0.);
    let mid = [x, s.floor(x, z) + 8. + 13.5 * (1. - (1. - u).powi(2)), z];
    let home = sat((a - HOME + 0.35) / 0.35).powf(2.2);
    for i in 0..34 {
        let f = i as f32;
        let turn = f * 0.618 * TAU + b * (3.4 + 1.2 * dice(i, 1));
        let r = (1.6 + (5. + 6. * dice(i, 3)) * spent(b * 7.)) * (1. - home * 0.85);
        let (dx, dz) = turned(turn, r);
        let p = add(mid, [dx, (dice(i, 2) - 0.5) * 13. * (1. - home * 0.5) + 0.4 * (a * 5. + f).sin(), dz]);
        let size = (1.3 + 1.2 * dice(i, 6)) * sat(b * 8.);
        let [ax, ay, az] = spun([size; 3], turn, 1.35, (-b * 3.).exp() * 9. + f);
        let heat = 0.3 + 0.5 * (-b).exp() + 0.3 * home;
        s.iron(Iron::Plate, super::super::ink::place(p, ax, ay, az, [heat, 0., 0., 0.]));
        if i % 2 > 0 {
            let (wx, wz) = turned(turn - 0.45, r);
            s.streak(add(mid, [wx, p[1] - mid[1], wz]), p, 0.5, mul(HOT, 0.45))
        }
    }
}
