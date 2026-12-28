//! The fallen emperor: his slash, the rift behind his point, the blades of his wings, his leap, and how he wakes as the
//! eclipsed god. His great cut is a rite of `war`.
use super::*;
use crate::war::Blow;

/// Each cast that meets somebody lights one facet of the stone in his chest.
pub mod facets {
    pub const FULL: u32 = 3;
    pub const LONGER: f32 = 5.;
    pub const HALF: f32 = 0.85;
}
pub const SLASH: f32 = 15.5;
/// Seconds after the slash at which its blade is through.
const SLIVER: f32 = 0.12;
/// Seconds after it at which the fangs it left in the air burst.
pub const BREAKS: f32 = 0.38;
pub mod rift {
    pub const FROM: f32 = 5.;
    pub const TO: f32 = 19.5;
    pub const HALF: f32 = 2.1;
    pub const OVER: f32 = 0.26;
    pub const TEETH: i32 = 14;
    pub const STAND: f32 = 0.95;
}
pub mod quills {
    pub const EACH: i32 = 4;
    const GAP: f32 = 0.17;
    const STEP: f32 = 0.13;
    const NEAR: f32 = 9.;
    pub const FAR: f32 = 21.;
    pub const FLIGHT: f32 = 0.24;
    pub const HALF: f32 = 1.;
    pub const MOST: u32 = 2;
    /// Turn and distance of blade `i` of wing pair `v`: the upper pairs throw farther, no two lanes lie on each other.
    pub fn lane(v: i32, i: i32) -> (f32, f32) {
        let side = if i % 2 > 0 { 1. } else { -1. };
        let n = (i >> 1) as f32;
        let turn = side * (GAP + STEP * (n + (v % 3) as f32 / 3.));
        (turn, FAR - (FAR - NEAR) * ((v as f32 + n * 0.55) / 4.2))
    }
}
pub mod leap {
    pub const NEAR: f32 = 11.;
    pub const FAR: f32 = 24.;
    /// Metres short of his mark at which he comes down.
    pub const AHEAD: f32 = 5.;
    pub const R: f32 = 5.6;
    /// Seconds of the clip between which he is out of sight and crosses.
    pub const CROSS: [f32; 2] = [0.86, 1.12];
}
/// Second of the second half of his waking at which he tries the blade.
const TRIES: f32 = 2.36;

/// What a walk of blows along a strip does to each body, once.
pub struct Strip {
    pub from: f32,
    pub to: f32,
    pub half: f32,
    pub over: f32,
}
impl Sim {
    /// Runs along `s` ahead of him in four stretches from `wait` seconds on. `wide`: how much greater it is than usual.
    pub(super) fn stretch(&mut self, q: &Turn, s: &Strip, deed: Fate, wait: f32, wide: f32) {
        self.s.doom.serial += 1;
        let run = self.s.doom.serial as f32;
        let long = (s.to - s.from) / 4.;
        for i in 0..4 {
            let i = i as f32;
            let a = [q.x(), q.z(), q.a.yaw, s.from + long * i, long, s.half, wide, run];
            self.owe(q.h, wait + s.over * (i + 0.5) / 4., deed, &a, true)
        }
    }
    /// Those in the strip ahead of (x, z).
    #[allow(clippy::too_many_arguments)]
    pub(super) fn ahead(&self, r: &Rules, h: Hand, [x, z, yaw]: [f32; 3], from: f32, to: f32, half: f32) -> Vec<Prey> {
        let mut out = self.prey(r, h, x, z, to + 2.);
        out.retain(|p| p.in_strip(x, z, yaw, from, to, half));
        out
    }
    pub(super) fn facet(&mut self, id: u32) {
        if let Some(m) = self.s.doom.minds.iter_mut().find(|m| m.id == id) {
            lit(m, 1)
        }
    }
    /// His great cut is a rite of `war`. It lights a facet as well.
    pub fn charge(&mut self, r: &Rules, a: &Lord, clip: usize, n: usize) {
        if a.form == war::SUNDER && clip == war::ULT {
            let (h, _) = self.hand(r, a, clip, n);
            self.owe(h, r.war.forms[a.form].clips[clip].hits[0], Fate::Facet, &[], true)
        }
    }
}
/// A cast has met `met` bodies.
pub(super) fn lit(m: &mut Mind, met: usize) {
    if met > 0 {
        m.count = (m.count + 1).min(facets::FULL)
    }
}
/// Whom a great move is worth striking for.
pub(super) fn weigh(list: &[Prey]) -> f32 {
    worth(list) + 0.6 * list.iter().filter(|p| p.kind == Breed::Wall).count() as f32
}
/// Turns towards (x, z) at his full pace.
fn face(q: &mut Turn, x: f32, z: f32) {
    let off = wrap(math::atan2(x - q.x(), z - q.z()) - q.a.yaw);
    let limit = q.f.turn * DT;
    q.a.yaw += off.clamp(-limit, limit)
}
/// The place nearest to (x, z) on his way from the gate where he can stand. It is settled once for a move.
pub(super) fn landing(g: &Sim, q: &mut Turn, x: f32, z: f32) -> (f32, f32) {
    if q.m.picks.is_empty() {
        let (from, to) = (q.m.gate, P(x * q.h.k, z * q.h.k));
        let at = |u: f32| P(from.0 + (to.0 - from.0) * u, from.1 + (to.1 - from.1) * u);
        let u = (0..=20).map(|i| 1. - i as f32 / 20.).find(|u| g.field.free(at(*u))).unwrap_or(0.);
        let p = at(u);
        q.m.picks = vec![p.0 / q.h.k, p.1 / q.h.k]
    }
    (q.m.picks[0], q.m.picks[1])
}
/// `u` 0..1 of the way from the gate to where he lands.
pub(super) fn cross(q: &mut Turn, (x, z): (f32, f32), u: f32) {
    let (gx, gz) = (q.m.gate.0 / q.h.k, q.m.gate.1 / q.h.k);
    q.go_to(gx + (x - gx) * u, gz + (z - gz) * u)
}
pub fn choose(g: &Sim, r: &Rules, q: &Sense) -> Option<Stunt> {
    if q.off > 0.4 {
        return None;
    }
    let f = &r.war.fault;
    let seat = [q.x, q.z, q.yaw];
    if q.can(g, Stunt::Sunder) && weigh(&g.ahead(r, q.h, seat, f.from, f.to, f.wide)) >= 7. {
        return Some(Stunt::Sunder);
    }
    if q.can(g, Stunt::Starfall) && q.d > 9. && q.d < leap::FAR {
        return Some(Stunt::Starfall);
    }
    if q.can(g, Stunt::Quills) && q.d > 6. && q.d < quills::FAR * 0.8 {
        return Some(Stunt::Quills);
    }
    if q.can(g, Stunt::Rift) && q.d > 3. && q.d < rift::TO * 0.75 {
        return Some(Stunt::Rift);
    }
    (q.d < SLASH * 0.8).then_some(Stunt::Cleave)
}
pub fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    let (x, z, yaw) = (q.x(), q.z(), q.a.yaw);
    match q.act {
        Stunt::Cleave => cleave(g, q),
        Stunt::Rift => {
            g.portend(Sign::Rift, q.h, [x, 0., z], yaw, 1., &[]).bound = true;
            let s = Strip { from: rift::FROM, to: rift::TO, half: rift::HALF, over: rift::OVER };
            lit(q.m, g.ahead(q.r, q.h, [x, z, yaw], s.from, s.to, s.half).len());
            g.stretch(q, &s, Fate::Rift, 0., 1.);
            g.stretch(q, &Strip { over: 0.1, ..s }, Fate::Crumble, rift::OVER + rift::STAND, 1.)
        }
        Stunt::Quills => {
            if k == 0 {
                g.portend(Sign::Quills, q.h, [x, 0., z], yaw, 3., &[]).bound = true
            }
            g.owe(q.h, quills::FLIGHT * 0.7, Fate::Quills, &[x, z, yaw, k as f32], true)
        }
        Stunt::Starfall if k == 0 => {
            g.portend(Sign::Leap, q.h, [x, 0., z], yaw, 1., &[]);
        }
        Stunt::Starfall => {
            let (x, z) = q.aim();
            g.portend(Sign::Crater, q.h, [x, 0., z], yaw, leap::R, &[]).bound = true;
            let list = g.prey(q.r, q.h, x, z, leap::R);
            lit(q.m, list.len());
            for p in list {
                let (dx, dz, _) = p.from(x, z);
                let blow = Blow { shove: 2., lift: 3., hold: 0.6, ..Blow::damage(1.4) };
                g.maul(q.r, q.h, &p, Some((dx, dz)), blow);
            }
        }
        _ => {}
    }
}
/// The slash, and `BREAKS` seconds later the air it cut. A full stone sends one tall fin of glass ahead of it.
fn cleave(g: &mut Sim, q: &mut Turn) {
    let (x, z, yaw) = (q.x(), q.z(), q.a.yaw);
    let c = &q.r.war.cleave;
    g.portend(Sign::Cleft, q.h, [x, 0., z], yaw, c.reach, &[]).bound = true;
    let (s, co) = math::sin_cos(yaw);
    for p in g.fanned(q.r, q.h, x, z, yaw, c.reach, c.fan) {
        g.maul(q.r, q.h, &p, Some((co, -s)), Blow { shove: 1.4, ..Blow::damage(c.share) });
    }
    g.owe(q.h, BREAKS, Fate::Shards, &[x, z, yaw], true);
    // In the laboratory his stone is always full.
    if q.m.count >= facets::FULL || g.lab.is_some() {
        q.m.count = 0;
        let far = c.reach + facets::LONGER;
        g.portend(Sign::Sliver, q.h, [x, 0., z], yaw, far, &[]);
        g.owe(q.h, SLIVER, Fate::Sliver, &[x, z, yaw, far], true)
    }
}
/// The leap, and the two halves of his waking.
pub fn during(g: &mut Sim, q: &mut Turn) {
    match q.act {
        Stunt::Starfall => {
            if q.t < leap::CROSS[0] - 0.1 {
                // Off the ground he still turns after the thick of them.
                g.sight(q.a);
                let (x, z) = q.aim();
                let (x, z) = g.thick(q.r, q.h, x, z);
                face(q, x, z);
                let far = math::hypot(x - q.x(), z - q.z()).clamp(leap::NEAR, leap::FAR);
                let (s, c) = math::sin_cos(q.a.yaw);
                q.a.target = P((q.x() + s * far) * q.h.k, (q.z() + c * far) * q.h.k)
            }
            if q.t > leap::CROSS[0] {
                let (s, c) = math::sin_cos(q.a.yaw);
                let (x, z) = q.aim();
                let to = landing(g, q, x - s * leap::AHEAD, z - c * leap::AHEAD);
                cross(q, to, ((q.t - leap::CROSS[0]) / (leap::CROSS[1] - leap::CROSS[0])).min(1.))
            }
        }
        Stunt::Shroud if q.passed(0.03) => {
            g.portend(Sign::Shroud, q.h, [q.x(), 0., q.z()], q.a.yaw, 1., &[]).bound = true
        }
        Stunt::Arise if q.passed(TRIES) => {
            // It throws everybody back once and hurts nobody.
            let (x, z) = (q.x(), q.z());
            g.portend(Sign::Arise, q.h, [x, 0., z], q.a.yaw, 1., &[]);
            for p in g.prey(q.r, q.h, x, z, 9.).iter().filter(|p| p.kind != Breed::Wall) {
                let (dx, dz, _) = p.from(x, z);
                g.maul(q.r, q.h, p, Some((dx, dz)), Blow { shove: 4., ..Blow::default() });
            }
        }
        _ => {}
    }
}
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    match d.deed {
        Fate::Facet => {
            let Some(a) = g.s.war.actors.iter().find(|a| a.id == d.h.id) else { return };
            let f = &r.war.fault;
            if !g.ahead(r, d.h, [a.last.0 / d.h.k, a.last.1 / d.h.k, a.yaw], f.from, f.to, f.half).is_empty() {
                g.facet(d.h.id)
            }
        }
        Fate::Shards => {
            let c = &r.war.cleave;
            for p in g.fanned(r, d.h, d.a[0], d.a[1], d.a[2], c.reach, c.fan) {
                g.maul(r, d.h, &p, None, Blow::damage(0.3));
            }
        }
        Fate::Sliver => {
            for p in g.ahead(r, d.h, [d.a[0], d.a[1], d.a[2]], 2., d.a[3], facets::HALF) {
                g.maul(r, d.h, &p, None, Blow::damage(0.55));
            }
        }
        Fate::Quills => volley(g, r, d),
        _ => stretch(g, r, d),
    }
}
/// The blades of one pair of wings on their way out, or of all three on their way home. One body is cut twice at most.
fn volley(g: &mut Sim, r: &Rules, d: &Due) {
    let [x, z, yaw, k] = [d.a[0], d.a[1], d.a[2], d.a[3]];
    let home = k as i32 == 3;
    let mut met: BTreeMap<u32, u32> = BTreeMap::new();
    for v in if home { 0..3 } else { k as i32..k as i32 + 1 } {
        for i in 0..quills::EACH * 2 {
            let (turn, far) = quills::lane(v, i);
            for p in g.prey(r, d.h, x, z, far + 1.) {
                let n = met.entry(p.id).or_default();
                if *n < quills::MOST && p.in_strip(x, z, yaw + turn, 4., far, quills::HALF) {
                    *n += 1;
                    g.maul(r, d.h, &p, None, Blow::damage(0.38));
                }
            }
        }
    }
    if k == 0. && met.values().any(|n| *n > 0) {
        g.facet(d.h.id)
    }
}
fn stretch(g: &mut Sim, r: &Rules, d: &Due) {
    let [x, z, yaw, near, long, half, wide, run] = [0, 1, 2, 3, 4, 5, 6, 7].map(|i| d.a[i]);
    for p in g.ahead(r, d.h, [x, z, yaw], near, near + long, half) {
        if !g.meets(run as u32, p.id) {
            continue;
        }
        let (way, blow) = match d.deed {
            Fate::Rift => (None, Blow { lift: 2., ..Blow::damage(1.2) }),
            Fate::Crumble => (None, Blow::damage(0.35)),
            Fate::Crescent => (Some(math::sin_cos(yaw)), Blow { shove: 1.6, ..Blow::damage(0.75 * wide) }),
            _ => (None, Blow::damage(0.3)),
        };
        g.maul(r, d.h, &p, way, blow);
    }
}
