//! What the master of all arts wears, richer than any of her court: a comet's tail on the witch's hat, a turning galaxy
//! about the goddess, the fire of the eclipsed sun on the empress; and the book and the disc that float beside them.
use super::super::super::arcane::{disc, sun};
use super::bodies::unseen;
use super::kit::*;
use super::worn::*;
use super::*;
use std::f32::consts::PI;

/// A point of a circle `r` metres round her, tipped so that it passes high behind and low before her.
fn orbit(w: &Worn, turn: f32, r: f32, up: f32, tip: f32, lag: P3) -> P3 {
    let (f, k) = (turn.cos() * r, turn.sin() * r);
    add(w.spot(f, up - f * tip, k), lag)
}
fn stardust(s: &mut Storm, w: &Worn, past: &Past, from: &[P3], n: i32, fall: f32) {
    motes(w, past, from, n, 1.8, 83, |p, u, d| {
        let blink = 0.6 + 0.4 * (w.now * 9. + d * 40.).sin();
        let tint = if d > 0.4 { STAR } else { ARCANE };
        s.glint(add(p, [0., fall * u, 0.]), 0.18 + 0.26 * d, tint, 2. * (PI * u).sin() * blink * w.on)
    })
}
fn wind(w: &Worn, k: f32, y: f32) -> P3 {
    let (sn, cs) = w.st.yaw.sin_cos();
    [-sn * k, y, -cs * k]
}
pub fn comet(s: &mut Storm, w: &Worn, past: &mut Past) {
    let tip = w.on("tip0");
    let tails = [
        (tip, 1.5, wind(w, 1.25, -0.28), 0.2, 26, 0.24, STAR, 0.85),
        (tip, 1.15, wind(w, 1.3, -0.1), -0.26, 24, 0.13, ARCANE, 0.9),
        (w.on("staff"), 0.55, wind(w, 0.5, 0.3), 0.3, 10, 0.16, STAR, 0.8),
    ];
    for (k, (p, long, blow, sway, n, wide, tint, alpha)) in tails.into_iter().enumerate() {
        tail(s, w, past, k as i32, [p, blow], [long, sway], (n, wide, tint, alpha * w.on))
    }
    s.glint(tip, 1.15 + 0.15 * (w.now * 5.).sin(), STAR, 1.3 * w.on);
    // Three little comets keep running round her.
    for k in 0..3 {
        let f = k as f32;
        let tint = if k == 1 { ARCANE } else { STAR };
        let at = |age: f32| {
            let turn = (w.now - age) * (1.5 + 0.2 * f) * if k == 1 { -1. } else { 1. } + f * TAU / 3.;
            orbit(w, turn, 1.35 + 0.22 * f, 1.5 + 0.75 * f, 0.32 - 0.3 * f, lag_of(w, past, age + 0.1))
        };
        streamer(s, |u| at((1. - u) * 0.85), 20, 0.16, tint, 0.9 * w.on, false);
        s.glint(at(0.), 0.95 * w.surge, tint, 1.7 * w.on)
    }
    let mut from = w.fig.set("hem");
    from.extend(w.fig.set("braid"));
    from.push(tip);
    stardust(s, w, past, &from, 52, -0.5)
}
/// Two arms of stars wind outwards about her waist, a stream of them climbs round her, leaves of the codex follow it.
pub fn galaxy(s: &mut Storm, w: &Worn, past: &mut Past) {
    let now = w.now;
    for k in 0..110 {
        let u = (k >> 1) as f32 / 55.;
        let turn = u * 4.4 + (k % 2) as f32 * PI - now * (0.62 - 0.3 * u) + (dice(k, 701) - 0.5) * 0.5;
        let r = 0.75 + 1.75 * u + (dice(k, 702) - 0.5) * 0.25;
        let p = orbit(w, turn, r, 2.35 + (dice(k, 703) - 0.5) * 0.35, 0.3, lag_of(w, past, 0.1 + 0.35 * u));
        let blink = 0.65 + 0.35 * (now * (3. + 4. * dice(k, 704)) + k as f32).sin();
        let tint = if k % 5 == 0 {
            STAR
        } else if k % 3 == 0 {
            FROST
        } else {
            ARCANE
        };
        let size = (0.32 + 0.62 * dice(k, 705).powi(2)) * (0.7 + 0.3 * w.surge);
        s.glint(p, size, tint, 1.7 * blink * w.on)
    }
    for k in 0..44 {
        let u = (k as f32 / 44. + now * 0.16).fract();
        let turn = u * 7.5 + (k % 2) as f32 * PI + now * 0.5;
        let r = 1.45 - 0.75 * u + 0.12 * (dice(k, 706) - 0.5);
        let p = orbit(w, turn, r, 0.35 + 5. * u, 0.1, lag_of(w, past, 0.4 * (1. - u)));
        let even = 1f32.min(7. * u).min(5. * (1. - u));
        s.glint(p, 0.3 + 0.3 * dice(k, 707), if k % 4 > 0 { FROST } else { WHITE }, 1.5 * even * w.on)
    }
    // Below her sleeves and outside her skirts.
    leafstorm(s, w.spot(0., 0.3, 0.), 12, [2.9, 1.9], now, [0.3 * w.on, 0.9 * w.surge], w.who());
    let hair = w.fig.set("hair");
    for (k, p) in hair.iter().enumerate() {
        let look = (9, 0.07, if k % 2 > 0 { ARCANE } else { FROST }, 0.7 * w.on);
        tail(s, w, past, k as i32, [*p, wind(w, 0.8, 0.12)], [0.8, 0.35], look)
    }
    for p in w.fig.set("crown") {
        s.glint(p, 0.42, STAR, 0.9 * w.on)
    }
    let mut from = w.fig.set("hem");
    from.extend(hair);
    stardust(s, w, past, &from, 40, 0.8)
}
/// Dark gold fire runs up her cape, her sides and her hem, and off the points of her crown.
pub fn corona(s: &mut Storm, w: &Worn, past: &mut Past) {
    let mut all = vec![];
    for (name, h, back) in
        [("cape", 1.05, 0.8), ("side", 1., 0.3), ("hem", 0.8, 0.45), ("crown", 0.42, 0.12), ("shoulder", 0.75, 0.35)]
    {
        let from = w.fig.set(name);
        tongues(s, w, past, &from, h, back);
        if name == "crown" {
            for p in &from {
                s.glint(*p, 0.5, SUN, 0.8 * w.on * w.surge)
            }
        } else if name != "shoulder" {
            all.extend(from)
        }
    }
    cinders(s, w, past, &all, 46, 2.6)
}
/// Six stars in an arc over her shoulders; those that are lit burn.
pub fn lights(s: &mut Storm, w: &Worn) {
    if w.st.ghost.is_some() || w.st.act.is_some_and(|a| a == Verse::Ultimate || a.turning()) {
        return;
    }
    for k in 0..6 {
        let f = k as f32;
        let turn = (f - 2.5) / 6. * 2.5;
        let r = w.kin.tall * 0.42;
        let up = w.kin.tall * 0.62 + turn.cos() * r + 0.06 * (w.now * 2. + f).sin();
        let p = w.spot(-0.7, up, turn.sin() * r * 1.15);
        if k < w.st.lights {
            s.glint(p, 1.15, STAR, 1.5 + 0.3 * (w.now * 6. + f).sin())
        } else {
            s.glint(p, 0.42, ARCANE, 0.4)
        }
    }
}
/// It stands upright at her left, its cover to whoever she faces, farther out than her arms and sleeves ever reach; as
/// she casts it rises a little and burns.
pub fn codex(w: &Worn) -> Seat {
    let cast = w
        .clip()
        .filter(|c| !c.hits.is_empty())
        .map_or(0., |c| eased(w.t, 0., 0.3) * (1. - eased(w.t, c.seconds - 0.5, c.seconds)));
    let grown = match w.st.act {
        Some(Verse::Arise) => eased(w.t, 0.55, 0.95),
        Some(Verse::Change) => 1. - way(w.t, 0.6, 1.1),
        _ => 1.,
    };
    Seat {
        at: w.spot(0.2, 4. + 0.35 * cast + (w.now * 1.7).sin() * 0.09, -2.6),
        yaw: w.st.yaw + 0.16 * (w.now * 0.6).sin(),
        pitch: 1.36 + 0.06 * (w.now * 0.9).sin(),
        roll: 0.,
        size: 0.62 * grown,
        heat: 0.5 + 1.5 * cast,
        tight: 0.3,
        way: 0.,
    }
}
pub fn sundisc(s: &mut Storm, w: &Worn) -> Seat {
    let (t, now) = (w.t, w.now);
    let home = Seat {
        at: w.spot(-0.75, 4.75 + (now * 1.7 + 1.).sin() * 0.09, 1.35),
        yaw: w.st.yaw,
        pitch: 0.,
        roll: now * 0.35,
        size: 0.62,
        heat: 0.4,
        tight: 0.2,
        way: 0.,
    };
    match w.st.act {
        Some(Verse::Attack) => thrown(s, w, home),
        Some(Verse::Ultimate) if t > sun::LAND => {
            Seat { size: 0.62 * eased(t, sun::LAND + 0.8, sun::LAND + 1.3), tight: 1., ..home }
        }
        // It leaves her shoulder for the middle of the field, and the black sun grows out of it.
        Some(Verse::Ultimate) => {
            let up = eased(t, 0.1, sun::LIFT);
            let (x, z) = (w.st.aim.0, w.st.aim.1);
            Seat {
                at: part(home.at, [x, s.floor(x, z) + dusk::height(t), z], up),
                yaw: w.st.yaw + t * 0.5,
                pitch: PI / 2. * up,
                roll: t * (1. + 2. * up),
                size: (0.62 + 1.6 * up) * (1. - eased(t, 0.75, 1.15)),
                heat: 0.5 + 2.4 * up,
                tight: 1.,
                way: 0.,
            }
        }
        Some(Verse::Arise) => Seat { size: 0.62 * eased(t, 0.8, 1.1), heat: 2.4, ..home },
        _ if unseen(w.st, t) => Seat { size: 0., tight: 0.5, ..home },
        _ => home,
    }
}
/// Out along her line and back again, flat and spinning.
fn thrown(s: &mut Storm, w: &Worn, home: Seat) -> Seat {
    let hit = w.kin.beat(Verse::Attack, 0);
    let u = way(w.t, hit - 0.06, hit + 0.72);
    if u <= 0. || u >= 1. {
        let heat = if u > 0. { 0.8 } else { 0.4 + 3. * w.t };
        return Seat { heat, tight: 0.35, ..home };
    }
    let far = disc::FAR * (PI * (u * 1.04).min(1.)).sin().max(0.).powf(0.8);
    let at = w.spot(far, 1.35, (TAU * u).sin() * 0.9);
    let (near, end) = (w.spot(1., 0.14, 0.), w.spot(disc::FAR + 0.5, 0.14, 0.));
    streamer(s, |k| part(near, end, k), 8, 0.09, SUN, 0.8 * (1. - u), true);
    let back = if u < 0.5 { 4.2 } else { -4.2 };
    streamer(s, |k| w.spot((far - (1. - k) * back).max(0.6), 1.35, 0.), 10, 0.5, SUN, 0.75, false);
    s.glow(at, 3., SUN, 0.5);
    Seat {
        at,
        yaw: w.st.yaw,
        pitch: PI / 2.,
        roll: w.now * 22.,
        size: 0.75 + 0.4 * (PI * u).sin(),
        heat: 2.6,
        tight: 1.,
        way: 0.,
    }
}
