//! What the second form carries through his moves: claws of light over his own arms, himself as a star, the one sword,
//! the field in his hands, and the sun between his wings.
use super::emperor::gather;
use super::*;

pub fn moves(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    match b.st.act {
        Some(Feat::Attack) => mauling(s, b, 0),
        Some(Feat::AttackL) => mauling(s, b, 1),
        Some(Feat::Dive) => dive(s, b, felt),
        Some(Feat::Verdict) => verdict(s, b, felt),
        Some(Feat::Invert) => invert(s, b, felt),
        Some(Feat::End) => finish(s, b, felt),
        Some(Feat::Born) => born(s, b),
        _ => {}
    }
}
/// The beats of the claw: raised, down, gone.
const RAISED: f32 = 0.58;
const LANDS: f32 = 0.72;
const OUT: f32 = 1.16;
/// Draws it as it stood at `t`. Returns its wrist.
fn claw(s: &mut Storm, b: &Wearer, t: f32, side: f32, power: f32) -> P3 {
    let down = way(t, RAISED, LANDS);
    // Back over his shoulder, then down into the ground.
    let a = 1.5 + 0.5 * way(t, 0.2, RAISED) - 2.12 * down.powf(1.7);
    // From outside his shoulder in across his front.
    let (dx, dz) = (b.st.yaw - side * (0.42 - 0.62 * down)).sin_cos();
    let size = 9.6 * (0.35 + 0.65 * out3(way(t, 0.12, RAISED) * 1.4));
    let far = 8.6 * (0.62 + 0.38 * down) - 2.6 * way(t, LANDS + 0.06, OUT);
    let g = s.floor(b.p[0], b.p[2]);
    let reach = a.cos() * far;
    let p = [b.p[0] + dx * reach, g + 4.4 * (1. - down) + 1.7 + a.sin() * far, b.p[2] + dz * reach];
    // The fingers hook forward and into the ground.
    let (h, c) = (a - 0.35 * down).sin_cos();
    let fwd = [dx * c, h, dz * c];
    s.mirror(Relic::Claw, p, fwd, [-dx * h, c, -dz * h], size, power, side);
    add(p, mul(fwd, -size * 0.42))
}
fn mauling(s: &mut Storm, b: &Wearer, hand: usize) {
    let t = b.t;
    if t > OUT {
        return;
    }
    let side = if hand == 0 { 1. } else { -1. };
    let h = b.on(HANDS[hand]);
    let born = way(t, 0.12, 0.45);
    let hit = if t > LANDS { (-(t - LANDS) * 9.).exp() } else { 0. };
    let lit = 1. - way(t, LANDS + 0.12, OUT);
    let wrist = claw(s, b, t, side, (0.85 * born + 0.8 * hit) * lit);
    if t > RAISED && t < LANDS + 0.08 {
        // Where it has just been.
        for i in 1..6 {
            let f = i as f32;
            claw(s, b, t.min(LANDS) - f * 0.016, side, 0.5 - 0.085 * f);
        }
    }
    s.glow(h, 2.4 + 2. * born, BLUE, 1.1 * born * lit);
    for i in 0..4 {
        s.arc(h, wrist, 9 + i * 7, 0.9, born * lit, if i % 2 == 1 { PALE } else { VOLT }, 1.)
    }
}
fn dive(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let t = b.t;
    let w = &b.rules.starfall;
    if t < w.leave {
        let foot = [b.p[0], s.floor(b.p[0], b.p[2]) + 1., b.p[2]];
        return gather(s, foot, 7., way(t, 0.05, 0.45), 22, 1.);
    }
    let p = b.on("heart");
    if t < 0.9 {
        s.beam(add(p, [0., -14., 0.]), p, 2.6, STARLIGHT, 3., 0.2)
    }
    if t > 0.9 && t < w.strike {
        // On the ground where he will come down its light grows, and what is loose on it begins to shake.
        let P(x, z) = b.st.aim;
        let u = way(t, 0.9, w.strike);
        let y = s.floor(x, z);
        s.glow([x, y + 0.4, z], 3. + 6. * u, SOLAR, 0.5 * u * u);
        s.lay(Sheet::Glass, x, z, 1.5 + 7. * u, 0.25 + 0.5 * u * u, [0.85 * way(t, 0.9, 1.3), 1., 0.]);
        for i in 0..26 {
            let f = i as f32;
            let far = 10. * dice(i, 1).sqrt();
            let (gx, gz) = (x + (f * 2.4).cos() * far, z + (f * 2.4).sin() * far);
            let hop = u * (0.5 + 1.6 * dice(i, 2)) * (s.time * (9. + 5. * dice(i, 3)) + f).sin().abs();
            let big = 0.14 + 0.22 * dice(i, 4);
            s.from(gx, gz, i);
            s.rubble(Relic::Rock, [gx, s.floor(gx, gz) + hop, gz], [big; 3], f, hop * 2., f, 0.)
        }
        felt.shake([x, y, z], 0.02 * u * u)
    }
    if t < 2. || t > w.strike {
        return;
    }
    // The star, and he in the middle of it.
    s.sun = Sun { p: add(p, [0., -0.4, 0.]), r: 3.6, heat: 1., gone: 0.32, ..Sun::default() };
    s.glow(p, 7., SOLAR, 1.1);
    for i in 0..9 {
        let (wx, wz) = ((dice(i, 2) - 0.5) * 0.35, (dice(i, 3) - 0.5) * 0.35);
        let ink = if i % 3 > 0 { SOLAR } else { STARLIGHT };
        s.jet(add(p, [wx * 5., 1., wz * 5.]), [wx, 1., wz], 15. + 9. * dice(i, 4), 3.4, ink, i, 0.2)
    }
}
/// A hair of light behind something that flies: `at` tells where it was, 0 now to 1 at the end of the hair.
fn wake(s: &mut Storm, at: impl Fn(f32) -> P3, wide: f32, ink: Hue, power: f32) {
    if power < 0.03 {
        return;
    }
    for i in 0..=10 {
        let d = i as f32 / 10.;
        let p = at(d);
        let run = less(at(d + 0.05), p);
        let side = cross(run, less(s.eye, p));
        let k = wide * (1. - d) / dot(side, side).sqrt().max(1e-4);
        s.point(i == 0, p, mul(side, k), ink, power * (1. - d).powi(2))
    }
}
fn verdict(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let t = b.t;
    let w = &b.rules.verdict;
    let h = part(b.on("hand0"), b.on("hand1"), 0.5);
    if t < 1.9 {
        // The four wings give up their light, feather by feather.
        let fed = way(t, 0.35, 1.5);
        for (k, name) in TIPS.iter().enumerate() {
            let p = b.on(name);
            s.crawl(p, 1.1, k as i32 * 31, 2, 0.8 * (1. - fed), STARLIGHT);
            for i in 0..9 {
                let j = i + k as i32 * 9;
                let v = (s.time * 0.95 + i as f32 / 9. + k as f32 * 0.13) % 1.;
                // Slow off the wing, fast into the hilt.
                let u = v * v * (1.6 - 0.6 * v);
                let bow = [dice(j, 51) - 0.5, 0.9 + dice(j, 52), dice(j, 53) - 0.5];
                let at = |u: f32| add(part(p, h, u), mul(bow, 2.6 * (std::f32::consts::PI * u.clamp(0., 1.)).sin()));
                let here = fed * (v * 8.).min(1.);
                let size = 1.05 * here * (1. - 0.55 * u);
                let next = at(u + 0.02);
                s.put(Relic::Feather, at(u), less(next, at(u - 0.02)), v * 9. + j as f32, size, size, 1.2 + 1.6 * u);
                wake(s, |d| at((u - 0.2 * d).max(0.)), 0.07, STARLIGHT, 0.9 * here)
            }
        }
    }
    let broken = way(t, 2.85, 3.15);
    if t < w.drawn || broken >= 1. {
        return;
    }
    let long = w.blade * way(t, w.drawn, 1.45).powf(0.6);
    let (fx, fz) = b.way();
    let high = h[1] - s.floor(b.p[0], b.p[2]);
    // Radians up from straight ahead: back over his head, then down until the point is in the ground.
    let back = 1.62 + 0.42 * way(t, 1.5, 1.98);
    let low = -((high - 0.4) / w.blade).min(0.9).asin();
    let (sn, cs) = (back + (low - back) * way(t, 1.99, w.falls).powf(1.7)).sin_cos();
    let dir = [fx * cs, sn, fz * cs];
    let tip = |d: f32| add(h, mul(dir, d));
    let heat = 0.55 + 1.3 * (1. - way(t, 1.3, 1.7)) + 1.2 * way(t, 1.9, 2.1) * (1. - way(t, 2.3, 2.7));
    let spin = b.st.yaw + std::f32::consts::FRAC_PI_2;
    s.put(Relic::Sword, tip(long * 0.42), mul(dir, -1.), spin, long, 0.6 * long * (1. - broken), heat);
    if t < 1.5 {
        s.crawl(tip(long), 1.8, 7, 3, 1., STARLIGHT);
        s.arc(h, tip(long), 5, 1.6, 0.9, STARLIGHT, 1.)
    }
    for (i, d) in [0.96, 0.86, 0.76, 0.66, 0.56].into_iter().enumerate() {
        trail(s, b, PALM + 2 + i, tip(long * d), 3.4 * d, if t > 1.99 && t < 2.2 { 1. } else { 0. }, 0.13)
    }
    for i in 0..if broken > 0. { 44 } else { 0 } {
        // It goes out in motes that rise off it.
        let o = [(dice(i, 43) - 0.5) * 3., broken * (1. + 5. * dice(i, 42)), (dice(i, 44) - 0.5) * 3.];
        s.glow(add(tip(long * dice(i, 41)), o), 0.5 + 0.7 * dice(i, 45), STARLIGHT, 1.7 * (1. - broken))
    }
    if t < 2. {
        felt.shake(b.p, 0.025 * way(t, 1.2, 1.95))
    }
}
fn invert(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let t = b.t;
    let w = &b.rules.invert;
    let u = way(t, 0.2, 2.4);
    let gone = way(t, w.down, w.down + 0.3);
    for (k, name) in HANDS.iter().enumerate() {
        let p = b.on(name);
        s.glow(p, 1.3 + 0.9 * u, BLUE, (0.5 + 0.7 * u) * (1. - gone));
        trail(s, b, PALM + k, p, 2., if t > 2.5 && t < 2.85 { 1. } else { 0. }, 0.12)
    }
    if t > w.lift && t < w.down {
        felt.shake(b.p, 0.02 * u)
    }
}
/// The stars on their way into the sun: long threads from all over the sky, more and faster.
fn drawn_in(s: &mut Storm, p: P3, u: f32) {
    if u <= 0. {
        return;
    }
    for i in 0..46 {
        let v = (s.time * (0.35 + 0.75 * u) + dice(i, 1)) % 1.;
        let far = 3. + 25. * (1. - v).powf(1.4);
        let (d, c) = (i as f32 * 2.4 + v * 1.7).sin_cos();
        let (up, flat) = (1.5 * dice(i, 2) - 0.35).sin_cos();
        let at = |r: f32| add(p, [c * flat * r, up * r * 0.8, d * flat * r]);
        s.glint(at(far), 0.7 + 0.8 * dice(i, 3), STARLIGHT, 1.3 * v * u);
        // It falls in along a curve and draws a hair of light behind it.
        let way = |d: f32| {
            let r = far + (1.5 + 6. * v) * d;
            let (d, c) = (i as f32 * 2.4 + v * 1.7 - 0.05 * (r - far)).sin_cos();
            add(p, [c * flat * r, up * r * 0.8, d * flat * r])
        };
        wake(s, way, 0.05 + 0.06 * dice(i, 4), STARLIGHT, v * u)
    }
}
fn finish(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let t = b.t;
    let w = &b.rules.end;
    let heart = b.on("heart");
    if t < w.night {
        gather(s, heart, 9., way(t, 0.1, w.night), 30, 1.2)
    }
    if t < 1.6 || t > w.burst {
        return;
    }
    // Slowly in his hand, hard on the ground, hardest before the last blow.
    let turn = 0.7 * t + 9. * way(t, w.cast, w.land) + 26. * way(t, w.land, w.burst).powf(1.35);
    if t > w.cast {
        let from = s.memory.held.get(&b.st.id).copied().unwrap_or(heart);
        return borne(s, b, from, turn, felt);
    }
    let u = way(t, 1.6, 4.3);
    let h = b.on("hand0");
    // It only ever grows, a jump with every gulp of stars.
    let gulp = (t * (5. + 3. * u)).sin().max(0.).powi(3);
    let r = 0.4 + (w.sun - 0.4) * u.powf(0.85) + 0.22 * gulp * u * (1. - u);
    let p = add(h, [0., r + 0.5, 0.]);
    s.memory.held.insert(b.st.id, p);
    s.sun = Sun { p, r, heat: 1. + 0.2 * u + 0.2 * gulp, gone: 0., yaw: b.st.yaw, turn, whirl: 0.25 * u };
    s.glow(p, 2.5 * r + 1., SOLAR, 0.3 + 0.2 * u);
    drawn_in(s, p, way(t, 1.6, 2.6) * (1. - way(t, 4.2, 4.5)));
    s.glow(h, 1.6 + u, SOLAR, 0.6 + 0.6 * u);
    for (k, name) in TIPS.iter().enumerate() {
        let q = b.on(name);
        s.glow(q, 1.2 + u, SOLAR, 0.3 + 0.5 * u);
        if u > 0.1 {
            s.arc(q, part(p, q, 0.25), 11 * k as i32, 0.5, 0.3 * u, PALE, 1.)
        }
    }
    felt.shake(b.p, 0.025 * way(t, w.press, w.cast))
}
/// Under his palm: down from over his head, over the ground, and into it.
fn borne(s: &mut Storm, b: &Wearer, from: P3, turn: f32, felt: &mut Felt) {
    let t = b.t;
    let w = &b.rules.end;
    let q = b.out(b.p, w.arm, b.st.yaw);
    let (x, z) = (q[0], q[2]);
    let u = way(t, w.land, w.burst);
    let last = way(t, w.burst - 0.08, w.burst);
    let low = [x, s.floor(x, z) + w.sun * (0.9 - 0.3 * u - 0.35 * last), z];
    let p = part(from, low, way(t, w.cast, w.land).powf(1.4));
    let r = w.sun * (1. + 0.1 * u);
    let whirl = 0.25 + 0.75 * way(t, w.cast, w.land + 0.2);
    s.sun = Sun { p, r, heat: 1.15 + 0.35 * u, gone: 0., yaw: b.st.yaw, turn, whirl };
    s.glow(p, r * 2.7, SOLAR, 0.35 + 0.3 * u);
    let h = b.on("hand0");
    s.glow(h, 2.3, STARLIGHT, 0.9);
    for k in 0..4 {
        s.arc(h, part(p, h, 0.3 + 0.1 * k as f32), 7 + k * 5, 1.1, 0.9, PALE, 1.)
    }
    if t >= w.land {
        grind(s, b, x, z, u);
        felt.shake(b.p, 0.03 + 0.04 * u)
    }
}
/// What the sun tears out of the ground and flings back past him and to both sides.
fn grind(s: &mut Storm, b: &Wearer, x: f32, z: f32, u: f32) {
    let (dx, dz) = b.way();
    let g = s.floor(x, z);
    s.scorch(x, z, 3.6, 0., 1., 0.9, 1.);
    for i in 0..64 {
        let v = (s.time * (1.1 + 0.7 * dice(i, 1)) + dice(i, 2)) % 1.;
        let a = v * 0.95;
        let side = dice(i, 3) * 2. - 1.;
        let across = side * (3.1 + 13. * a);
        let back = 1. + (5. + 11. * dice(i, 4)) * a;
        let up = 0.4 + (7. + 12. * dice(i, 5)) * a - 14. * a * a;
        if up < 0. {
            continue;
        }
        let p = [x + dz * across - dx * back, g + up, z - dx * across - dz * back];
        if i % 2 == 1 {
            s.glow(p, 0.5 + 0.8 * dice(i, 6), SOLAR, 2. * (1. - v))
        } else {
            let big = 0.3 + 0.8 * dice(i, 7).powi(2);
            s.from(x, z, i);
            s.rubble(Relic::Rock, p, [big, big * 0.7, big], i as f32 + a * 9., a * 7., i as f32, 1. - v)
        }
    }
    for i in 0..10 {
        let side = if i % 2 == 1 { 1. } else { -1. };
        let p = [x + dz * side * 3.3, g, z - dx * side * 3.3];
        let lean = 0.5 + 0.7 * dice(i, 8);
        let flick = (s.time * 3.1 + dice(i, 9)) % 1.;
        let d = [dz * side - dx * lean, 0.55 + 0.4 * dice(i, 10), -dx * side - dz * lean];
        s.jet(p, d, (6. + 6. * u) * (0.6 + 0.4 * flick), 2.4, SOLAR, i, 0.15 + 0.5 * flick);
        let q = add(p, [-dx * 4. * flick, 1. + 3. * flick, -dz * 4. * flick]);
        s.dust(q, 3. + 4. * flick, i, 0.1 + 0.8 * flick)
    }
}
fn born(s: &mut Storm, b: &Wearer) {
    let t = b.t;
    for (k, name) in TIPS.iter().enumerate() {
        let p = b.on(name);
        trail(s, b, k, p, 2.6, if t > 0.78 && t < 1.5 { 1. } else { 0. }, 0.22);
        s.glow(p, 2.6, STARLIGHT, 1.2 * (1. - way(t, 0.9, 1.8)))
    }
    let size = 5. + 12. * out3(way(t, 0.6, 0.92));
    s.glow(b.on("heart"), size, STARLIGHT, 1.4 * (1. - way(t, 0.92, 1.5)))
}
