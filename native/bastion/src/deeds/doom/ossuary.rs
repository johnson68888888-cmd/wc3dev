//! The bone emperor: two fingers and the crack they split, five claws drawn home, a fist out of the ground, the clap
//! and its tolls. Whoever he has struck three times breaks under the next stroke.
use super::*;
use crate::war::Blow;

pub mod toll {
    pub const FULL: u32 = 3;
    pub const LASTS: f32 = 6.;
}
pub mod decree {
    pub const REACH: f32 = 7.6;
    pub const R: f32 = 2.6;
    pub const SHARES: [f32; 2] = [0.4, 0.6];
    /// The crack: metres ahead of the second finger, half its width, seconds until it runs and to its far end.
    pub const FROM: f32 = 2.2;
    pub const TO: f32 = 11.;
    pub const HALF: f32 = 1.8;
    pub const WAIT: f32 = 0.07;
    pub const OVER: f32 = 0.24;
}
pub mod rake {
    pub const FAR: f32 = 13.8;
    pub const NEAR: f32 = 3.1;
    pub const HALF: f32 = 3.2;
    pub const SIDE: f32 = 1.1;
    pub const PULL: f32 = 12.;
    pub const UNTIL: f32 = 1.36;
    pub const HEAP: f32 = 4.8;
    pub const BURST: f32 = 0.6;
    pub const R: f32 = 3.8;
}
pub mod cage {
    pub const R: f32 = 5.;
    pub const FAR: f32 = 19.;
    pub const NEAR: f32 = 10.5;
    pub const SHUTS: f32 = 0.9;
    pub const LASTS: f32 = 1.75;
}
pub mod clap {
    pub const FROM: f32 = 2.9;
    pub const TO: f32 = 15.6;
    pub const HALF: f32 = 3.;
    pub const CROWD: f32 = 10.;
}
pub mod knell {
    pub const AHEAD: f32 = 10.8;
    pub const R: f32 = 9.4;
    pub const OVER: f32 = 0.34;
    pub const TOLLS: [f32; 2] = [0.1, 0.36];
}
fn tolled(g: &mut Sim, id: u32) {
    let now = g.s.step;
    let own = g.s.doom.tolls.entry(id).or_default();
    let had = if own.1 + ticks(toll::LASTS) > now { own.0 } else { 0 };
    *own = ((had + 1).min(toll::FULL), now)
}
/// Takes a full count off `id`; false when it was not full.
fn spend(g: &mut Sim, id: u32) -> bool {
    let now = g.s.step;
    let full = |&(n, at): &(u32, u32)| n >= toll::FULL && now <= at + ticks(toll::LASTS);
    let broken = g.s.doom.tolls.get(&id).is_some_and(full);
    if broken {
        g.s.doom.tolls.remove(&id);
    }
    broken
}
pub fn choose(g: &Sim, r: &Rules, q: &Sense) -> Option<Stunt> {
    if q.off > 0.5 {
        return None;
    }
    if q.can(g, Stunt::Knell) && weigh(&g.prey(r, q.h, q.x, q.z, clap::CROWD)) >= 4. {
        return Some(Stunt::Knell);
    }
    let far = r.war.slab.far;
    if q.can(g, Stunt::Uproot) && q.d > 8. && q.d < far && weigh(&g.prey(r, q.h, q.mx, q.mz, 7.)) >= 5. {
        return Some(Stunt::Uproot);
    }
    if q.can(g, Stunt::Cage) && q.d > 7. && q.d < cage::FAR {
        return Some(Stunt::Cage);
    }
    if q.can(g, Stunt::Rake) && q.d > 4. && q.d < rake::FAR * 0.85 {
        return Some(Stunt::Rake);
    }
    (q.d < decree::REACH).then_some(Stunt::Decree)
}
pub fn land(g: &mut Sim, q: &mut Turn, k: usize) {
    match q.act {
        Stunt::Decree => strike(g, q, k),
        Stunt::Rake => scrape(g, q),
        Stunt::Cage if k == 0 => {
            let (x, z) = q.aim();
            // It is his left that goes in.
            let from = q.spot([4.4, 0., -3.5]);
            g.portend(Sign::Cage, q.h, [x, 0., z], q.a.yaw, cage::R, &[from[0], from[2]]).bound = true;
            g.owe(q.h, cage::SHUTS, Fate::Shuts, &[x, z], true);
            g.owe(q.h, cage::LASTS, Fate::Bursts, &[x, z], true)
        }
        Stunt::Knell => ring(g, q),
        _ => {}
    }
}
/// A finger comes down: a body with a full count breaks. One stroke is counted for both fingers.
fn strike(g: &mut Sim, q: &mut Turn, k: usize) {
    let [x, _, z] = q.tip(k);
    g.portend(Sign::Prick, q.h, [x, 0., z], q.a.yaw, 1. + k as f32 * 0.4, &[]);
    for p in g.prey(q.r, q.h, x, z, decree::R) {
        let mut share = decree::SHARES[k];
        if k > 0 {
            if spend(g, p.id) {
                share += if p.kind == Breed::Wall { 1. } else { 0.5 };
                g.portend(Sign::Toll, q.h, [p.x, 0., p.z], q.a.yaw, 1., &[]);
            } else {
                tolled(g, p.id)
            }
        }
        g.maul(q.r, q.h, &p, None, Blow::damage(share));
    }
    if k > 0 {
        for i in 0..4 {
            let wait = decree::WAIT + decree::OVER * (i as f32 + 0.5) / 4.;
            g.owe(q.h, wait, Fate::Crack, &[x, z, q.a.yaw, i as f32], false)
        }
    }
}
fn strip(g: &Sim, q: &Turn) -> Vec<Prey> {
    let [x, _, z] = q.spot([0., 0., -rake::SIDE]);
    let mut out = g.prey(q.r, q.h, q.x(), q.z(), rake::FAR + 2.);
    out.retain(|p| p.in_strip(x, z, q.a.yaw, rake::NEAR, rake::FAR, rake::HALF));
    out
}
fn scrape(g: &mut Sim, q: &mut Turn) {
    let [x, _, z] = q.spot([0., 0., -rake::SIDE]);
    g.portend(Sign::Rake, q.h, [x, 0., z], q.a.yaw, 1., &[]).bound = true;
    for p in strip(g, q) {
        g.maul(q.r, q.h, &p, None, Blow::damage(if p.kind == Breed::Wall { 1.8 } else { 1.1 }));
        tolled(g, p.id)
    }
    let [x, _, z] = q.spot([rake::HEAP, 0., -rake::SIDE]);
    g.owe(q.h, rake::BURST, Fate::Heap, &[x, z], true)
}
fn ring(g: &mut Sim, q: &mut Turn) {
    let (x, z, yaw) = (q.x(), q.z(), q.a.yaw);
    g.portend(Sign::Knell, q.h, [x, 0., z], yaw, 1., &[]).bound = true;
    let way = math::sin_cos(yaw);
    for p in g.prey(q.r, q.h, x, z, clap::TO + 2.) {
        if p.in_strip(x, z, yaw, clap::FROM, clap::TO, clap::HALF) {
            let blow = Blow { shove: 2.2, lift: 1.4, hold: 0.4, ..Blow::damage(1.4) };
            g.maul(q.r, q.h, &p, Some(way), blow);
            tolled(g, p.id)
        }
    }
    let [x, _, z] = q.spot([knell::AHEAD, 0., 0.]);
    for wait in knell::TOLLS {
        g.owe(q.h, wait + knell::OVER * 0.6, Fate::Tolls, &[x, z], true)
    }
}
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    let (x, z) = (d.a[0], d.a[1]);
    let (reach, blow) = match d.deed {
        Fate::Crack => return crack(g, r, d),
        Fate::Heap => (rake::R, Blow { lift: 2.6, ..Blow::damage(0.6) }),
        Fate::Shuts => (cage::R, Blow { hold: 1., ..Blow::damage(0.7) }),
        Fate::Bursts => (cage::R, Blow { lift: 3., ..Blow::damage(0.8) }),
        _ => (knell::R, Blow::damage(0.3)),
    };
    for p in g.prey(r, d.h, x, z, reach) {
        if d.deed == Fate::Shuts {
            g.drag(d.h, &p, x, z, 1.2 / DT);
            tolled(g, p.id)
        }
        g.maul(r, d.h, &p, None, blow);
    }
}
/// One of the four stretches in which the crack runs on. Each body is met once.
fn crack(g: &mut Sim, r: &Rules, d: &Due) {
    let [x, z, yaw, i] = [d.a[0], d.a[1], d.a[2], d.a[3]];
    let long = (decree::TO - decree::FROM) / 4.;
    let upto = |n: f32| decree::FROM + long * n;
    for p in g.prey(r, d.h, x, z, decree::TO + 1.) {
        let within = |to: f32| p.in_strip(x, z, yaw, decree::FROM, to, decree::HALF);
        if within(upto(i + 1.)) && (i == 0. || !within(upto(i))) {
            g.maul(r, d.h, &p, None, Blow { lift: 1.6, ..Blow::damage(0.35) });
        }
    }
}
pub fn during(g: &mut Sim, q: &mut Turn) {
    match q.act {
        Stunt::Rake if q.t > 1. && q.t < rake::UNTIL => {
            let [x, _, z] = q.spot([rake::NEAR, 0., -rake::SIDE]);
            for p in strip(g, q) {
                g.drag(q.h, &p, x, z, rake::PULL)
            }
        }
        // The hand goes for the thick of them, no nearer and no further than it can reach.
        Stunt::Cage if q.t < q.f.clips[q.a.clip].hits[0] => {
            let (x, z) = q.aim();
            let (x, z) = g.thick(q.r, q.h, x, z);
            let d = math::hypot(x - q.x(), z - q.z()).clamp(cage::NEAR, cage::FAR);
            let [x, _, z] = q.spot([d, 0., 0.]);
            q.a.target = P(x * q.h.k, z * q.h.k)
        }
        _ => {}
    }
}
