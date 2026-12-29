//! The widow awake, off the ground on her own wings: torn air and furrows, a lance as long as a tower, a river of bats,
//! ten threads with puppets on them, and the waltz through those whom time has let go of.
use super::widow::{names, spots_of};
use super::*;
use crate::war::Blow;
mod dance;
pub use dance::*;
mod pursuit;
pub use pursuit::{befall, during};
impl Turn<'_> {
    fn hall(&self) -> waltz::Floor {
        let (x, z) = self.aim();
        waltz::Floor { x, z, fx: self.m.gate.0 / self.h.k, fz: self.m.gate.1 / self.h.k }
    }
    fn ahead_by(&self, d: f32) -> (f32, f32) {
        let (s, c) = math::sin_cos(self.a.yaw);
        (self.x() + s * d, self.z() + c * d)
    }
}
impl Sim {
    /// Those she holds who are still alive, wherever they are.
    fn held(&self, r: &Rules, q: &Turn) -> Vec<Prey> {
        let of = |id: &f32| {
            let id = *id as u32;
            if let Some(&i) = self.near.index_of(&id) {
                let u = &self.s.units[i];
                let kind = if u.hero() { Breed::Hero } else { Breed::Man };
                let (x, z) = (u.pos.0 / q.h.k, u.pos.1 / q.h.k);
                return u.alive().then_some(Prey { kind, i, id, x, z, r: r.units[u.k].body / q.h.k });
            }
            let i = self.s.sites.iter().position(|b| b.id == id && b.hp > 0.)?;
            let p = self.s.sites[i].p;
            Some(Prey { kind: Breed::Wall, i, id, x: p.0 / q.h.k, z: p.1 / q.h.k, r: 1. })
        };
        q.m.picks.iter().filter_map(of).collect()
    }
    /// A cut that never takes the last of a life: at most `SPARES` of what is left.
    fn slit(&mut self, r: &Rules, h: Hand, p: &Prey) {
        let mut share = waltz::CUT;
        if p.kind != Breed::Wall {
            let u = &self.s.units[p.i];
            let (f, w) = (&r.war.forms[h.form], &r.war.wounds);
            let base = share * f.damage * h.might;
            let d = self.s.actor_spec(r, u.k);
            let mut cost = r.damage(base * if u.hero() { 1. } else { f.weight.man }, r.war.siege, d, 0.);
            if u.hero() {
                cost = cost.max(d.hp * f.weight.hero * base / w.of)
            }
            share *= (u.hp * waltz::SPARES / cost.max(0.001)).min(1.)
        }
        self.maul(r, h, p, None, Blow::damage(share));
    }
}
pub fn choose(g: &Sim, r: &Rules, q: &Sense) -> Option<Stunt> {
    if q.off > 0.45 {
        return None;
    }
    if q.can(g, Stunt::Banquet) && q.d < 26. && weigh(&g.prey(r, q.h, q.mx, q.mz, waltz::R)) >= 8. {
        return Some(Stunt::Banquet);
    }
    let before = || worth(&g.fanned(r, q.h, [q.x, q.z, q.yaw], puppets::REACH, puppets::FAN));
    if q.can(g, Stunt::Puppets) && q.d < puppets::REACH && before() >= 5. {
        return Some(Stunt::Puppets);
    }
    if q.can(g, Stunt::Lance) && q.d > 8. && q.d < lance::FAR {
        return Some(Stunt::Lance);
    }
    if q.can(g, Stunt::Swarm) && q.d > 6. && q.d < swarm::LONG * 0.7 {
        return Some(Stunt::Swarm);
    }
    (q.d < rip::REACH).then_some(Stunt::Rip)
}
pub fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    let (x, z, yaw) = (q.x(), q.z(), q.a.yaw);
    match q.act {
        Stunt::Rip => tear(g, q, k),
        Stunt::Lance => throw(g, q),
        Stunt::Swarm if k == 0 => {
            let (tx, tz) = q.ahead_by(swarm::LONG);
            let (tx, tz) = eclipse::landing(g, q, tx, tz);
            let long = math::hypot(tx - x, tz - z);
            g.portend(Sign::River, q.h, [x, 0., z], yaw, long, &[]).bound = true
        }
        Stunt::Swarm => {
            g.portend(Sign::Alight, q.h, [x, 0., z], yaw, swarm::R, &[]).bound = true;
            for p in g.prey(q.r, q.h, x, z, swarm::R) {
                let (dx, dz, _) = p.from(x, z);
                g.bleed(q.r, q.h, &p, Some((dx, dz)), Blow { shove: 4., ..Blow::damage(swarm::BURST) });
            }
        }
        Stunt::Puppets if k == 0 => string(g, q),
        Stunt::Puppets => crush(g, q),
        Stunt::Banquet if k == 0 => {
            let f = q.hall();
            g.portend(Sign::Waltz, q.h, [f.x, 0., f.z], yaw, waltz::R, &[f.fx, f.fz]).bound = true
        }
        Stunt::Banquet => encore(g, q),
        // The bud goes to pieces: everybody is thrown back once, and nobody hurt.
        Stunt::Unfurl => {
            g.portend(Sign::Unfurl, q.h, [x, 0., z], yaw, 1., &[]);
            for p in g.prey(q.r, q.h, x, z, 12.) {
                let (dx, dz, _) = p.from(x, z);
                g.maul(q.r, q.h, &p, Some((dx, dz)), Blow { shove: 4., ..Blow::default() });
            }
        }
        _ => {}
    }
}
/// Left claw, right claw, and both torn apart crosswise. The furrows go up a little later.
fn tear(g: &mut Sim, q: &mut Turn, k: usize) {
    let (x, z, yaw) = (q.x(), q.z(), q.a.yaw);
    if k < 2 {
        let side = if k == 0 { 1. } else { -1. };
        g.portend(Sign::Claw, q.h, [x, 0., z], yaw, rip::REACH, &[side, 1.3, 0.3]).bound = true;
        for p in g.fanned(q.r, q.h, [x, z, yaw], rip::REACH, rip::FAN) {
            g.bleed(q.r, q.h, &p, None, Blow::damage(rip::SHARE));
        }
        return;
    }
    g.portend(Sign::Cross, q.h, [x, 0., z], yaw, rip::LONG, &[]).bound = true;
    let list = g.ahead(q.r, q.h, [x, z, yaw], [0., rip::LONG], rip::HALF);
    g.call_in(q, &list);
    for p in list {
        let (dx, dz, _) = p.from(x, z);
        g.bleed(q.r, q.h, &p, Some((dx, dz)), Blow { shove: 1.5, ..Blow::damage(rip::CROSS) });
    }
    g.owe(q.h, rip::WAIT, Fate::Erupts, &[x, z, yaw], true)
}
/// It goes to the thick of them and stands there.
fn throw(g: &mut Sim, q: &mut Turn) {
    let hand = q.tip(0);
    let (x, z) = q.aim();
    let (fx, fz) = (q.x(), q.z());
    g.portend(Sign::Lance, q.h, hand, q.a.yaw, lance::R, &[x, z]).bound = true;
    let d = math::hypot(x - fx, z - fz);
    g.owe(q.h, lance::FLIGHT, Fate::Pierces, &[fx, fz, math::atan2(x - fx, z - fz), d], true);
    g.owe(q.h, lance::FLIGHT + lance::BLOOMS, Fate::Forest, &[x, z], true)
}
fn string(g: &mut Sim, q: &mut Turn) {
    let mut list = g.fanned(q.r, q.h, [q.x(), q.z(), q.a.yaw], puppets::REACH, puppets::FAN);
    list.retain(|p| p.kind != Breed::Wall);
    list.truncate(puppets::MOST);
    q.m.picks = names(&list);
    g.portend(Sign::Strings, q.h, [q.x(), 0., q.z()], q.a.yaw, 1., &spots_of(&list)).bound = true;
    let (now, lasts) = (g.s.step, puppets::DRAWS[1] - q.f.clips[q.a.clip].hits[0]);
    for p in list {
        g.s.units[p.i].lift = war::Lift { high: puppets::HIGH, ..war::Lift::hang(now, lasts, p.id) }
    }
}
/// Both fists: the heap of them is run through from every side.
fn crush(g: &mut Sim, q: &mut Turn) {
    let (x, z) = q.ahead_by(puppets::HEAP);
    g.portend(Sign::Crush, q.h, [x, 0., z], q.a.yaw, puppets::R, &[]).bound = true;
    let list = g.held(q.r, q);
    q.m.picks.clear();
    for p in &list {
        g.bleed(q.r, q.h, p, None, Blow::damage(puppets::CRUSH));
    }
    for p in g.prey(q.r, q.h, x, z, puppets::R) {
        let (dx, dz, _) = p.from(x, z);
        let blow = Blow { shove: 4., lift: 2.5, ..Blow::default() };
        if list.iter().any(|o| o.id == p.id) {
            g.maul(q.r, q.h, &p, Some((dx, dz)), blow);
        } else {
            g.bleed(q.r, q.h, &p, Some((dx, dz)), Blow { share: puppets::CRUSH * 0.5, ..blow });
        }
    }
}
/// Time runs on, and all the white lines open at once.
fn encore(g: &mut Sim, q: &mut Turn) {
    let f = q.hall();
    let list = g.held(q.r, q);
    q.m.picks.clear();
    let mut path = vec![f.fx, f.fz];
    path.extend(spots_of(&list));
    let yaw = math::atan2(f.x - f.fx, f.z - f.fz);
    g.portend(Sign::Encore, q.h, [f.x, 0., f.z], yaw, waltz::R, &path).bound = true;
    g.call_in(q, &list);
    for p in g.living(&list) {
        g.bleed(q.r, q.h, &p, None, Blow { lift: 1.4, ..Blow::damage(waltz::SHARE) });
    }
}
impl Sim {
    fn living(&self, list: &[Prey]) -> Vec<Prey> {
        let alive = |p: &&Prey| p.kind == Breed::Wall || self.s.units[p.i].alive();
        list.iter().filter(alive).copied().collect()
    }
}
