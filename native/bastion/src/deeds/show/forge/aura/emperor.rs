//! The light on the emperor's body: his heart, what he gathers before a move, the beams he holds, the trails of his wings
//! and fists. What a move does to the field is drawn by its omens.
use super::*;
const WHITE: Hue = [1.5, 1.75, 2.1];
const RIM: Hue = [1.1, 1.5, 2.2];

/// Light and dust drawn to `p` from `r` metres round it.
pub fn gather(s: &mut Storm, p: P3, r: f32, u: f32, n: i32, size: f32) {
    if u <= 0. {
        return;
    }
    let g = s.floor(p[0], p[2]) + 0.15;
    for i in 0..n {
        let v = (s.time * (0.7 + 1.5 * u) + dice(i, 1)) % 1.;
        let (d, c) = (i as f32 * 2.4 + v * 2.2).sin_cos();
        let far = (1. - v).powf(1.5) * r * (0.55 + 0.45 * dice(i, 2));
        let y = (p[1] + (dice(i, 3) - 0.45) * far * 1.1).max(g);
        s.glow([p[0] + c * far, y, p[2] + d * far], (0.3 + 0.35 * v) * size, BLUE, 1.6 * v * u)
    }
    s.glow(p, (1.3 + 2.1 * u * u) * size, BLUE, 0.35 + 0.9 * u * u);
    s.crawl(p, (0.6 + 0.8 * u) * size, 5, (3. + 7. * u).round() as i32, 0.3 + 0.7 * u, VOLT)
}
/// A held shaft: its glow, its white core, and the light it throws at both ends.
fn shaft(s: &mut Storm, from: P3, to: P3, w: f32, power: f32) {
    let beat = 1. + 0.1 * (s.time * 62.).sin();
    let u = 0.05 + 0.9 * (1. - power);
    s.beam(from, to, w * beat, BLUE, 3., u);
    s.beam(from, to, w * 0.46, WHITE, 7., u);
    s.beam(from, to, w * 0.7 * beat, BLUE, 11., (u + 0.4).min(0.98));
    s.glow(from, w * 1.5 * beat, BLUE, 1.2 * power);
    s.glow(to, w * 1.7 * beat, BLUE, 1.2 * power)
}
/// A circle of light that stands across the way `yaw`, in `cuts` pieces.
#[allow(clippy::too_many_arguments)]
fn hoop(s: &mut Storm, at: P3, yaw: f32, r: f32, w: f32, ink: Hue, on: f32, turn: f32, cuts: i32) {
    if on <= 0.02 || r < 0.05 {
        return;
    }
    let (rz, rx) = yaw.sin_cos();
    let span = TAU / cuts as f32;
    let n = (36. / cuts as f32).ceil() as i32;
    for c in 0..cuts {
        for i in 0..=n {
            let a = turn + c as f32 * span + 0.78 * span * i as f32 / n as f32;
            let (d, h) = a.sin_cos();
            let out = [-rx * d, h, rz * d];
            s.point(i == 0, add(at, mul(out, r)), mul(out, w), ink, on)
        }
    }
}
/// His passive, always to be seen: blows stored round the heart, or the overload that crawls over him.
fn heart(s: &mut Storm, b: &Wearer) {
    let p = b.on("heart");
    s.glow(p, 1.5, BLUE, 0.5 + 0.14 * (s.time * 2.1).sin());
    if b.m.role == Role::Emperor {
        for k in 0..b.st.charge as i32 {
            let turn = s.time * 3.2 + k as f32 * 2.1;
            let q = add(p, [turn.cos() * 1.3, 0.5 * (turn * 1.7).sin(), turn.sin() * 1.3]);
            s.glow(q, 1.1, BLUE, 1.5);
            s.arc(p, q, k * 7, 0.35, 0.7, PALE, 1.)
        }
        return;
    }
    let lit = if b.st.full { 4 } else { b.st.charge as usize };
    for (k, name) in TIPS.iter().enumerate() {
        let q = b.on(name);
        if k < lit {
            s.glow(q, 1.5, BLUE, 1.3 + 0.2 * (s.time * 6. + k as f32).sin());
            s.arc(part(q, p, 0.55), q, k as i32 * 13, 0.4, 0.7, PALE, 1.)
        } else {
            s.glow(q, 0.9, BLUE, 0.3)
        }
    }
    if lit >= 4 {
        s.crawl(p, 1.3, 41, 12, 1., PALE);
        let foot = [b.p[0], s.floor(b.p[0], b.p[2]) + 1.5, b.p[2]];
        s.crawl(part(p, foot, 0.6), 1.1, 57, 8, 1., VOLT)
    }
}
pub fn aura(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    if b.st.act != Some(Feat::Sleep) {
        heart(s, b)
    }
    if b.m.role != Role::Emperor {
        return ascended::moves(s, b, felt);
    }
    let t = b.t;
    match b.st.act {
        Some(Feat::Attack) => hammer(s, b, 0),
        Some(Feat::AttackL) => hammer(s, b, 1),
        Some(Feat::Clap) => clap(s, b),
        Some(Feat::Breath) => breath(s, b, felt),
        Some(Feat::Cannon) => cannon(s, b, felt),
        Some(Feat::Sleep) => s.glow(b.on("heart"), 1.6, BLUE, 0.22 + 0.12 * (s.time * 1.3).sin()),
        Some(Feat::Wake) => {
            if t < 3.1 {
                gather(s, b.on("heart"), 8., way(t, 0.3, 3.), 26, 1.1)
            }
            if t > 2.2 {
                for (k, name) in TIPS[..2].iter().enumerate() {
                    trail(s, b, k, b.on(name), 1.4, if t < 3.7 { 1. } else { 0. }, 0.16)
                }
            }
        }
        Some(Feat::Ascend) => ascend(s, b, felt),
        _ => {}
    }
}
fn hammer(s: &mut Storm, b: &Wearer, hand: usize) {
    let p = b.on(HANDS[hand]);
    let t = b.t;
    if t < 0.84 {
        gather(s, p, 4., way(t, 0.1, 0.8), 14, 0.9)
    }
    trail(s, b, PALM, p, 1.5, if t > 0.6 && t < 1.05 { 1. } else { 0. }, 0.16)
}
fn clap(s: &mut Storm, b: &Wearer) {
    let t = b.t;
    let u = way(t, 0.2, 1.05);
    for (k, name) in TIPS[..2].iter().enumerate() {
        let p = b.on(name);
        if t < 1.1 {
            s.glow(p, 1. + 2.4 * u, BLUE, 0.9 * u)
        }
        trail(s, b, k, p, 2.6, if t > 0.85 && t < 1.4 { 1. } else { 0. }, 0.2)
    }
    if t > 1.1 {
        return;
    }
    // The air goes back with the wings.
    let (dx, dz) = b.way();
    for i in 0..16 {
        let v = (t * 1.7 + dice(i, 1)) % 1.;
        let side = (dice(i, 2) - 0.5) * 11.;
        let far = 7. - 11. * v;
        let (x, z) = (b.p[0] + dz * side + dx * far, b.p[2] - dx * side + dz * far);
        s.dust([x, s.floor(x, z) + 0.5 + 2.4 * v, z], 1.1 + 1.2 * v, i, 0.25 + 0.6 * v)
    }
}
fn breath(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let p = b.on("maw");
    let t = b.t;
    let (from, to) = (1.1, 2.55);
    if t < from {
        return gather(s, p, 7., way(t, 0.2, 1.05), 26, 1.1);
    }
    if t > to + 0.2 {
        return;
    }
    let yaw = b.st.yaw + 0.98 - 1.96 * way(t, from, 2.5);
    let mut q = b.out(b.p, 13., yaw);
    q[1] = s.floor(q[0], q[2]) + 0.2;
    shaft(s, p, q, 3., 1. - way(t, to, to + 0.2));
    if t < to {
        s.scorch(q[0], q[2], 1.7, 1., 0., 0.5, 1.)
    }
    for i in 0..6 {
        let (c, d) = (yaw + (i as f32 - 2.5) * 0.5).sin_cos();
        let long = 2.4 + 1.8 * dice(i, (s.time * 20.) as i32);
        s.jet(q, [c * 0.8, 0.6, d * 0.8], long, 1.3, if i % 3 > 0 { BLUE } else { STARLIGHT }, i, 0.)
    }
    felt.shake(b.p, 0.02)
}
/// Three rings lock before him one after another, each with a jolt; then the barrel fires.
fn cannon(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let p = b.on("heart");
    let t = b.t;
    let c = &b.rules.cannon;
    let done = way(t, c.at + c.lasts, c.at + c.lasts + 0.35);
    if t < c.at {
        gather(s, p, 11., way(t, 0.5, c.at - 0.1), 40, 1.5)
    }
    if done >= 1. {
        return;
    }
    let yaw = b.st.yaw;
    let (dx, dz) = b.way();
    for (k, (from, d)) in [(0.9, 1.7), (1.35, 3.1), (1.8, 4.8)].into_iter().enumerate() {
        let born = way(t, from, from + 0.28);
        if born <= 0. {
            continue;
        }
        let f = k as f32;
        let at = b.out(p, d, yaw);
        let fires = t > c.at;
        let kick = if fires { 0.35 + 0.12 * (s.time * 40. + f).sin() } else { 0. };
        let r = (1.95 - f * 0.35) * (2.4 - 1.4 * born.powi(3)) + kick;
        let light = born * (1. - done);
        // It comes in wide, spins down, and locks.
        let spin = 9. * (1. - born).powi(2) + if fires { s.time * 6. } else { 0. };
        let (e, u) = (if k % 2 == 1 { -spin } else { spin }).sin_cos();
        let up = add(mul([0., 1., 0.], u), mul([dz, 0., -dx], e));
        s.pose(Relic::Ring, at, [dx, 0., dz], up, r * 2.7 * (1. - done * done), 0.5 + light);
        hoop(s, at, yaw, r * 0.6, 0.12, RIM, light, -s.time * 5., 5);
        if t < from + 0.4 {
            s.glow(at, 4. * born, BLUE, 0.9 * (1. - way(t, from + 0.2, from + 0.4)))
        }
        let side = b.out(at, if k % 2 == 1 { r } else { -r }, yaw + TAU / 4.);
        s.arc(b.on(TIPS[k % 2]), side, k as i32 * 9, 0.7, light * 0.8, PALE, 1.)
    }
    if t < c.at {
        return felt.shake(b.p, 0.018 * way(t, 1., c.at));
    }
    let mut tip = b.out(p, c.long * way(t, c.at, c.at + 0.2), yaw);
    tip[1] = s.floor(tip[0], tip[2]) + 1.4;
    shaft(s, p, tip, if t < c.at + 0.12 { 9. } else { 6. }, 1. - done);
    felt.shake(b.p, 0.05 * (1. - done))
}
/// The shell closes round the heart until its seams cannot hold the light.
fn ascend(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let p = b.on("heart");
    let u = way(b.t, 0.3, 2.6);
    gather(s, p, 15. - 5. * u, u, 54, 1.4 + u);
    s.crawl(p, 1.8 + u, 21, (14. * u).round() as i32, u, PALE);
    let foot = [b.p[0], s.floor(b.p[0], b.p[2]), b.p[2]];
    for k in 0..2 {
        let v = (b.t * (0.6 + u) + k as f32 / 2.) % 1.;
        s.ring(foot, 11. * (1. - v) + 1.5, BLUE, k, 0.8 - 0.55 * u * v)
    }
    felt.shake(b.p, 0.03 * u)
}
