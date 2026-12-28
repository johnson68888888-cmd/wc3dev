//! The widow awake, off the ground on her own wings: torn air and furrows, a lance as long as a tower, a river of bats,
//! ten threads with puppets on them, and the waltz through those whom time has let go of.
use super::widow::{names, spots_of};
use super::*;
use crate::war::Blow;

pub mod rip {
    pub const REACH: f32 = 17.;
    pub const FAN: f32 = 1.;
    pub const SHARE: f32 = 0.45;
    pub const RUNS: f32 = 10.;
    pub const LEAVES: f32 = 9.;
    pub const LONG: f32 = 26.;
    pub const HALF: f32 = 4.6;
    pub const CROSS: f32 = 0.9;
    pub const WAIT: f32 = 0.24;
    pub const ERUPTS: f32 = 0.7;
}
pub mod lance {
    pub const FAR: f32 = 38.;
    pub const FLIGHT: f32 = 0.13;
    pub const HALF: f32 = 2.6;
    pub const SHARE: f32 = 1.5;
    pub const R: f32 = 8.5;
    pub const BLOOMS: f32 = 0.34;
    pub const FOREST: f32 = 1.;
}
pub mod swarm {
    pub const FROM: f32 = 0.32;
    pub const TO: f32 = 1.38;
    pub const LONG: f32 = 33.;
    pub const HALF: f32 = 5.;
    pub const SHARE: f32 = 0.75;
    pub const HEALS: f32 = 0.5;
    pub const R: f32 = 8.;
    pub const BURST: f32 = 0.9;
}
pub mod puppets {
    pub const REACH: f32 = 25.;
    pub const FAN: f32 = 1.2;
    pub const MOST: usize = 18;
    pub const HIGH: f32 = 2.6;
    pub const SIPS: i32 = 5;
    pub const SHARE: f32 = 0.2;
    pub const HEALS: f32 = 0.5;
    pub const HEAP: f32 = 12.;
    pub const DRAWS: [f32; 2] = [0.85, 1.76];
    pub const R: f32 = 6.5;
    pub const CRUSH: f32 = 1.5;
}
/// Where she is in the dance is a function of the time alone, so the fight, her body and the ribbon behind her sword
/// always agree.
pub mod waltz {
    use super::*;
    use std::f32::consts::{PI, TAU};
    pub const R: f32 = 26.;
    /// Seconds of the clip: the floor is shown, time stands, she dances and ends, time runs on.
    pub const LAYS: f32 = 0.4;
    pub const STOPS: f32 = 0.8;
    pub const DANCES: f32 = 0.9;
    pub const ENDS: f32 = 1.55;
    pub const RUNS: f32 = 3.16;
    /// She snaps her fingers, and the cuts that go through all of them after it: `CUT` of a blow, but never the last of
    /// a life, which is for the end.
    pub const SNAP: f32 = 2.72;
    pub const STRIKES: [f32; 6] = [0.02, 0.11, 0.19, 0.26, 0.32, 0.37];
    pub const CUT: f32 = 0.35;
    pub const SPARES: f32 = 0.2;
    pub const SHARE: f32 = 2.5;
    /// Where the sword's point is while she dances: metres ahead of her, up, and to her right.
    pub const TIP: P3 = [-5.4, 10., 13.9];
    type P3 = [f32; 3];
    /// Second, turn about the middle, metres from it (the first two are shares of the way she has to come), and how far
    /// she has turned herself.
    const STEPS: [[f32; 4]; 6] = [
        [0.9, PI, 1., 0.],
        [1.05, PI - 0.22, 0.45, -0.3],
        [1.17, PI - 1.1, 9., -1.7],
        [1.29, PI - 2.2, 10., -4.2],
        [1.41, 0.12, 20., -5.9],
        [1.55, 0., 30., -TAU],
    ];
    /// The dance about (x, z), begun at (fx, fz).
    #[derive(Clone, Copy)]
    pub struct Floor {
        pub x: f32,
        pub z: f32,
        pub fx: f32,
        pub fz: f32,
    }
    /// A smooth way through the steps; it stands still at both ends.
    fn between(t: f32, of: impl Fn(usize) -> f32) -> f32 {
        let last = STEPS.len() - 1;
        let at = t.clamp(STEPS[0][0], STEPS[last][0]);
        let k = (0..last).rev().find(|&k| STEPS[k][0] <= at).unwrap_or(0);
        let span = STEPS[k + 1][0] - STEPS[k][0];
        let u = (at - STEPS[k][0]) / span;
        let slope = |i: usize| {
            if i == 0 || i == last { 0. } else { (of(i + 1) - of(i - 1)) / (STEPS[i + 1][0] - STEPS[i - 1][0]) }
        };
        let (a, b, p, q) = (of(k), of(k + 1), slope(k) * span, slope(k + 1) * span);
        a + u * (p + u * (3. * (b - a) - 2. * p - q + u * (2. * (a - b) + p + q)))
    }
    impl Floor {
        /// Her place and turn at second `t`.
        pub fn dance(&self, t: f32) -> (f32, f32, f32) {
            let (dx, dz) = (self.x - self.fx, self.z - self.fz);
            let (yaw, begins) = (math::atan2(dx, dz), math::hypot(dx, dz));
            let r = between(t, |k| if k < 2 { STEPS[k][2] * begins } else { STEPS[k][2] });
            let (s, c) = math::sin_cos(yaw + between(t, |k| STEPS[k][1]));
            (self.x + s * r, self.z + c * r, yaw + between(t, |k| STEPS[k][3]))
        }
        /// The sword's point, its height above the ground.
        pub fn tip(&self, t: f32) -> P3 {
            let (x, z, yaw) = self.dance(t);
            let (s, c) = math::sin_cos(yaw);
            let [ahead, up, right] = TIP;
            [x + s * ahead - c * right, up, z + c * ahead + s * right]
        }
        /// The second at which the ribbon comes closest to (px, pz).
        pub fn slice(&self, px: f32, pz: f32) -> f32 {
            let mut best = (f32::MAX, ENDS);
            for i in 0..53 {
                let t = DANCES + 0.12 + i as f32 * 0.01;
                let [x, _, z] = self.tip(t);
                let (hx, hz, _) = self.dance(t);
                let d = math::hypot(x - px, z - pz).min(math::hypot(hx - px, hz - pz));
                if d < best.0 {
                    best = (d, t)
                }
            }
            best.1
        }
    }
}
impl Turn<'_> {
    fn floor(&self) -> waltz::Floor {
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
    let before = || worth(&g.fanned(r, q.h, q.x, q.z, q.yaw, puppets::REACH, puppets::FAN));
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
            let f = q.floor();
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
        for p in g.fanned(q.r, q.h, x, z, yaw, rip::REACH, rip::FAN) {
            g.bleed(q.r, q.h, &p, None, Blow::damage(rip::SHARE));
        }
        return;
    }
    g.portend(Sign::Cross, q.h, [x, 0., z], yaw, rip::LONG, &[]).bound = true;
    let list = g.ahead(q.r, q.h, [x, z, yaw], 0., rip::LONG, rip::HALF);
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
    let mut list = g.fanned(q.r, q.h, q.x(), q.z(), q.a.yaw, puppets::REACH, puppets::FAN);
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
    let f = q.floor();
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
pub fn during(g: &mut Sim, q: &mut Turn) {
    match q.act {
        Stunt::Rip if q.t > 0.14 && q.t < 0.34 => {
            let (x, z) = q.aim();
            let gap = math::hypot(x - q.x(), z - q.z()) - rip::LEAVES;
            let (x, z) = q.ahead_by(gap.clamp(0., rip::RUNS / 0.2 * DT));
            if g.field.free(P(x * q.h.k, z * q.h.k)) {
                q.go_to(x, z)
            }
        }
        Stunt::Lance => g.go_for(q, 0.82),
        Stunt::Swarm => {
            g.go_for(q, 0.28);
            flow(g, q)
        }
        Stunt::Puppets => {
            g.go_for(q, 0.3);
            sip(g, q)
        }
        Stunt::Banquet => still(g, q),
        _ => {}
    }
}
/// Where the swarm is, and who is under it: each of them once.
fn flow(g: &mut Sim, q: &mut Turn) {
    use swarm::*;
    if q.t < FROM || q.m.picks.is_empty() {
        return;
    }
    let to = (q.m.picks[0], q.m.picks[1]);
    let (gx, gz) = (q.m.gate.0 / q.h.k, q.m.gate.1 / q.h.k);
    let long = math::hypot(to.0 - gx, to.1 - gz);
    let along = |t: f32| ((t - FROM) / (TO - FROM - 0.1)).clamp(0., 1.);
    let (a, b) = (along(q.was), along(q.t));
    if b <= a {
        return;
    }
    eclipse::cross(q, to, b);
    let yaw = q.a.yaw;
    let mut list = g.prey(q.r, q.h, q.x(), q.z(), HALF + 3.);
    let (s, c) = math::sin_cos(yaw);
    list.retain(|p| {
        let (dx, dz) = (p.x - gx, p.z - gz);
        let far = dx * s + dz * c;
        far > a * long && far <= b * long && (dx * c - dz * s).abs() <= HALF + p.r
    });
    for p in list {
        let lost = g.bleed(q.r, q.h, &p, None, Blow { hold: 0.35, ..Blow::damage(SHARE) });
        if p.kind != Breed::Wall {
            q.u.heal(lost * HEALS)
        }
    }
}
/// She drinks of those on her threads and draws them together.
fn sip(g: &mut Sim, q: &mut Turn) {
    use puppets::*;
    let bites = q.f.clips[q.a.clip].hits[0];
    if q.t < bites || q.m.picks.is_empty() {
        return;
    }
    let hangs = DRAWS[1] - bites;
    for i in 0..SIPS {
        if !q.passed(bites + 0.1 + i as f32 * hangs / SIPS as f32) {
            continue;
        }
        for p in g.held(q.r, q) {
            // A hero shakes it off after the first.
            let hold = if p.kind != Breed::Hero || i == 0 { 0.35 } else { 0. };
            let lost = g.maul(q.r, q.h, &p, None, Blow { hold, ..Blow::damage(SHARE) });
            q.u.heal(lost * HEALS)
        }
    }
    if q.t > DRAWS[0] && q.t < DRAWS[1] {
        let (x, z) = q.ahead_by(HEAP);
        for p in g.held(q.r, q) {
            g.drag(q.h, &p, x, z, 22. * (q.t - DRAWS[0]))
        }
    }
}
/// Time stands from `STOPS` to `RUNS`: whom it holds, her dance and her cuts.
fn still(g: &mut Sim, q: &mut Turn) {
    use waltz::*;
    g.go_for(q, 0.38);
    if q.t < DANCES && q.t >= 0.38 {
        Sim::lean(q.f, q.a, 1.)
    }
    if q.t >= STOPS && q.t < RUNS {
        let begins = q.was < STOPS;
        if begins {
            let (x, z) = q.aim();
            q.m.picks = names(&g.prey(q.r, q.h, x, z, R))
        }
        // Held from step to step: if she falls, so does this.
        let list = g.held(q.r, q);
        for p in &list {
            if begins || p.kind != Breed::Hero {
                g.maul(q.r, q.h, p, None, Blow { hold: if begins { 0.35 } else { 0.12 }, ..Blow::default() });
            }
        }
        for at in STRIKES {
            if q.passed(SNAP + at) {
                for p in g.held(q.r, q) {
                    g.slit(q.r, q.h, &p)
                }
            }
        }
    }
    if q.t >= DANCES && q.was < ENDS {
        let (x, z, yaw) = q.floor().dance(q.t);
        q.go_to(x, z);
        q.a.yaw = yaw;
        if q.t >= ENDS && !g.field.free(q.u.pos) {
            // The last step ends on open ground, on the line she left by.
            let (gx, gz) = q.aim();
            let at = |u: f32| P((gx + (x - gx) * u) * q.h.k, (gz + (z - gz) * u) * q.h.k);
            if let Some(u) = (0..=20).map(|i| 1. - i as f32 / 20.).find(|u| g.field.free(at(*u))) {
                q.u.pos = at(u)
            } else {
                q.u.pos = q.m.gate
            }
        }
    }
}
pub fn befall(g: &mut Sim, r: &Rules, d: &Due) {
    let (x, z) = (d.a[0], d.a[1]);
    match d.deed {
        Fate::Erupts => {
            for p in g.ahead(r, d.h, [x, z, d.a[2]], 0., rip::LONG, rip::HALF) {
                g.bleed(r, d.h, &p, None, Blow { lift: 2., ..Blow::damage(rip::ERUPTS) });
            }
        }
        Fate::Pierces => {
            for p in g.ahead(r, d.h, [x, z, d.a[2]], 3., d.a[3] + 3., lance::HALF) {
                let (dx, dz, _) = p.from(x, z);
                g.bleed(r, d.h, &p, Some((dx, dz)), Blow { shove: 2.5, ..Blow::damage(lance::SHARE) });
            }
        }
        _ => {
            for p in g.prey(r, d.h, x, z, lance::R) {
                g.bleed(r, d.h, &p, None, Blow { lift: 2.5, hold: 0.6, ..Blow::damage(lance::FOREST) });
            }
        }
    }
}
