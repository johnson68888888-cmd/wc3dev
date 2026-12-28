//! The light each of the eight machines carries through its moves.
use super::*;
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
        s.arc([x, y + 0.1, z], foot, i * 7, 0.35, u * 0.8, VOLT, 1.);
        let lift = ((t * 1.3 + dice(i, 6)) % 1.) * 1.2 * u;
        s.rubble(Relic::Rock, [x, y + lift, z], [0.1, 0.09, 0.11], turn, t * 3., t * 2., 0.1)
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
        s.jet(p, [-dx + dz * c, up, -dz - dx * c], 4.4, 1.05, if i % 3 > 0 { BLUE } else { GREY }, i, 0.42)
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
            s.put(Relic::Feather, add(hub, mul(d, 1.15)), d, 0., size, size, 0.55)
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
            s.put(Relic::Feather, p, d, 0., LEAF * born, LEAF * born, 0.5 + 1.1 * way(t, 0.2, 0.6))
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
            s.put(Relic::Core, q, [0.3, 1., 0.], turn * 2., size, size, 0.4 + born)
        }
    }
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
        s.put(Relic::Core, q, [d, 1., c], i as f32 * 0.898 + s.time * 5., size, size, 1.7);
        s.jet(q, [-dx * 0.75, 0.7, -dz * 0.75], 4.2, 1.2, if i % 2 > 0 { VIOLET } else { ROSE }, i, 0.25)
    }
    for i in 0..8 {
        let (wx, wz) = ((dice(i, 2) - 0.5) * 0.6, (dice(i, 3) - 0.5) * 0.6);
        let ink = [VIOLET, ROSE, VIOLET, DEEP][i as usize % 4];
        s.jet(p, [-dx * 0.75 + wx, 0.8, -dz * 0.75 + wz], 8. + 4. * dice(i, 4), 3., ink, i, 0.2)
    }
}
/// 0..1 how hard the titan's furnace is blown right now.
fn draught(s: &Storm, b: &Wearer) -> f32 {
    if b.walking() {
        let at = b.fig.pose.0 as f32 + b.fig.pose.2;
        return (-((at / 19. * 4.) % 1.) * 4.).exp();
    }
    match b.clip().and_then(|c| c.hits.last().copied()) {
        None => 0.15 + 0.1 * (s.time * 1.6).sin(),
        Some(last) if b.t < last => 0.3 + 0.7 * b.t / last,
        Some(last) => (-(b.t - last) * 1.8).exp(),
    }
}
/// A furnace that breathes with his steps, embers off his back, fists that glow before they fall, and the hill between
/// his hands.
pub fn titan(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    let blow = draught(s, b);
    let (dx, dz) = b.way();
    for (k, name) in ["stack0", "stack1"].iter().enumerate() {
        let p = b.on(name);
        let k = k as i32;
        s.glow(p, 0.9 + 0.8 * blow, MOLTEN, 0.45 + 0.9 * blow);
        for i in 0..3 {
            // Tongues that lick out of the vent, never the same twice.
            let beat = dice(i + k * 5, (s.time * 11. + i as f32 * 0.37).floor() as i32);
            let d = [-dx * 0.6 + (dice(i, 11) - 0.5) * 0.8, 0.75, -dz * 0.6 + (dice(i, 12) - 0.5) * 0.8];
            let long = (0.35 + 1.1 * blow) * (0.4 + 0.8 * beat);
            s.jet(p, d, long, 1.1, MOLTEN, i + k * 3, 0.3 + 0.35 * (1. - blow))
        }
        for i in 0..4 {
            let u = (s.time * 0.55 + i as f32 / 4. + k as f32 * 0.13) % 1.;
            let q = add(p, [-dx * u * 2.2, 0.5 + u * 2.6, -dz * u * 2.2]);
            s.smoke(q, (0.8 + u * 2.2) * (0.8 + 0.5 * blow), i + k * 9, 0.12 + u * 0.8)
        }
        for i in 0..6 {
            let u = (s.time * (0.6 + 0.5 * dice(i, k)) + dice(i, 7 + k)) % 1.;
            let (d, c) = (i as f32 * 2.4 + s.time).sin_cos();
            let r = 0.25 + u * 0.8;
            let q = add(p, [c * r - dx * u * 2., u * 3.2, d * r - dz * u * 2.]);
            s.glow(q, 0.2, MOLTEN, 2.2 * (1. - u) * (0.5 + 0.5 * blow))
        }
    }
    s.glow(b.on("heart"), 1.5, MOLTEN, 0.35 + 0.8 * blow);
    // Grit that never stops running off a body of that size.
    for i in 0..7 {
        let beat = s.time * 0.8 + dice(i, 1);
        let u = beat % 1.;
        let turn = i as f32 * 0.9 + beat.floor() * 2.1;
        let (x, z) = (b.p[0] + turn.cos() * 1.7, b.p[2] + turn.sin() * 1.7);
        let y = s.floor(x, z) + 3.4 * (1. - u * u);
        s.rubble(Relic::Rock, [x, y, z], [0.09 * (0.6 + blow); 3], turn, u * 9., u * 6., 0.)
    }
    match b.st.act {
        Some(Feat::Skill) => {
            fists(s, b);
            hill(s, b, felt)
        }
        Some(Feat::Attack | Feat::AttackL) => fists(s, b),
        _ => {}
    }
}
/// The fist that is about to fall drags fire behind it.
fn fists(s: &mut Storm, b: &Wearer) {
    let last = b.clip().and_then(|c| c.hits.last().copied()).unwrap_or(1.);
    let hot = way(b.t, 0.1, last) * (1. - way(b.t, last + 0.1, last + 0.7));
    if hot <= 0. {
        return;
    }
    let hand = match b.st.act {
        Some(Feat::Attack) => 0,
        Some(Feat::AttackL) => 1,
        // With the hill in them the fists only glow.
        _ => return HANDS.iter().for_each(|h| s.glow(b.on(h), 1.6, MOLTEN, 0.9 * hot)),
    };
    let p = b.on(HANDS[hand]);
    let swung = b.t > last - 0.2 && b.t < last + 0.05;
    s.glow(p, 1.5 + 1.3 * hot, MOLTEN, 1.3 * hot);
    for i in 0..5 {
        let d = [(dice(i, 2) - 0.5) * 0.7, 1., (dice(i, 3) - 0.5) * 0.7];
        let long = if swung { 3.8 } else { 1.3 } * hot * (0.6 + 0.6 * dice(i, 4));
        s.jet(p, d, long, if swung { 1.6 } else { 0.9 }, MOLTEN, i + hand as i32 * 7, 0.2)
    }
}
/// The hill leaves the ground, is over his head, and falls.
fn hill(s: &mut Storm, b: &Wearer, felt: &mut Felt) {
    const SIZE: f32 = 3.7;
    let t = b.t;
    let falls = b.clip().and_then(|c| c.hits.get(1).copied()).unwrap_or(2.5);
    if t < 0.7 || t >= falls {
        return;
    }
    let mid = part(b.on("hand0"), b.on("hand1"), 0.5);
    let out = way(t, 0.7, 1.4);
    let over = way(t, 1.3, 1.75);
    let (dx, dz) = b.way();
    let fwd = 0.9 * (1. - over);
    let held = add(mid, [dx * fwd, SIZE * (0.32 * over - 0.55 * (1. - out)), dz * fwd]);
    // It leaves his hands and flies nearly straight.
    let far = b.st.p.dist2(b.st.aim).sqrt().clamp(5.5, 9.5);
    let mut to = b.out(b.p, far, b.st.yaw);
    to[1] = s.floor(to[0], to[2]);
    let p = part(held, to, way(t, 2.3, falls));
    let near = way(t, 1.6, falls);
    let quiver = 0.05 * (s.time * 55.).sin() * (0.4 + near);
    let dir = [0.12 * over, 1., 0.06];
    let heat = 0.35 + 1.5 * near * near;
    // A piece of the very ground he dug into, turf and all.
    s.from(b.p[0] + b.way().0 * 3., b.p[2] + b.way().1 * 3., b.st.id as i32 * 7 + 3);
    let turn = b.st.yaw + 0.4 * out;
    let up = [dx * 0.35 + dir[0], 1., dz * 0.35 + dir[2]];
    let side = unit(cross(up, [turn.cos(), 0., turn.sin()]));
    s.pose(Relic::Block, add(p, [quiver, 0., 0.]), unit(up), side, SIZE * 1.05, heat * 0.4);
    s.glow(add(p, [0., -SIZE * 0.35, 0.]), 3.4, MOLTEN, 0.9 * near);
    for i in 0..12 {
        // Soil and stones pour off it all the way.
        let u = (s.time * 1.4 + dice(i, 5)) % 1.;
        let turn = i as f32 * 2.4;
        let r = SIZE * 0.4 * dice(i, 6);
        let (x, z) = (p[0] + turn.cos() * r, p[2] + turn.sin() * r);
        let g = s.floor(x, z);
        let top = g.max(p[1] - SIZE * 0.4);
        let y = top - (top - g) * u * u;
        s.rubble(Relic::Rock, [x, y, z], [0.13, 0.11, 0.15], turn, u * 7., u * 5., 0.1);
        if i % 2 == 1 {
            s.puff([x, y, z], 0.7 + u, i, 0.25 + 0.6 * u, if i % 4 == 1 { GREY } else { DUST })
        }
    }
    felt.shake(b.p, 0.02 + 0.03 * near)
}
