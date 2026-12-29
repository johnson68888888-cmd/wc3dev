//! The witch's dealt cards: each flies, turns over before a foe's face, and what is painted on it breaks out. And the
//! cards between her fingers.
use super::debris::*;
use super::kit::*;
use super::*;
use crate::deeds::show::forms::{Axis, Glow, Life, Spray};
use std::f32::consts::PI;

const TALL: f32 = 3.3;
pub fn dealt(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1. {
        return;
    }
    let flip = deal::FLIP;
    let tint = [WHITE, FIRE, THUNDER][n.size as usize % 3];
    let (from, to) = (n.at(0), add(n.p, [0., TALL * 0.56, 0.]));
    let at = |u: f32| add(part(from, to, u), [0., (PI * u).sin() * 0.7, 0.]);
    let u = eased(a, 0., 0.17);
    let open = eased(a, 0.14, flip - 0.03);
    let gone = way(a, flip + 0.24, flip + 0.56);
    let p = at(u);
    let front = facing(s, n.yaw, n.p[0], n.p[2]);
    let turned = [front + PI * 3. * (1. - open), 0., (1. - open) * -9. * (1. - u)];
    let light = 0.25 + 1.6 * flash(a - flip + 0.1, 0.42) + 0.4 * open;
    s.deal(p, turned, 0.7 + (TALL - 0.7) * open, [n.size, light, gone, n.seed as f32]);
    if u < 1. {
        streamer(s, |k| at((u - 0.7 * (1. - k)).max(0.)), 12, 0.34, ARCANE, 0.9, false)
    }
    s.glint(p, 3.4, tint, 1.2 * flash(a - flip + 0.06, 0.25));
    if gone > 0. {
        starburst(s, p, Spray(16, 5., 0.45, n.seed), tint, Life(a - flip - 0.24, 0.6), 3.)
    }
}
/// A sword as long as a house swings once across the whole front.
pub fn blade(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.6 {
        return;
    }
    if a >= 0.06 {
        jar(s, n.p, a - 0.06, 0.05)
    }
    let swing = 1. - (1. - way(a, 0., 0.2)).powi(2);
    let turn = n.yaw - 1.5 + 3. * swing;
    let left = 1. - eased(a, 0.2, 0.42);
    let long = n.size + 1.2;
    if left > 0. {
        let to = [turn.sin(), 0.1, turn.cos()];
        let mid = long * 0.5 * (0.6 + 0.4 * eased(a, 0., 0.07)) + 0.4;
        let p = add(add(n.p, [0., 1.5, 0.]), mul(to, mid));
        s.put(Relic::Sword, p, Axis(mul(to, -1.), 0., long * (0.4 + 0.6 * left), long * left), 2.6)
    }
    for k in 0..3 {
        let f = k as f32;
        let on = eased(a, 0.03 + f * 0.025, 0.1 + f * 0.03) * (1. - eased(a, 0.2 + f * 0.03, 0.46));
        let q = n.ahead(s, n.size * 0.42 + a * 3. - f * 0.5, 0., 0.);
        let p = [q[0], n.p[1] + 1.35 + f * 0.12, q[2]];
        let size = [n.size * (0.98 - f * 0.1); 3];
        let own = [SILVER, on * (1. - f * 0.3), (n.seed + k) as f32, a];
        s.piece_of(Piece::Cut, p, [n.yaw, 0., 0.06 - f * 0.05], size, own)
    }
    // The furrow a round cut leaves.
    let r = n.size * 0.86;
    let on = |s: &Storm, w: f32| ahead(s, n.p, n.yaw + w, r, 0., 0.);
    for k in 0..7 {
        let f = k as f32;
        if a > 0.03 + f * 0.014 {
            let (p, q) = (on(s, (f / 7. - 0.5) * 2.4), on(s, ((f + 1.) / 7. - 0.5) * 2.4));
            s.crack([p[0], p[2]], [q[0], q[2]], 1.2, GLOOM, 1. - eased(a, 0.5, 1.6), n.seed + k)
        }
    }
    for k in 0..12 {
        let f = k as f32;
        let p = on(s, (f / 11. - 0.5) * 2.3);
        if k % 3 == 0 {
            rubble(s, p, Spray(3, 5., 0.3, n.seed + k), a - 0.03 - 0.012 * f, 0.)
        }
        s.puff([p[0], n.p[1] + 0.4 + a, p[2]], 1.7, n.seed + k, a / 0.9 - f * 0.012, [0.46, 0.44, 0.5])
    }
}
/// The bird leaves the card as one long wave of fire.
pub fn flame(s: &mut Storm, n: &Mark, a: f32) {
    if a > 1.3 {
        return;
    }
    jar(s, n.p, a, 0.04);
    let head = n.size * (1. - (1. - way(a, 0., 0.32)).powi(2));
    for (k, [d1, d2]) in particles(30, n.seed, [811, 812]) {
        let f = (k as f32 + d1) / 30. * n.size;
        let since = a - f / n.size * 0.26;
        let u = since / (0.55 + 0.3 * d2);
        if since < 0. || f > head || u >= 1. {
            continue;
        }
        let wide = (d2 - 0.5) * 2. * deal::HALF * (0.35 + 0.65 * f / n.size);
        let p = n.ahead(s, f, wide, 0.);
        let h = (2.2 + 2.6 * d1) * (PI * u.powf(0.45)).sin();
        s.flame(p, [h, 1.25 + 0.5 * d2], (n.seed + k) as f32, 1., None)
    }
    if a < 0.36 {
        // Its wings: two sheets of flame that beat once as it goes.
        let beat = 0.75 - 1.5 * way(a, 0.02, 0.3);
        let (sn, cs) = n.yaw.sin_cos();
        for side in [-1., 1.] {
            for row in 0..3 {
                let f = row as f32;
                let at = |u: f32| {
                    let out = (1. - u) * (3.5 - f * 0.7);
                    let (d, r) = (head + 0.8 - out * 0.55 - f * 0.45, side * out);
                    let up = 1.9 + out * beat * 0.55 + (out * 1.3).sin() * 0.25;
                    add(n.p, [sn * d - cs * r, up, cs * d + sn * r])
                };
                let ink = if row > 0 { FIRE } else { [2.2, 1.1, 0.3] };
                streamer(s, at, 12, 0.85 - f * 0.18, ink, 1. - way(a, 0.24, 0.36), false)
            }
        }
        let p = n.ahead(s, head + 1., 0., 1.9);
        s.glow(p, 3.4, FIRE, 0.9)
    }
    let p = n.ahead(s, head * 0.6, 0., 0.);
    s.scorch([p[0], p[2]], 2.2, [0., 1., 0.1], 0.35)
}
pub fn bolt(s: &mut Storm, n: &Mark, a: f32) {
    if a > 0.7 {
        return;
    }
    jar(s, n.p, a, 0.035);
    for k in 1..n.path.len() / 3 {
        let since = a - (k - 1) as f32 * 0.07;
        if since < 0. {
            break;
        }
        let (from, p) = (n.at(k * 3 - 3), n.at(k * 3));
        let seed = n.seed + k as i32;
        s.arc(from, p, n.seed + k as i32 * 9, if k == 1 { 2. } else { 1.3 }, Glow(VIOLET_BOLT, 1. - since / 0.4), 1.);
        s.glint(p, 5. * (1. - since), WHITE, 1.6 * flash(since, 0.35));
        starburst(s, p, Spray(14, 9., 0.5, seed), THUNDER, Life(since, 0.5), 9.);
        if k == 1 {
            if since < 0.2 {
                s.arc(add(p, [1.5, 15., -1.]), p, n.seed, 2.6, Glow(VIOLET_BOLT, 1. - since / 0.2), 1.)
            }
            rends(s, p, n.seed, 5, 3., THUNDER, Life(since, 0.6));
            dust_wave(s, p, 3., 6, since, n.seed, 0.6)
        }
    }
}
const HELD: f32 = 0.72;
/// The cards between the witch's fingers: before they are dealt, laid or tossed, and the last one, caught as it comes
/// back to her.
pub fn held(s: &mut Storm, st: &Stance, hand: P3, t: f32) {
    let Some(act) = st.act else { return };
    if act == Verse::Ultimate && t > five::CAUGHT - 0.42 {
        return back(s, st, hand, t);
    }
    // From when until when, how many, and which.
    let (from, until, many, art) = match act {
        Verse::Attack => (0.06, 0.36, 1, (st.dealt % 3) as f32),
        Verse::Lay => (0.08, 0.45, 3, art::LOCK),
        Verse::Summon => (0.08, 0.3, 1, art::BEAST),
        Verse::Ultimate => (0.08, 0.3, 5, 0.),
        _ => return,
    };
    if t < from || t >= until {
        return;
    }
    let u = eased(t, from, from + 0.1);
    let front = facing(s, st.yaw, hand[0], hand[2]) + 0.25;
    for k in 0..many {
        let f = k as f32;
        let off = (f - (many - 1) as f32 / 2.) * 0.24;
        let own = if act == Verse::Ultimate { f } else { art };
        let p = add(hand, [0., 0.12 - off.abs() * 0.12, 0.]);
        s.deal(p, [front, -0.1, off * -1.1 * u], HELD * u, [own, 0.4 + u, 0., f])
    }
}
/// The beast is a card again: it comes back to her in one long curve and stops between two fingers.
fn back(s: &mut Storm, st: &Stance, hand: P3, t: f32) {
    let caught = five::CAUGHT;
    let (dx, dz) = (st.aim.0 - st.p.0, st.aim.1 - st.p.1);
    let d = dx.hypot(dz).max(1e-3);
    let far = (d - five::BEFORE).max(4.) / d;
    let (x, z) = (st.p.0 + dx * far, st.p.1 + dz * far);
    let from = [x, s.floor(x, z) + 5., z];
    let at = |u: f32| add(part(from, hand, u), [0., (PI * u).sin() * 2.4, 0.]);
    let u = eased(t, caught - 0.42, caught);
    let p = at(u);
    let gone = way(t, caught + 0.42, caught + 0.68);
    let front = facing(s, st.yaw, p[0], p[2]) + (1. - u) * 14.;
    s.deal(p, [front, -0.1, 0.12], 1.6 - 0.88 * u, [art::BEAST, 0.5 + 1.2 * (1. - gone), gone, 1.]);
    if u < 1. {
        streamer(s, |k| at((u - 0.5 * (1. - k)).max(0.)), 14, 0.4, ARCANE, 0.9, false)
    } else {
        s.glint(p, 2.2 * (1. - way(t, caught, caught + 0.3)), WHITE, 1.6)
    }
}
