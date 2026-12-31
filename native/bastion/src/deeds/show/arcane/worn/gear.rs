//! Staff lights, bowstrings and floating equipment follow the caster.
use super::*;

/// Motes drawn in from all sides until the spell goes.
pub(super) fn charge(s: &mut Storm, w: &Worn) {
    let Some(c) = w.clip() else { return };
    let Some(&next) = c.hits.iter().find(|h| **h > w.t) else { return };
    let u = eased(w.t, (next - 0.6).max(0.), next) * w.held();
    if u <= 0.02 || w.st.act.is_some_and(Verse::turning) {
        return;
    }
    let f = focus(w.kin.id);
    let p = w.on(f.at);
    let big = f.size * if w.st.act == Some(Verse::Attack) { 0.8 } else { 1.35 };
    s.glint(p, big * (0.6 + 1.3 * u), f.tint, 0.4 + 1.3 * u);
    for k in 0..8 {
        let v = (w.t * 2.6 + k as f32 / 8.).fract();
        let r = (1. - v) * (0.6 + big);
        let high = (dice(k + w.who(), 622) * 2. - 1.) * r;
        s.glint(round(p, dice(k + w.who(), 621) * TAU, r, high), 0.28 * big, f.tint, u * v * 1.3)
    }
    if f.tint == THUNDER {
        s.crawl(p, 0.3 * big + 0.15, w.who(), 5, u, VIOLET_BOLT)
    }
    if f.tint == FIRE {
        s.flame(add(p, [0., -0.1, 0.]), [big * u, big * 0.55], w.st.id as f32, 0.95, None)
    }
}
/// What burns, freezes or sparks at the head of a staff at rest.
pub(super) fn pilot(s: &mut Storm, w: &Worn) {
    let f = focus(w.kin.id);
    if f.at != "staff" || w.st.ghost.is_some() {
        return;
    }
    let p = w.on("staff");
    let k = w.held();
    if f.tint == FIRE {
        s.flame(add(p, [0., -0.05, 0.]), [0.5 * f.size * k, 0.34 * f.size], (w.st.id + 3) as f32, 0.85, None)
    } else {
        s.glint(p, k * f.size * (0.5 + 0.08 * (w.now * 3. + w.st.id as f32).sin()), f.tint, 0.35)
    }
}
/// The string of the bow, and the arrow on it until it goes.
pub(super) fn bowstring(s: &mut Storm, w: &Worn) {
    let (Some(top), Some(low), Some(tip)) = (w.fig.on("limb0"), w.fig.on("limb1"), w.fig.on("nock")) else { return };
    let release = w.clip().and_then(|c| c.hits.first()).copied();
    let (mut drawn, mut snap) = (0., 0.);
    if let Some(r) = release {
        if w.t < r {
            drawn = eased(w.t, r * 0.3, r * 0.4)
        } else if w.t < r + 0.25 {
            snap = ((w.t - r) * 90.).sin() * 0.06 * (1. - (w.t - r) / 0.25)
        }
    }
    let rest = part(top, low, 0.5);
    let mid = add(rest, mul(less(w.on("draw"), rest), drawn + snap));
    for end in [top, low] {
        streamer(s, |u| part(end, mid, u), 1, 0.012, ARCANE, 1., false)
    }
    if drawn >= 0.5 {
        streamer(s, |u| part(mid, tip, u), 2, 0.035, STAR, 1., false)
    }
}
/// It hangs at his back, clear of his arms, and goes over his head to stand before him when he braces.
fn slab(w: &Worn, was: f32, dt: f32) -> Seat {
    let (from, until, ahead, size) = match w.st.act {
        Some(Verse::Law) => (0.12, 1.8, 1.9, 1.5),
        Some(Verse::Charge) => (0.05, 1.6, 1.55, 1.45),
        Some(Verse::Ultimate) => (0.2, 2.7, 2.6, 1.7),
        _ => (9., 9., 1.8, 1.45),
    };
    let out = w.t > from && w.t < until;
    let way = sat(was + if out { dt / 0.26 } else { -dt / 0.5 });
    let u = glide(way);
    let over = (PI * u).sin().max(0.).powf(0.75) * 2.5;
    let bob = (w.now * 1.7 + 2.).sin() * 0.09;
    Seat {
        at: w.spot(-1.3 + (ahead + 1.3) * u, 2.25 - 0.5 * u + over + bob * (1. - u), 0.),
        yaw: w.st.yaw + PI * (1. - u),
        pitch: 0.,
        roll: 0.,
        size: 1.1 + (size - 1.1) * u,
        heat: 0.6 + 1.3 * u,
        tight: 0.45 + 0.4 * u,
        way,
    }
}
/// A book for two hands: it hovers just over her palms and is no wider than they are apart.
fn scroll(w: &Worn) -> Seat {
    let sung = w.st.act.is_some();
    let [x, y, z] = part(w.on("handR"), w.on("handL"), 0.5);
    // She lifts her hands to the sky over it, never the book before her face.
    let high = (y + 0.1).min(w.p[1] + 0.7 * w.kin.tall) + (w.now * 1.7 + 4.).sin() * 0.02;
    Seat {
        at: [x, high, z],
        yaw: w.st.yaw,
        pitch: 0.5,
        roll: 0.,
        size: if sung { 0.6 } else { 0.5 },
        heat: if sung { 1.7 } else { 0.3 },
        tight: 0.5,
        way: 0.,
    }
}
/// What floats beside them follows its place softly, and a move may take it elsewhere.
pub(super) fn gear(s: &mut Storm, w: &Worn, past: &mut Past, dt: f32) {
    let was = past.seat;
    let (kind, want) = match w.kin.id {
        Id::Archon => (Ware::Slab, slab(w, was.map_or(0., |s| s.way), dt)),
        Id::Dawn => (Ware::Scroll, scroll(w)),
        Id::Goddess => (Ware::Codex, regalia::codex(w)),
        Id::Empress => (Ware::Disc, regalia::sundisc(s, w)),
        _ => return,
    };
    // It keeps up at the same pace whatever the frame rate.
    let u = 1. - (1. - want.tight).powf(dt * 60.);
    let near = was.filter(|q| (q.at[0] - want.at[0]).hypot(q.at[2] - want.at[2]) <= 9.);
    let now = near.map_or(want, |q| {
        let off = want.yaw - q.yaw;
        Seat {
            at: part(q.at, want.at, u),
            yaw: if kind == Ware::Slab { q.yaw + off.sin().atan2(off.cos()) * u } else { want.yaw },
            pitch: q.pitch + (want.pitch - q.pitch) * u,
            size: q.size + (want.size - q.size) * u,
            ..want
        }
    });
    past.seat = Some(now);
    s.ware(kind, now.at, [now.yaw, now.pitch, now.roll], now.size * w.there(), now.heat, w.st.ghost.is_some())
}
