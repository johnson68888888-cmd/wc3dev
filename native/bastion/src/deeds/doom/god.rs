//! The eclipsed god the fallen emperor wakes as: crescents of fire, fire out of the ground, ten burning swords, eight
//! cuts of one who cannot be seen, and the cut that opens the air.
use super::eclipse::*;
use super::*;
use crate::war::Blow;
use std::f32::consts::{PI, TAU};

pub mod reap {
    pub const FROM: f32 = 4.;
    pub const TO: f32 = 25.;
    pub const HALF: f32 = 8.;
    pub const OVER: f32 = 0.36;
    /// Seconds after which what it left flares up once more.
    pub const BURNS: f32 = 0.5;
}
pub mod flash {
    pub const FAR: f32 = 24.;
    pub const R: f32 = 9.;
    /// Metres beyond the middle at which he comes back.
    pub const PAST: f32 = 14.;
    pub const CUTS: i32 = 8;
    pub const FIRST: f32 = 0.08;
    pub const BEAT: f32 = 0.085;
    pub const HALF: f32 = 2.2;
    /// Seconds of the clip between which he is nowhere.
    pub const GONE: [f32; 2] = [0.55, 1.28];
    /// Which way cut `i` crosses the circle, as an angle from the way he came.
    pub fn turn(i: i32) -> f32 {
        crate::math::rem_euclid(i as f32 * 1.93 + 0.5, super::PI) - super::PI / 2.
    }
}
pub mod pyre {
    pub const TURNS: [f32; 3] = [-0.5, 0., 0.5];
    pub const FROM: f32 = 4.5;
    pub const HOP: f32 = 5.6;
    pub const HOPS: i32 = 4;
    pub const BEAT: f32 = 0.17;
    pub const R: f32 = 3.;
    pub const LAST: f32 = 0.5;
}
pub mod blades {
    use super::*;
    pub const N: i32 = 10;
    pub const R: f32 = 9.;
    pub const FIRST: f32 = 0.12;
    pub const BEAT: f32 = 0.055;
    pub const HALF: f32 = 2.;
    pub const FALLS: f32 = 0.5;
    pub const LASTS: f32 = 1.14;
    pub const HIT: f32 = 2.8;
    /// Seconds after the fist closes at which sword `i` strikes.
    pub fn rain_at(i: i32) -> f32 {
        FALLS + (LASTS - FALLS) * math::powf(i as f32 / (N - 1) as f32, 0.65)
    }
    /// Where sword `i` of the ring stands, and its turn.
    pub fn ring(i: i32, x: f32, z: f32, yaw: f32) -> (f32, f32, f32) {
        let turn = yaw + i as f32 / N as f32 * TAU + 0.3;
        let (s, c) = math::sin_cos(turn);
        (x + s * R, z + c * R, turn)
    }
    /// They come down one here, one there.
    pub fn order(i: i32) -> f32 {
        ((i * 3) % N) as f32
    }
    /// Where falling sword `i` strikes.
    pub fn rain(i: i32, x: f32, z: f32, yaw: f32) -> (f32, f32) {
        let (s, c) = math::sin_cos(yaw + i as f32 * 2.4);
        let far = 1.5 + 5.6 * math::sqrt((i as f32 + 0.5) / N as f32);
        (x + s * far, z + c * far)
    }
}
pub mod seven {
    use super::*;
    pub const GOES: f32 = 0.5;
    pub const R: f32 = 17.;
    pub const LONG: f32 = 34.;
    pub const HALF: f32 = 1.6;
    pub const STRIKES: [f32; 6] = [0.1, 0.34, 0.54, 0.7, 0.82, 0.88];
    pub const BACK: f32 = 1.;
    pub const STANDS: f32 = 16.;
    /// Seconds after he vanished at which he cuts, and after that cut at which it opens and shuts.
    pub const CUT: f32 = 1.5;
    pub const OPENS: f32 = 0.26;
    pub const SHUTS: f32 = 1.;
    pub const WIDE: f32 = 27.;
    pub const DEEP: f32 = 5.5;
    pub const PULLS: f32 = 14.;
    pub const DRAG: f32 = 9.;
    pub const HIGH: f32 = 7.5;
    pub const GAPE: f32 = 2.7;
    /// Where shadow `i` stands up round (x, z), and which way it cuts: past the middle, so that no two lanes are one.
    pub fn lane(i: i32, x: f32, z: f32, yaw: f32) -> (f32, f32, f32) {
        let out = yaw + 0.5 + i as f32 * PI / 3.;
        let (s, c) = math::sin_cos(out);
        (x + s * R, z + c * R, out + PI + 0.18)
    }
}
/// The clips in which he crosses to his mark: between which seconds, and how far before it he stands.
fn vault(act: Stunt) -> Option<[f32; 3]> {
    match act {
        Stunt::Blades => Some([2.5, 3.25, 6.]),
        Stunt::Seven => Some([0.6, 1.3, seven::STANDS]),
        _ => None,
    }
}
pub fn choose(g: &Sim, r: &Rules, q: &Sense) -> Option<Stunt> {
    if q.off > 0.4 {
        return None;
    }
    if q.can(g, Stunt::Seven) && q.d < 26. && weigh(&g.prey(r, q.h, q.mx, q.mz, 12.)) >= 7. {
        return Some(Stunt::Seven);
    }
    if q.can(g, Stunt::Flash) && q.d > 7. && q.d < flash::FAR {
        return Some(Stunt::Flash);
    }
    if q.can(g, Stunt::Blades) && q.d > 6. && q.d < 22. {
        return Some(Stunt::Blades);
    }
    if q.can(g, Stunt::Pyre) && q.d > 3. && q.d < 20. {
        return Some(Stunt::Pyre);
    }
    (q.d < reap::TO * 0.7).then_some(Stunt::Reap)
}
pub fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    match q.act {
        Stunt::Reap => slash(g, q, k),
        Stunt::Pyre => torrent(g, q),
        Stunt::Flash => vanish(g, q, k),
        Stunt::Blades => bury(g, q, k),
        Stunt::Seven => sever(g, q, k),
        _ => {}
    }
}
/// One of two slashes. With a full stone the second is wider and heavier.
fn slash(g: &mut Sim, q: &mut Turn, k: usize) {
    let armed = k == 1 && (q.m.count >= facets::FULL || g.lab.is_some());
    if armed {
        q.m.count = 0
    }
    let wide = if armed { 1.4 } else { 1. };
    g.portend(Sign::Reap, q.h, [q.x(), 0., q.z()], q.a.yaw, wide, &[k as f32]);
    let s = Strip { from: reap::FROM, to: reap::TO, half: reap::HALF * wide, over: reap::OVER };
    g.stretch(q, &s, Fate::Crescent, 0., wide);
    g.stretch(q, &s, Fate::Embers, reap::BURNS, 1.)
}
/// Fire leaps out of the ground and back into it along three lanes.
fn torrent(g: &mut Sim, q: &mut Turn) {
    use pyre::*;
    let (x, z, yaw) = (q.x(), q.z(), q.a.yaw);
    g.portend(Sign::Pyre, q.h, [x, 0., z], yaw, 1., &[]).bound = true;
    lit(q.m, g.ahead(q.r, q.h, [x, z, yaw], FROM, FROM + HOP * HOPS as f32, 6.).len());
    for turn in TURNS {
        let (s, c) = math::sin_cos(yaw + turn);
        for i in 1..=HOPS {
            let d = FROM + HOP * i as f32;
            let last = if i == HOPS { LAST } else { 0. };
            g.owe(q.h, BEAT * i as f32, Fate::Lands, &[x + s * d, z + c * d, last], true)
        }
    }
}
fn vanish(g: &mut Sim, q: &mut Turn, k: usize) {
    use flash::*;
    let (x, z) = q.aim();
    if k > 0 {
        return burst(g, q, R, Blow { shove: 2.5, lift: 2.6, ..Blow::damage(1.1) });
    }
    g.portend(Sign::Flash, q.h, [x, 0., z], q.a.yaw, R, &[q.x(), q.z()]).bound = true;
    lit(q.m, g.prey(q.r, q.h, x, z, R).len());
    for i in 0..CUTS {
        g.owe(q.h, FIRST + BEAT * i as f32, Fate::Cut, &[x, z, q.a.yaw + turn(i)], true)
    }
}
/// Everything within `r` of his mark goes up at once.
fn burst(g: &mut Sim, q: &mut Turn, r: f32, blow: Blow) {
    let (x, z) = q.aim();
    g.portend(Sign::Burst, q.h, [x, 0., z], q.a.yaw, r, &[]);
    for p in g.prey(q.r, q.h, x, z, r) {
        let (dx, dz, _) = p.from(x, z);
        g.maul(q.r, q.h, &p, Some((dx, dz)), blow);
    }
}
/// Ten swords come down round the mark; as he closes his fist they go up again and strike one after the other.
fn bury(g: &mut Sim, q: &mut Turn, k: usize) {
    use blades::*;
    let (x, z) = q.aim();
    let yaw = q.a.yaw;
    if k == 2 {
        return burst(g, q, R + 1., Blow { shove: 2.4, lift: 3.5, hold: 0.6, ..Blow::damage(1.4) });
    }
    if k == 0 {
        g.portend(Sign::Blades, q.h, [x, 0., z], yaw, R, &[]).bound = true;
        lit(q.m, g.prey(q.r, q.h, x, z, R + 1.).len())
    }
    for i in 0..N {
        if k == 0 {
            let (px, pz, _) = ring(i, x, z, yaw);
            g.owe(q.h, FIRST + BEAT * order(i), Fate::Stands, &[px, pz], true)
        } else {
            let (px, pz) = rain(i, x, z, yaw);
            g.owe(q.h, rain_at(i), Fate::Rains, &[px, pz], true)
        }
    }
}
fn sever(g: &mut Sim, q: &mut Turn, k: usize) {
    use seven::*;
    let (x, z) = q.aim();
    let yaw = q.a.yaw;
    if k == 0 {
        g.portend(Sign::Seven, q.h, [x, 0., z], yaw, WIDE, &[q.x(), q.z()]).bound = true;
        lit(q.m, g.prey(q.r, q.h, x, z, R).len());
        for (i, at) in STRIKES.into_iter().enumerate() {
            let (lx, lz, turn) = lane(i as i32, x, z, yaw);
            g.owe(q.h, at, Fate::Shadow, &[lx, lz, turn, x, z], true)
        }
        return;
    }
    if k == 1 {
        g.portend(Sign::Sever, q.h, [x, 0., z], yaw, WIDE, &[]).bound = true
    }
    let (s, c) = math::sin_cos(yaw);
    for p in across(g, q, DEEP) {
        if k == 1 {
            g.maul(q.r, q.h, &p, None, Blow { hold: 0.4, ..Blow::damage(1.2) });
            continue;
        }
        let side = if (p.x - x) * s + (p.z - z) * c < 0. { -1. } else { 1. };
        let blow = Blow { shove: 4., lift: 3.5, hold: 0.6, ..Blow::damage(2.2) };
        g.maul(q.r, q.h, &p, Some((s * side, c * side)), blow);
    }
}
/// Those within `deep` metres of the line he cuts across his mark.
fn across(g: &Sim, q: &Turn, deep: f32) -> Vec<Prey> {
    let (x, z) = q.aim();
    let mut out = g.prey(q.r, q.h, x, z, seven::WIDE + deep);
    out.retain(|p| p.in_strip(x, z, q.a.yaw, -deep, deep, seven::WIDE));
    out
}
pub fn during(g: &mut Sim, q: &mut Turn) {
    let hit = q.f.clips[q.a.clip].hits.first().copied().unwrap_or(0.);
    if matches!(q.act, Stunt::Flash | Stunt::Blades | Stunt::Seven) && q.t < hit - 0.12 {
        let (x, z) = q.aim();
        let (x, z) = g.thick(q.r, q.h, x, z);
        q.a.target = P(x * q.h.k, z * q.h.k)
    }
    let (s, c) = math::sin_cos(q.a.yaw);
    let (x, z) = q.aim();
    if q.act == Stunt::Flash && q.t > flash::GONE[0] {
        // Through all of them, and out behind.
        let to = landing(g, q, x + s * flash::PAST, z + c * flash::PAST);
        cross(q, to, ((q.t - flash::GONE[0]) / (flash::GONE[1] - flash::GONE[0])).min(1.))
    }
    if let Some([from, till, short]) = vault(q.act)
        && q.t > from
    {
        let to = landing(g, q, x - s * short, z - c * short);
        let u = ((q.t - from) / (till - from)).min(1.);
        cross(q, to, u * u * (3. - 2. * u))
    }
    // While the cut stands open it draws them in, the harder the nearer they are.
    let open = q.t - seven::GOES - seven::CUT;
    if q.act == Stunt::Seven && (seven::OPENS..=seven::SHUTS).contains(&open) {
        for p in across(g, q, seven::PULLS) {
            let off = (p.x - x) * s + (p.z - z) * c;
            let speed = seven::DRAG * (1. - 0.7 * off.abs() / seven::PULLS);
            g.drag(q.h, &p, p.x - s * off, p.z - c * off, speed)
        }
    }
    eclipse::during(g, q)
}
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    let (x, z) = (d.a[0], d.a[1]);
    let (list, blow) = match d.deed {
        Fate::Lands => {
            let last = d.a[2];
            let blow = Blow { lift: 2. + last * 2., ..Blow::damage(0.8 + last) };
            (g.prey(r, d.h, x, z, pyre::R + last * 2.), blow)
        }
        Fate::Cut => {
            let mut list = g.prey(r, d.h, x, z, flash::R);
            list.retain(|p| p.in_strip(x, z, d.a[2], -flash::R, flash::R, flash::HALF));
            (list, Blow { hold: 0.35, ..Blow::damage(0.24) })
        }
        Fate::Stands => (g.prey(r, d.h, x, z, blades::HALF + 0.8), Blow { hold: 0.4, ..Blow::damage(0.4) }),
        Fate::Rains => (g.prey(r, d.h, x, z, blades::HIT), Blow { hold: 0.3, ..Blow::damage(0.35) }),
        _ => {
            let mut list = g.prey(r, d.h, d.a[3], d.a[4], seven::LONG);
            list.retain(|p| p.in_strip(x, z, d.a[2], 0., seven::LONG, seven::HALF));
            (list, Blow { hold: 0.35, ..Blow::damage(0.6) })
        }
    };
    for p in list {
        g.maul(r, d.h, &p, None, blow);
    }
}
