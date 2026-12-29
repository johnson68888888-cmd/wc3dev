//! The furnace, fists and the hill the titan lifts.
use super::*;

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
            s.jet(p, d, [long, 1.1], MOLTEN, i + k * 3, 0.3 + 0.35 * (1. - blow))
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
        s.rubble(Relic::Rock, [x, y, z], [0.09 * (0.6 + blow); 3], [turn, u * 9., u * 6.], 0.)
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
        s.jet(p, d, [long, if swung { 1.6 } else { 0.9 }], MOLTEN, i + hand as i32 * 7, 0.2)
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
        s.rubble(Relic::Rock, [x, y, z], [0.13, 0.11, 0.15], [turn, u * 7., u * 5.], 0.1);
        if i % 2 == 1 {
            s.puff([x, y, z], 0.7 + u, i, 0.25 + 0.6 * u, if i % 4 == 1 { GREY } else { DUST })
        }
    }
    felt.shake(b.p, 0.02 + 0.03 * near)
}
