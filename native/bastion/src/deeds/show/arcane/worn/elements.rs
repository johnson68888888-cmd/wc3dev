//! Frost, fire and lightning anchored to the body and its footsteps.
use super::*;
use crate::deeds::show::forms::{Axis, Glow};

pub(super) fn blaze(s: &mut Storm, w: &Worn, past: &mut Past) {
    let (wing, hem) = (w.fig.set("wing"), w.fig.set("hem"));
    tongues(s, w, past, &wing, 0.8, 0.7);
    tongues(s, w, past, &hem, 0.62, 0.5);
    let all: Vec<P3> = wing.into_iter().chain(hem).collect();
    cinders(s, w, past, &all, 16, 1.5)
}
/// Splinters of ice turn about her crown, cold falls off her hem, and the ground she stands on freezes.
pub(super) fn rime(s: &mut Storm, w: &Worn, past: &mut Past) {
    let off = lag_of(w, past, 0.12);
    for k in 0..9 {
        let f = k as f32;
        let turn = f / 9. * TAU + w.now * 0.55;
        let up = w.kin.tall * 0.86 + 0.16 * (f * 1.7).sin() + 0.06 * (w.now * 1.6 + f).sin();
        let p = round(add(w.p, off), turn, 0.72 + 0.16 * (f * 2.1).sin(), up);
        let long = (0.34 + 0.2 * dice(k, 661)) * w.on * (0.7 + 0.3 * w.surge);
        s.ice(
            Ice::Shard,
            p,
            Axis([turn.cos() * 0.55, 1., turn.sin() * 0.55], turn, long, long * 0.6),
            1.1 * w.surge,
            0.,
        )
    }
    motes(w, past, &w.fig.set("hem"), 9, 1.7, 47, |p, u, d| {
        if w.on > 0.4 {
            let y = (s.floor(p[0], p[2]) + 0.16).max(p[1] - 0.2);
            s.puff([p[0], y, p[2]], 0.55 + u * 0.8, (d * 40.) as i32, u, MIST)
        }
    });
    motes(w, past, &w.fig.set("collar"), 14, 1.9, 53, |p, u, d| {
        s.glint(add(p, [0., 0.25 - u * 1.7, 0.]), 0.16 + 0.16 * d, FROST, 1.5 * (PI * u).sin() * w.on)
    });
    for (p, seed, age) in steps(w, past, 0.95, 2.6) {
        s.rime(p[0], p[2], 0.95, eased(age, -0.1, 0.35) * w.on, eased(age, 1.2, 2.6), seed)
    }
}
/// Light stands out of his shoulders and fists, holds the slab at his back on two cords, and runs in the ground.
pub(super) fn forge(s: &mut Storm, w: &Worn, past: &mut Past) {
    let to = lean(w, past, 1., 0.45);
    let shoulder = w.fig.set("shoulder");
    for (k, p) in shoulder.iter().enumerate() {
        let k = k as i32;
        let long = (0.75 + 0.4 * dice(k, 671)) * w.flicker(k) * w.on * w.surge;
        s.jet(add(*p, [0., -0.12, 0.]), to, [long, 0.62], DEEP, k * 5 + w.who(), 0.3)
    }
    for p in w.fig.set("fist") {
        s.glint(p, 0.55 * w.flicker(2), ARCANE, 0.7 * w.on * w.surge)
    }
    if let Some(seat) = past.seat {
        for (side, name) in [(-1., "clavL"), (1., "clavR")] {
            let (from, to) = (add(w.on(name), [0., 0.1, 0.]), add(seat.at, [0., 0.5, 0.]));
            let bow = 0.35 * (w.now * 1.8 + side).sin();
            // Three hairs of light that wind about each other and slip along the cord.
            for k in 0..3 {
                let cord = |u: f32| {
                    let h = (PI * u).sin();
                    let turn = u * 9. - w.now * 4. + k as f32 * 2.1;
                    let (y, z) = (turn.sin() * 0.09 * h, turn.cos() * 0.09 * h);
                    add(part(from, to, u), [0., h * 0.35 + y, h * bow * 0.3 + z])
                };
                let ink = if k > 0 { ARCANE } else { WHITE };
                let crest = 0.5 + 0.3 * (w.now * 2.3 + k as f32 * 2.).sin();
                wisp(s, cord, 18, 0.018, crest, ink, 0.85 * w.on)
            }
        }
    }
    motes(w, past, &shoulder, 14, 1.6, 59, |p, u, d| {
        s.glint(add(p, [0., u * 1.4, 0.]), 0.2 + 0.14 * d, ARCANE, 1.6 * (PI * u).sin() * w.on)
    });
    let idle = w.st.act.is_none() && w.st.p == w.st.prev;
    for (p, seed, age) in steps(w, past, 0.9, 1.3) {
        for k in 0..if idle { 0 } else { 4 } {
            let turn = k as f32 / 5. * TAU + dice(seed + k, 672);
            let far = 0.55 + 0.45 * dice(seed + k, 673);
            let (a, b) = (round(p, turn, 0.12, 0.), round(p, turn, far, 0.));
            let heat = 0.6 * w.on * (1. - eased(age, 0.3, 1.3));
            s.crack([a[0], a[2]], [b[0], b[2]], 0.2, DEEP, heat, seed + k)
        }
    }
}
/// Bolts leap between the spikes of his shoulders, run down his arms and find the ground beside him.
pub(super) fn thunderer(s: &mut Storm, w: &Worn, past: &mut Past) {
    let (spike, crown) = (w.fig.set("spike"), w.fig.set("crown"));
    if spike.is_empty() || crown.is_empty() {
        return;
    }
    let beat = (w.now * 5.).floor() as i32;
    let any = |d: f32| spike[((d * spike.len() as f32) as usize).min(spike.len() - 1)];
    for k in 0..7 {
        if dice(beat + k * 7, 681) > 0.6 + 0.3 * w.surge {
            continue;
        }
        let from = any(dice(beat + k, 682));
        let to = if k % 2 > 0 { crown[k as usize % crown.len()] } else { any(dice(beat + k, 683)) };
        if from != to {
            s.arc(from, to, k * 9 + w.who(), 0.75 * 0.6, Glow(VIOLET_BOLT, w.on), 1.)
        }
    }
    for (arm, tip, c) in [("armL", "fingerL", 76), ("armR", "fingerR", 82)] {
        for k in 0..2 {
            if dice(beat + k, 686 + c) < 0.7 {
                s.arc(w.on(arm), w.on(tip), k * 5 + c, 0.25, Glow(VIOLET_BOLT, w.on), 1.)
            }
        }
    }
    let c = w.now / 0.6 + dice(w.who(), 684);
    if c.fract() < 0.4 {
        let own = c.floor() as i32 + w.who();
        let q = round(w.p, dice(own, 685) * TAU, 0.95, 0.);
        let foot = [q[0], s.floor(q[0], q[2]) + 0.05, q[2]];
        s.arc(spike[own as usize % spike.len()], foot, own, 0.4, Glow(VIOLET_BOLT, w.on), 1.);
        s.glint(foot, 0.9, THUNDER, 1.1 * w.on)
    }
    for p in &spike {
        s.glint(*p, 0.34 * w.flicker(3), THUNDER, 0.8 * w.on)
    }
    motes(w, past, &spike, 12, 0.8, 67, |p, u, d| {
        s.glint(add(p, [0., u * (0.9 - 1.8 * u), 0.]), 0.2 * (1. - u) + 0.05 * d, THUNDER, 2. * (1. - u) * w.on)
    })
}
/// Pale and dark threads stream from her collar and her fingers. Two small rifts stand open behind her shoulders.
pub(super) fn threaded(s: &mut Storm, w: &Worn, past: &mut Past) {
    let (sn, cs) = w.st.yaw.sin_cos();
    let wind = [-sn * 1.05, -0.12, -cs * 1.05];
    let ties: Vec<P3> = w.fig.set("collar").into_iter().chain([w.on("handL"), w.on("handR")]).collect();
    for (k, p) in ties.into_iter().enumerate() {
        let k = k as i32;
        let (long, sway) = (1.25 + 0.4 * dice(k, 691), 0.16 + 0.16 * dice(k, 692));
        let (wide, ink) = if k % 2 == 0 { (0.035, [0.8, 0.76, 0.66]) } else { (0.075, [0.4, 0.16, 1.2]) };
        tail(s, w, past, k, [p, wind], [long, sway], (24, wide, ink, 0.8 * w.on))
    }
    let off = lag_of(w, past, 0.18);
    for (k, side) in [-1., 1.].into_iter().enumerate() {
        let f = k as f32;
        let p = w.spot(-0.75, w.kin.tall * 0.6 + 0.08 * (w.now * 1.3 + f * 2.).sin(), side * 0.95);
        let open = w.on * (0.62 + 0.05 * (w.now * 2. + f).sin() + 0.06 * (w.surge - 1.));
        s.gate([p[0] + off[0], p[1], p[2] + off[2]], 1.1, 1.9, open, false, k as i32 + 3)
    }
    motes(w, past, &w.fig.set("hem"), 12, 1.7, 71, |p, u, d| {
        let tint = if d > 0.5 { WHITE } else { ARCANE };
        s.glint(add(p, [0., u * 1.2, 0.]), 0.2, tint, 1.4 * (PI * u).sin() * w.on)
    })
}
