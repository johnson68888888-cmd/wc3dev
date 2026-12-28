//! Bodies drawn one by one, not with their kind: the master while she becomes another, both shapes of her in one place
//! with a seam of light between them; and who she was, two shapes of night behind the empress. They drift after her.
//! When one of them strikes she comes forward and is herself for a moment, then sinks back into shadow.
use super::super::super::arcane::{Trio, moment, sun, trine};
use super::kit::*;
use super::turning::SEAM;
use super::*;
use std::collections::BTreeMap;
use std::f32::consts::PI;

/// Which body it is, how much of it is there, how much of its own colours, how its stones burn, how high the seam
/// stands, 1 whole above it and -1 below, and how high its feet are.
pub type Body = [f32; 20];
#[derive(Clone, Copy)]
pub struct Shape {
    at: P3,
    yaw: f32,
    here: f32,
}
pub type Shapes = BTreeMap<u32, [Option<Shape>; 2]>;
/// Slots of the client: the two shapes, she who goes, she who comes.
pub const SLOTS: usize = 4;
const IDLE: f32 = 2.9;

fn face(id: Id) -> f32 {
    [Id::Witch, Id::Goddess, Id::Empress].iter().position(|i| *i == id).unwrap_or(0) as f32
}
/// The seat a body of the same make has at `p`, looking along `yaw`.
fn seat(st: &Stance, p: P3, yaw: f32) -> [f32; 12] {
    let size = st.row[5];
    let own = st.row[2].atan2(st.row[0]) - st.yaw;
    let (s, c) = (yaw + own).sin_cos();
    [c * size, 0., s * size, p[0], 0., size, 0., p[1], -s * size, 0., c * size, p[2]]
}
fn put(s: &mut Storm, slot: usize, at: [f32; 12], rest: [f32; 8]) {
    let row = &mut s.grand.bodies[slot];
    row[..12].copy_from_slice(&at);
    row[12..].copy_from_slice(&rest)
}
fn pose(kin: &Kin, act: Verse, t: f32) -> f32 {
    let c = kin.clip(act);
    c.base + (c.frames - 1.) * sat(t / c.seconds)
}
/// She turns on her heel once, from the change into the arrival.
pub fn change(s: &mut Storm, st: &Stance, kin: &Kin, r: &Court, p: P3, t: f32) {
    let Some(act) = st.act.filter(|a| a.turning()) else { return };
    let rising = act == Verse::Arise;
    let order = [Id::Witch, Id::Goddess, Id::Empress];
    let k = face(kin.id) as usize;
    let (Some(&old), Some(&next)) = (order.get(k - (rising && k > 0) as usize), order.get(k + !rising as usize)) else {
        return;
    };
    let whole = r.of(old).clip(Verse::Change).seconds;
    let beat = r.of(next).beat(Verse::Arise, (next == Id::Empress) as usize);
    let turn = TAU * eased(t + if rising { whole } else { 0. }, 0.3, whole + beat);
    let at = seat(st, p, st.yaw + turn);
    let left = if rising { 9. } else { whole - t };
    let (line, side) = if left > SEAM { (0., 0.) } else { (p[1] + 1. + (kin.tall + 3.8) * (1. - left / SEAM), 1.) };
    put(s, 2, at, [pose(kin, act, t), face(kin.id), 1., 1., 1.6, line, side, p[1]]);
    if !rising {
        // The next of her is made ready from the first moment on.
        let there = if side > 0. { 1. } else { 0. };
        put(s, 3, at, [pose(r.of(next), Verse::Arise, 0.), face(next), there, 1., 2., line, -1., p[1]])
    }
}
/// Seconds of the running answer on `side`, and how much she is herself.
fn answering(trio: &Trio, kin: &Kin, side: f32, now: f32) -> Option<(f32, f32)> {
    let c = kin.clip(Verse::Attack);
    let hit = c.hits.first().copied().unwrap_or(0.4);
    trio.beats.iter().filter(|b| b.1 == side).find_map(|b| {
        let t = now - b.0 as f32 * DT + hit;
        (0. ..c.seconds)
            .contains(&t)
            .then(|| (t, eased(t, hit - 0.2, hit - 0.03) * (1. - eased(t, hit + 0.3, hit + 0.75))))
    })
}
pub fn unseen(st: &Stance, t: f32) -> bool {
    st.act == Some(Verse::Flash) && (moment::GONE..moment::BACK).contains(&t)
}
pub fn shapes(s: &mut Storm, st: &Stance, r: &Court, p: P3, t: f32) {
    let Some(trio) = st.trio.as_ref() else { return };
    let (now, dt) = (s.time, s.dt);
    let there = st.fell < 0. && !unseen(st, t);
    let mut both = s.court.shapes.remove(&st.id).unwrap_or_default();
    let looks: [(Id, f32, Hue, Hue); 2] =
        [(Id::Witch, 1., ARCANE, [0.09, 0.05, 0.2]), (Id::Goddess, -1., INK, [0.04, 0.09, 0.22])];
    for (slot, (id, side, tint, smoke)) in looks.into_iter().enumerate() {
        let kin = r.of(id);
        let act = answering(trio, kin, side, now);
        let real = act.map_or(0., |a| a.1);
        let (sn, cs) = st.yaw.sin_cos();
        let spot = |f: f32, up: f32, k: f32| add(p, [sn * f - cs * k, up, cs * f + sn * k]);
        let was = both[slot].unwrap_or(Shape { at: spot(-0.4, 0.5, side * 0.6), yaw: st.yaw, here: 0. });
        let mut q = was;
        // They come slowly out of her and are gone in a breath.
        q.here += (if there { 1. } else { 0. } - q.here) * (1. - (-dt * if there { 4.5 } else { 11. }).exp());
        if q.here < 0.03 && !there {
            both[slot] = None;
            continue;
        }
        if there {
            // With her back to them she has the crowd behind her: they stand level with her.
            let past = st.act == Some(Verse::Flash) && t >= moment::GONE;
            let back = if past { 0. } else { trine::BACK };
            let to = spot(-back, trine::UP + 0.24 * (now * 1.3 + side).sin(), side * trine::SIDE);
            let way = if real > 0. { (st.aim.0 - to[0]).atan2(st.aim.1 - to[2]) } else { st.yaw };
            let to = add(to, [way.sin() * 1.6 * real, 0., way.cos() * 1.6 * real]);
            q.at = part(was.at, to, 1. - (-dt * if real > 0. { 14. } else { 5. }).exp());
            let off = way - q.yaw;
            q.yaw += off.sin().atan2(off.cos()) * (1. - (-dt * 12.).exp())
        }
        let frame = act.map_or(60. + 19. * ((now + side + 1.) / IDLE).fract(), |a| pose(kin, Verse::Attack, a.0));
        put(s, slot, seat(st, q.at, q.yaw), [frame, face(id), q.here, real, 0.8 + 1.1 * real, 0., 0., q.at[1]]);
        trail(s, &q, side, real, tint, smoke);
        if st.act == Some(Verse::Ultimate) {
            feed(s, st, &q, t, tint)
        }
        both[slot] = Some(q)
    }
    if both.iter().any(|q| q.is_some()) {
        s.court.shapes.insert(st.id, both);
    }
}
/// Smoke for feet, two ribbons of light off her shoulders, and a burst as she becomes herself.
fn trail(s: &mut Storm, q: &Shape, side: f32, real: f32, tint: Hue, smoke: Hue) {
    let now = s.time;
    let (sn, cs) = q.yaw.sin_cos();
    for k in 0..9 {
        let f = k as f32;
        let v = (now * 0.55 + f / 9.).fract();
        let p = add(round(q.at, f * 2.4 + now * 0.7, 0.55 * (1. - 0.5 * v), 0.), [-sn * v * 0.9, 0., -cs * v * 0.9]);
        s.puff(add(p, [0., 0.75 - 1.5 * v, 0.]), 1.1 * q.here, k + side as i32 * 20, 0.15 + 0.85 * v, smoke);
        s.glint(add(p, [0., 0.9 - 1.9 * v, 0.]), 0.3, tint, 1.2 * q.here * (PI * v).sin())
    }
    for w in [-1., 1.] {
        let line = |u: f32| {
            let v = 1. - u;
            let out = w * (0.35 + 0.5 * v) + (now * 2.2 - v * 4. + w).sin() * 0.35 * v;
            let back = 0.2 + 2.6 * v;
            let high = 3.6 - 1.7 * v + 0.3 * (now * 1.7 - v * 3.).sin();
            add(q.at, [-sn * back - cs * out, high, -cs * back + sn * out])
        };
        streamer(s, line, 16, 0.13, tint, 0.55 * q.here, false)
    }
    for k in 0..if real > 0. { 14 } else { 0 } {
        let turn = k as f32 / 14. * TAU + now * 2.;
        let p = round(q.at, turn, 0.7 + 1.1 * (1. - real), 0.8 + (k % 7) as f32 * 0.65);
        s.glint(p, 0.4, tint, 1.6 * real)
    }
}
/// Her light runs up into the black sun until it is let go.
fn feed(s: &mut Storm, st: &Stance, q: &Shape, t: f32, tint: Hue) {
    let on = eased(t, 0.7, 1.2) * (1. - eased(t, sun::SNAP, sun::SNAP + 0.12));
    if on < 0.02 {
        return;
    }
    let now = s.time;
    let (x, z) = (st.aim.0, st.aim.1);
    let heart = [x, s.floor(x, z) + dusk::height(t), z];
    for k in 0..3 {
        let f = k as f32;
        let line = |u: f32| {
            let (sn, cs) = (u * 7. - now * 5. + f * TAU / 3.).sin_cos();
            let r = 0.9 * (PI * u).sin();
            add(part(add(q.at, [0., 3.4, 0.]), heart, u), [cs * r, sn * r, sn * r * 0.6])
        };
        streamer(s, line, 26, 0.2, tint, 0.9 * on, true);
        for i in 0..3 {
            s.glint(line((now * 1.3 + i as f32 / 3. + f * 0.11).fract()), 0.7, tint, 1.6 * on)
        }
    }
}
