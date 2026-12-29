//! The light each of the eight machines carries through its moves.
use crate::deeds::show::forms::{Axis, Glow};
mod titan;
use super::*;
pub(super) use titan::titan;
const LEAF: f32 = 1.75;
const WHEEL: i32 = 14;
use super::super::drake::{DEEP, ROSE};

/// Light and dust drawn in to the hands, the jaws or the muzzle, faster as the blow comes near.
pub fn gather(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let due = b.clip().and_then(|c| c.hits.first().copied()).unwrap_or(1.);
    let t = b.t;
    if t > due {
        return;
    }
    let u = t / due;
    for (k, name) in ["core0", "core1"].iter().enumerate().filter(|c| b.has(c.1)) {
        let p = b.on(name);
        let k = k as i32;
        s.glow(p, 0.7 + 3. * u.powf(1.5), BLUE, 0.25 + 1.1 * u * u);
        s.crawl(p, 0.35 + 0.5 * u, k * 31, (2. + 7. * u).round() as i32, 0.3 + 0.7 * u, VOLT);
        for i in 0..12 {
            let v = (t * (1.1 + 1.6 * u) + dice(i + k * 40, 1)) % 1.;
            let (d, c) = (i as f32 * 2.4 + v * 1.6).sin_cos();
            let r = (1. - v).powf(1.4) * (2.4 + 1.5 * dice(i, 2));
            let y = (p[1] + (dice(i, 3) - 0.6) * r * 1.3).max(s.floor(p[0], p[2]) + 0.1);
            s.glow([p[0] + c * r, y, p[2] + d * r], 0.16 + 0.2 * v, BLUE, 1.3 * v * u)
        }
    }
    if !matches!(b.m.role, Role::Scorpion | Role::Guard) {
        return;
    }
    // The ground feels it: grit lifts and current runs to the feet.
    let g = s.floor(b.p[0], b.p[2]);
    for i in 0..8 {
        let turn = i as f32 * 0.785 + (t * 5.).floor() * 0.4;
        let r = (3.4 + 2. * dice(i, 5)) * (1. - 0.45 * u);
        let (d, c) = turn.sin_cos();
        let (x, z) = (b.p[0] + c * r, b.p[2] + d * r);
        let y = s.floor(x, z);
        let foot = [b.p[0] + c * 0.8, g + 0.15, b.p[2] + d * 0.8];
        s.arc([x, y + 0.1, z], foot, i * 7, 0.35, Glow(VOLT, u * 0.8), 1.);
        let lift = ((t * 1.3 + dice(i, 6)) % 1.) * 1.2 * u;
        s.rubble(Relic::Rock, [x, y + lift, z], [0.1, 0.09, 0.11], [turn, t * 3., t * 2.], 0.1)
    }
    felt.shake(b.p, 0.012 * u)
}
fn swing(x: f32) -> f32 {
    0.6 * x.sin() + 0.4 * (x * 2.3).sin()
}
/// Air torn off the falcon's wings: two threads in level flight, a cone round it in the pass.
pub fn wake(s: &mut Storm, b: &Wearer) {
    let t = b.t;
    let pass = b.st.act == Some(Feat::Skill) && t > 1.1 && t < 1.75;
    let (back, rise, wide, u) = if b.walking() {
        (2.6, 0., 0.16, 0.62)
    } else if pass {
        (7., 0., 0.55, 0.25)
    } else if b.st.act == Some(Feat::Attack) && t > 0.58 && t < 0.9 {
        (2.6, 2.4, 0.16, 0.62)
    } else {
        return;
    };
    let (dx, dz) = b.way();
    for name in &TIPS[..2] {
        let p = b.on(name);
        // Vapour drawn off the tip: pointed at both ends, and it trembles.
        for (ink, k) in [(BLUE, 1.), ([1.2, 1.5, 2.], 0.35)] {
            for i in 0..=16 {
                let v = i as f32 / 16.;
                let shiver = 0.07 * back * v * swing(s.time * 9. - v * 5. + p[0]);
                let q = add(p, [-dx * back * v + dz * shiver, rise * v, -dz * back * v - dx * shiver]);
                let across = unit(cross([-dx, rise / back, -dz], less(s.eye, q)));
                let w = wide * 0.32 * k * (1. - v).powf(1.3) * (v * 12. + 0.15).min(1.);
                s.point(i == 0, q, mul(across, w), ink, (1. - v) * (1. - u))
            }
        }
    }
    if !pass {
        return;
    }
    let p = b.on("head");
    s.glow(p, 3.6, BLUE, 1.2);
    for i in 0..7 {
        let (up, c) = (i as f32 / 7. * TAU + s.time * 9.).sin_cos();
        let (c, up) = (c * 0.42, up * 0.42);
        s.jet(p, [-dx + dz * c, up, -dz - dx * c], [4.4, 1.05], if i % 3 > 0 { BLUE } else { GREY }, i, 0.42)
    }
}
/// Six feathers ride behind the arbiter always; before the verdict the wheel fills to fourteen and turns faster. His
/// sword is light: it is there only while he cuts.
pub fn judge(s: &mut Storm, b: &Wearer) {
    let hub = b.on("hub");
    let t = b.t;
    let skill = b.st.act == Some(Feat::Skill);
    let (dx, dz) = b.way();
    let spoke = |k: i32, many: i32, spin: f32| {
        let (d, c) = (k as f32 / many as f32 * TAU + spin).sin_cos();
        [-dz * c, d, dx * c]
    };
    if !skill || t > 2.55 {
        let size = 1.05 * if skill { way(t, 2.55, 2.9) } else { 1. };
        for k in 0..6 {
            let d = spoke(k, 6, s.time * 0.5);
            s.put(Relic::Feather, add(hub, mul(d, 1.15)), Axis(d, 0., size, size), 0.55)
        }
    } else {
        let spin = 0.6 * t + 1.6 * t.powi(3);
        for k in 0..WHEEL {
            let f = k as f32;
            if t > 0.55 + f * 0.05 {
                continue;
            }
            let born = way(t, 0.06 + f * 0.022, 0.2 + f * 0.022);
            let d = spoke(k, WHEEL, spin);
            let p = add(hub, mul(d, 0.9 + 0.75 * born));
            s.put(Relic::Feather, p, Axis(d, 0., LEAF * born, LEAF * born), 0.5 + 1.1 * way(t, 0.2, 0.6))
        }
        if t < 1.4 {
            s.glow(hub, 2.6, GOLD, 0.7 * way(t, 0.1, 0.5))
        }
    }
    let (from, to, hand) = match b.st.act {
        Some(Feat::Skill) => (1.68, 2.2, ["hilt0", "guard0", "point0"]),
        Some(Feat::Attack) => (0.1, 0.72, ["hilt0", "guard0", "point0"]),
        Some(Feat::AttackL) => (0.1, 0.72, ["hilt1", "guard1", "point1"]),
        _ => return,
    };
    if t < from || t > to {
        return;
    }
    let on = way(t, from, from + 0.1) * way(to - t, 0., 0.12);
    let [hilt, guard, point] = hand.map(|n| b.on(n));
    sword(s, hilt, part(guard, point, on), on);
    s.glow(hilt, 0.7, GOLD, 0.6 * on)
}
/// A drawn sword of light: a clear body with two hard edges that meet in a point, and a ridge between them.
fn sword(s: &mut Storm, hilt: P3, tip: P3, on: f32) {
    const FINE: i32 = 14;
    let along = less(tip, hilt);
    let across = unit(cross(along, less(s.eye, part(hilt, tip, 0.5))));
    // Narrow at the guard, broadest a third of the way up, then straight to the point.
    let half = |u: f32| -> f32 { 0.115 * (0.6 + 0.4 * (u / 0.3).min(1.)) * ((1. - u) / 0.7).min(1.).powf(0.8) };
    for (side, wide, ink, power) in
        [(0., 1., GOLD, 0.3), (-0.95, 0.05, STARLIGHT, 0.8), (0.95, 0.05, STARLIGHT, 0.8), (0., 0.05, GOLD, 0.7)]
    {
        for i in 0..=FINE {
            let u = i as f32 / FINE as f32;
            let w = half(u);
            let beat = 0.62 + 0.38 * (s.time * 23. - u * 11. + side * 2.).sin() * (u * 5.3 + side).cos();
            let p = add(part(hilt, tip, u), mul(across, side * w));
            let thick = if side == 0. && wide == 1. { w } else { (wide * 0.17_f32).min(w) };
            s.point(i == 0, p, mul(across, thick), ink, power * on * beat)
        }
    }
}
/// Light gathered in the drake's jaws, lumps circling as he hangs, then the fall of a star.
pub fn drake(s: &mut Storm, b: &Wearer) {
    let skill = b.st.act == Some(Feat::Skill);
    if !skill && b.st.act != Some(Feat::Breath) {
        return;
    }
    let t = b.t;
    let u = way(t, 0.15, if skill { 1.45 } else { 0.85 });
    if u < 1. {
        let jaws = b.on("maw");
        s.glow(jaws, 0.6 + 2.4 * u * u, VIOLET, 0.4 + 1.2 * u);
        for i in 0..14 {
            let v = (t * (1.2 + u) + dice(i, 1)) % 1.;
            let r = (1. - v).powf(1.4) * 2.6;
            let (d, c) = (i as f32 * 2.4 + v * 2.).sin_cos();
            let p = add(jaws, [c * r, (dice(i, 3) - 0.5) * r, d * r]);
            s.glow(p, 0.18 + 0.2 * v, if i % 3 > 0 { VIOLET } else { STARLIGHT }, 1.6 * v * u)
        }
    }
    if !skill {
        return;
    }
    let p = b.on("heart");
    if t > 1.9 && t < 2.42 {
        let born = way(t, 1.9, 2.2);
        for i in 0..7 {
            let turn = i as f32 * 0.898 + t * 9.;
            let r = 4.6 - 1.9 * born;
            let size = (0.7 + 0.9 * dice(i, 3)) * born;
            let q = add(p, [turn.cos() * r, 0.8 * (turn * 2.).sin(), turn.sin() * r]);
            s.from(0., 0., i);
            s.put(Relic::Core, q, Axis([0.3, 1., 0.], turn * 2., size, size), 0.4 + born)
        }
    }
    falling_stars(s, b, t, p)
}
fn falling_stars(s: &mut Storm, b: &Wearer, t: f32, p: P3) {
    if !(2.42..=2.78).contains(&t) {
        return;
    }
    let u = way(t, 2.42, 2.75);
    let (dx, dz) = b.way();
    s.glow(p, 5., VIOLET, 1.1);
    // Smaller stars fall with him, each at its own place in the train.
    for i in 0..7 {
        let (d, c) = (i as f32 * 0.898 + s.time * 5.).sin_cos();
        let r = 1.9 + 1.3 * dice(i, 1);
        let behind = 1.5 + 4.5 * dice(i, 2);
        let q = add(p, [-dx * behind + dz * c * r, behind * 0.8 + d * r, -dz * behind - dx * c * r]);
        let size = (0.7 + 0.9 * dice(i, 3)) * (u * 5.).min(1.);
        s.from(0., 0., i);
        s.put(Relic::Core, q, Axis([d, 1., c], i as f32 * 0.898 + s.time * 5., size, size), 1.7);
        s.jet(q, [-dx * 0.75, 0.7, -dz * 0.75], [4.2, 1.2], if i % 2 > 0 { VIOLET } else { ROSE }, i, 0.25)
    }
    for i in 0..8 {
        let (wx, wz) = ((dice(i, 2) - 0.5) * 0.6, (dice(i, 3) - 0.5) * 0.6);
        let ink = [VIOLET, ROSE, VIOLET, DEEP][i as usize % 4];
        s.jet(p, [-dx * 0.75 + wx, 0.8, -dz * 0.75 + wz], [8. + 4. * dice(i, 4), 3.], ink, i, 0.2)
    }
}
