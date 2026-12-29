//! The runaway god sheds his plates and draws them back.
use super::*;

const PLATES: i32 = 34;
/// Plate `i` when it is `out` 0..1 of its way from him, swept `round` radians about him.
fn plate_at(s: &Storm, o: &Mark, i: i32, out: f32, round: f32) -> (P3, f32) {
    let turn = (i as f32 * 0.618 + 0.13 * dice(o.seed + i, 1)).fract() * TAU + round;
    let high = 2.2 + 10. * dice(i, 2);
    let (dx, dz) = turned(turn, 1.6 + (armor::R * (0.62 + 0.42 * dice(i, 3)) - 1.6) * out);
    let (x, z) = (o.p[0] + dx, o.p[2] + dz);
    let hang = 1.5 + 5.5 * dice(i, 4);
    ([x, s.floor(x, z) + high + (hang - high) * out, z], turn)
}
pub fn blowoff(s: &mut Storm, o: &Mark, now: f32) {
    let gap = o.path[0];
    let a = o.cut.unwrap_or(now);
    let [x, y, z] = o.p;
    s.steam([x, y + 6., z], now, 34, armor::R, 1.7, o.seed);
    s.dust_wall([x, z], [3., armor::R - 2.], now, 26, 1.2, o.seed);
    s.sparkle([x, y + 7., z], now, Shower { up: 0.6, ..shower(30, 24.) }, o.seed);
    let cut = o.cut.map(|t| now - t);
    if now > gap && cut.is_none() {
        return;
    }
    let back = gap - armor::RECALL;
    let home = if cut.is_some() { 0. } else { sat((a - back) / armor::RECALL).powf(2.2) };
    let out = spent(a.min(back) * 11.) * (1. - home);
    // It tumbles out, steadies, and turns its edge to him before it comes.
    let loose = (-a * 5.).exp();
    let heat = 0.25 + 0.4 * sat(a * 2.6) + 0.2 * home;
    for i in 0..PLATES {
        let (mut p, turn) = plate_at(s, o, i, out, 0.5 * spent(a * 3.) + 0.9 * home);
        let f = i as f32;
        let mut size = 1.5 + 1.3 * dice(i, 6);
        let mut hot = heat;
        if let Some(c) = cut {
            p[1] = (p[1] - 11. * c * c).max(s.floor(p[0], p[2]) + 0.2);
            size *= 1. - sat((c - 1.2) / 0.6);
            hot *= (-c * 1.5).exp()
        } else {
            p[1] += 0.15 * (a * 9. + f).sin()
        }
        if size >= 0.05 {
            let pitch = 1.35 * sat((a - 0.2) * 4.) + loose * 8.;
            let [ax, ay, az] = spun([size; 3], turn + loose * 9. * dice(i, 5), pitch, loose * 7. + f);
            s.iron(Iron::Plate, ink::place(p, ax, ay, az, [hot, 0., 0., 0.]))
        }
        if home > 0. {
            // Fire behind a plate on its way home.
            let (was, _) = plate_at(s, o, i, (out + 0.32).min(1.), 0.35);
            s.streak(was, p, 0.7, mul(HOT, 0.55))
        }
    }
}
/// The wing is on again: sparks where it was welded.
pub fn rearmed(s: &mut Storm, o: &Mark, a: f32) {
    s.sparkle(o.p, a, Shower { size: 0.45, ..shower(44, 25.) }, o.seed);
    s.steam(o.p, a, 14, 4., 1.2, o.seed);
    if a < 0.2 {
        s.glow(o.p, 3.4, HOT, 0.6 * (1. - a / 0.2))
    }
}
/// He roars: the ground cracks away from him in three beats.
pub fn uproar(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    for k in 0..3 {
        let f = k as f32;
        let b = a - f * 0.2;
        s.dust_wall([x, z], [3. + f * 1.6, 7.], b, 26, 1.5, o.seed + k * 90);
        s.plates([x, z], 4. + f * 2.4, b, 12 + k * 4, 2. - f * 0.35, o.seed + k * 60);
        s.sparkle([x, y + 9., z], b, shower(18, 22.), o.seed + k * 40)
    }
}
/// They strike him from all sides at once.
pub fn homing(s: &mut Storm, o: &Mark, a: f32) {
    let [x, y, z] = o.p;
    for i in 0..9 {
        let turn = i as f32 / 9. * TAU;
        let (dx, dz) = turned(turn, 1.8);
        let p = [x + dx, y + 2.5 + 9. * dice(o.seed + i, 1), z + dz];
        let w = Shower { yaw: Some(turn), up: 0.7, ..shower(7, 18.) };
        s.sparkle(p, a - 0.012 * i as f32, w, o.seed + i * 90)
    }
    s.dust_wall([x, z], [3., 5.], a, 18, 1.1, o.seed);
    s.steam([x, y + 5., z], a, 14, 4., 1.1, o.seed)
}
/// Blue flames at the root of the steel wing, molten drops off the bone, a thin trail behind each eye.
pub fn breathe(s: &mut Storm, b: &Body) {
    if b.of.act == Stunt::Death {
        return;
    }
    let ground = s.floor(b.p[0], b.p[2]);
    let up = |p: P3| [p[0], p[1] + ground, p[2]];
    let (sn, cs) = b.yaw.sin_cos();
    if let (Some(root), Some(chest)) = (b.on("WRh").map(up), b.on("Chest").map(up)) {
        let power = if b.of.act == Stunt::Ram && pass_at(b.t).is_some() { 1.7 } else { 0.2 };
        let d = unit([-sn, -0.15, -cs]);
        for i in 0..if power > 0.5 { 7 } else { 2 } {
            let f = i as f32;
            let v = 0.5 * dice(i, (s.time * 24.) as i32) + 0.75;
            let p = add(root, [(chest[0] - root[0]) * 0.15 * f, -0.25 * f, (chest[2] - root[2]) * 0.15 * f]);
            s.jet(p, d, [(4.4 * power + 0.6) * v, 0.7 + power * 1.3], FLAME, i * 13, 0.3)
        }
    }
    for (i, name) in ["HandL", "WLb", "ForeL", "WLc"].into_iter().enumerate() {
        let Some([x, y, z]) = b.on(name).map(up) else { continue };
        let every = 1.7 / (1. + 0.67 * b.of.count as f32);
        let clock = s.time + i as f32 * 0.43;
        let u = clock.rem_euclid(every) / 0.8;
        let j = (clock / every) as i32 % 997 * 7 + i as i32;
        let y = y - 9. * u * u;
        if u < 1. && y > s.floor(x, z) {
            let p = [x + dice(j, 1) - 0.5, y, z + dice(j, 2) - 0.5];
            s.gob(p, [0., -14. * u, 0.], 0.2 + 0.16 * dice(j, 3), 0.8)
        }
    }
    // The eyes in the frame of the head, metres of the model; the trail is there only while the head moves.
    for (side, tint) in [(0.18, COLD), (-0.35, HOT)] {
        let eye = |t: f32| {
            let p = b.at("Head", t).map(up)?;
            Some(add(p, [sn * 0.85 + cs * side, 0.35, cs * 0.85 - sn * side]))
        };
        let path: Vec<P3> = (0..5).filter_map(|i| eye(b.t - i as f32 * 0.035)).collect();
        for (k, w) in path.windows(2).enumerate() {
            let d = less(w[0], w[1]);
            let far = dot(d, d);
            if far > 0.01 && far < 9. {
                s.streak(w[1], w[0], 0.2 * (1. - k as f32 / 5.), tint)
            }
        }
    }
}
